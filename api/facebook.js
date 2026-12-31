import crypto from "node:crypto";
import { getDb } from "../lib/db.js";
import { syncFacebookAvatar } from "../lib/facebook-avatar.js";
import { deleteAccountSafely } from "../lib/account-deletion.js";

const db = getDb();
const COOKIE = "fb_oauth";
const GRAPH_VERSION = String(process.env.FACEBOOK_GRAPH_VERSION || "v27.0").replace(/[^v\d.]/g, "") || "v27.0";
const validRole = role => ["tho", "biz", "sup"].includes(role) ? role : null;
const escape = value => encodeURIComponent(String(value || ""));
const siteUrl = () => {
  const raw = String(process.env.APP_URL || "").trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.hostname !== "localhost") return null;
    return u.origin;
  } catch { return null; }
};
const redirectUri = origin => origin + "/api/facebook?action=callback";
const cookies = header => Object.fromEntries(String(header || "").split(/;\s*/).filter(Boolean).map(item => {
  const i = item.indexOf("=");
  if (i < 1) return ["", ""];
  try { return [item.slice(0, i), decodeURIComponent(item.slice(i + 1))]; } catch { return ["", ""]; }
}));
const secureFlag = origin => origin.startsWith("https:") ? "; Secure" : "";
const stateCookie = (value, origin, age=600) => COOKIE + "=" + encodeURIComponent(value) + "; Path=/api/facebook; HttpOnly; SameSite=Lax; Max-Age=" + age + secureFlag(origin);
const sessionCookie = (value, origin) => "tv_session=" + encodeURIComponent(value) + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000" + secureFlag(origin);
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
function sendRedirect(res, location, setCookies=[]) {
  res.statusCode = 302;
  res.setHeader("Location", location);
  res.setHeader("Cache-Control", "no-store");
  if (setCookies.length) res.setHeader("Set-Cookie", setCookies);
  res.end();
}
function loginError(origin, code, clear=true, extra=[]) {
  const base = origin || "https://timtho-theta.vercel.app";
  const headers = clear ? [stateCookie("", base, 0), ...extra] : extra;
  const hash = code === "facebook_new_account" ? "#choose" : "#login";
  return { location: base + "/index.html?fb_error=" + escape(code) + hash, cookies: headers };
}
function randomPasswordHash() {
  const salt = crypto.randomBytes(16);
  const pw = crypto.randomBytes(32);
  return salt.toString("hex") + ":" + crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
}
function destination(role) {
  return role === "biz" ? "/owner.html#tho" : role === "sup" ? "/supplier.html#gianhang" : "/worker.html#gianhang";
}
function signedRequestData(value) {
  const [sig, payload, extra] = String(value || "").split(".");
  if (!sig || !payload || extra !== undefined) throw new Error("signed_request");
  const decode = x => Buffer.from(x.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const supplied = decode(sig), expected = crypto.createHmac("sha256", process.env.FACEBOOK_APP_SECRET).update(payload).digest();
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) throw new Error("signed_request");
  const data = JSON.parse(decode(payload).toString("utf8"));
  if (data.algorithm !== "HMAC-SHA256" || !/^\d{3,40}$/.test(String(data.user_id || ""))) throw new Error("signed_request");
  return String(data.user_id);
}
function facebookBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return Object.fromEntries(new URLSearchParams(req.body));
  return {};
}
async function handleDeletion(req, res, origin) {
  try {
    const fbId = signedRequestData(facebookBody(req).signed_request);
    const confirmationCode = crypto.randomBytes(18).toString("hex"), now = Date.now();
    const account = (await db.query("select user_id from social_accounts where provider='facebook' and provider_user_id=$1", [fbId]))[0];
    if (account && !await deleteAccountSafely(db.query,account.user_id))
      return res.status(409).json({error:"Hãy mở Tìm thợ, hoàn thành hoặc hủy công việc trong Tin nhắn rồi yêu cầu xóa lại."});
    await db.query("insert into facebook_deletion_requests (confirmation_code,completed_at) values ($1,$2)", [confirmationCode, now]);
    return res.status(200).json({ url: origin + "/api/facebook?action=deletion_status&code=" + confirmationCode, confirmation_code: confirmationCode });
  } catch (e) {
    console.error("Facebook data deletion failed:", e?.message || "unknown");
    return res.status(400).json({ error: "invalid_deletion_request" });
  }
}
async function deletionStatus(req, res) {
  const code = String(new URL(req.url || "/", siteUrl()).searchParams.get("code") || "");
  if (!/^[a-f0-9]{36}$/.test(code)) return res.status(404).send("Không tìm thấy yêu cầu xóa dữ liệu.");
  const row = (await db.query("select completed_at from facebook_deletion_requests where confirmation_code=$1", [code]))[0];
  if (!row) return res.status(404).send("Không tìm thấy yêu cầu xóa dữ liệu.");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).send("<!doctype html><html lang=\"vi\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Yêu cầu xóa dữ liệu</title><body style=\"font:16px system-ui;max-width:640px;margin:50px auto;padding:20px;color:#29271f\"><h1>Yêu cầu xóa dữ liệu đã hoàn tất</h1><p>Tài khoản ThợViệt được liên kết với Facebook ID này và dữ liệu liên quan đã được xóa.</p><p>Mã xác nhận: <b>" + code + "</b></p></body></html>");
}

async function nativeLogin(req, res, origin) {
  const body = facebookBody(req);
  const token = String(body.access_token || "");
  const requestedRole = validRole(body.role);
  if (!token || token.length > 4096) return res.status(400).json({ error: "facebook_login" });
  if (!requestedRole && body.role !== "login") return res.status(400).json({ error: "facebook_new_account" });

  try {
    const debugUrl = new URL("https://graph.facebook.com/" + GRAPH_VERSION + "/debug_token");
    debugUrl.searchParams.set("input_token", token);
    debugUrl.searchParams.set("access_token", process.env.FACEBOOK_APP_ID + "|" + process.env.FACEBOOK_APP_SECRET);
    const debugRes = await fetch(debugUrl, { signal: AbortSignal.timeout(7000) });
    const debug = await debugRes.json().catch(() => ({}));
    const data = debug.data || {};
    if (!debugRes.ok || !data.is_valid || String(data.app_id) !== String(process.env.FACEBOOK_APP_ID)
      || !/^\d{3,40}$/.test(String(data.user_id || "")) || (Number(data.expires_at || 0) > 0 && Number(data.expires_at) * 1000 < Date.now())) {
      return res.status(401).json({ error: "facebook_login" });
    }

    const meUrl = new URL("https://graph.facebook.com/" + GRAPH_VERSION + "/me");
    meUrl.searchParams.set("fields", "id,name,email");
    meUrl.searchParams.set("access_token", token);
    const profileRes = await fetch(meUrl, { signal: AbortSignal.timeout(7000) });
    const profile = await profileRes.json().catch(() => ({}));
    if (!profileRes.ok || String(profile.id || "") !== String(data.user_id)) return res.status(401).json({ error: "facebook_login" });
    const email = String(profile.email || "").trim().toLowerCase();
    let user = (await db.query("select u.id,u.email,u.name,u.role,u.account_status from social_accounts s join users u on u.id=s.user_id where s.provider='facebook' and s.provider_user_id=$1", [String(profile.id)]))[0];
    if (!user) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: "facebook_email" });
      user = (await db.query("select id,email,name,role,account_status from users where lower(email)=$1", [email]))[0];
      if (!user) {
        if (!requestedRole) return res.status(409).json({ error: "facebook_new_account" });
        const id = crypto.randomUUID();
        const name = String(profile.name || email.split("@")[0]).trim().slice(0, 80);
        try {
          await db.query("insert into users (id,email,name,role,pw,created_at) values ($1,$2,$3,$4,$5,$6)", [id, email, name || "Tìm thợ", requestedRole, randomPasswordHash(), Date.now()]);
        } catch (e) {
          if (e?.code !== "23505") throw e;
        }
        user = (await db.query("select id,email,name,role,account_status from users where lower(email)=$1", [email]))[0];
      }
      if (!user) throw new Error("account");
      await db.query("insert into social_accounts (provider,provider_user_id,user_id,created_at) values ('facebook',$1,$2,$3) on conflict (provider,provider_user_id) do nothing", [String(profile.id), user.id, Date.now()]);
      user = (await db.query("select u.id,u.email,u.name,u.role,u.account_status from social_accounts s join users u on u.id=s.user_id where s.provider='facebook' and s.provider_user_id=$1", [String(profile.id)]))[0];
    }
    if (!user || user.account_status === "locked") return res.status(403).json({ error: "facebook_locked" });
    if (!["tho", "biz", "sup"].includes(user.role)) throw new Error("account");

    await syncFacebookAvatar(db, user.id, String(profile.id), token, GRAPH_VERSION);
    if (body.session_mode !== "direct") {
      const ticket = crypto.randomBytes(32).toString("hex");
      const now = Date.now();
      await db.query("delete from facebook_native_login_tickets where expires_at<$1", [now]);
      await db.query("insert into facebook_native_login_tickets (ticket_hash,user_id,role_kept,expires_at) values ($1,$2,$3,$4)",
        [hash(ticket), user.id, roleKept, now + 120000]);
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, ticket });
    }
    // Native clients receive the same opaque session credential used by the
    // web cookie. Only its hash is stored in the sessions table.
    const session = crypto.randomBytes(32).toString("hex");
    const now = Date.now();
    await db.query("delete from sessions where expires_at<$1", [now]);
    await db.query("insert into sessions (id,user_id,expires_at) values ($1,$2,$3)",
      [hash(session), user.id, now + 30 * 86400000]);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ ok: true, session });
  } catch (e) {
    console.error("Native Facebook login failed:", e?.message || "unknown");
    return res.status(500).json({ error: "facebook_account" });
  }
}

async function nativeComplete(req, res, origin, requestUrl) {
  const ticket = requestUrl.searchParams.get("ticket") || "";
  if (!/^[a-f0-9]{64}$/.test(ticket)) {
    const err = loginError(origin, "facebook_state");
    return sendRedirect(res, err.location, err.cookies);
  }
  const now = Date.now();
  const row = (await db.query("delete from facebook_native_login_tickets where ticket_hash=$1 and expires_at>$2 returning user_id,role_kept", [hash(ticket), now]))[0];
  if (!row) {
    const err = loginError(origin, "facebook_state");
    return sendRedirect(res, err.location, err.cookies);
  }
  const user = (await db.query("select role,account_status from users where id=$1", [row.user_id]))[0];
  if (!user || user.account_status === "locked" || !["tho", "biz", "sup"].includes(user.role)) {
    const err = loginError(origin, "facebook_account");
    return sendRedirect(res, err.location, err.cookies);
  }
  const session = crypto.randomBytes(32).toString("hex");
  await db.query("delete from sessions where expires_at<$1", [now]);
  await db.query("insert into sessions (id,user_id,expires_at) values ($1,$2,$3)", [hash(session), row.user_id, now + 30 * 86400000]);
  const suffix = row.role_kept ? "/index.html?role_kept=1" : destination(user.role);
  return sendRedirect(res, origin + suffix, [sessionCookie(session, origin)]);
}

export default async function handler(req, res) {
  const origin = siteUrl();
  if (!origin || !process.env.FACEBOOK_APP_ID || !process.env.FACEBOOK_APP_SECRET) {
    const err = loginError(origin, "facebook_setup");
    return sendRedirect(res, err.location, err.cookies);
  }
  const requestUrl = new URL(req.url || "/", origin);
  const action = requestUrl.searchParams.get("action");
  if (action === "deletion") return req.method === "POST" ? handleDeletion(req, res, origin) : res.status(405).end();
  if (action === "deletion_status") return req.method === "GET" ? deletionStatus(req, res) : res.status(405).end();
  if (action === "native_login") return req.method === "POST" ? nativeLogin(req, res, origin) : res.status(405).end();
  if (action === "native_complete") return req.method === "GET" ? nativeComplete(req, res, origin, requestUrl) : res.status(405).end();
  if (req.method !== "GET") return res.status(405).end();
  if (action === "start") {
    const requestedRole = requestUrl.searchParams.get("role");
    const role = requestedRole === "login" ? "login" : validRole(requestedRole);
    if (!role) {
      const err = loginError(origin, "facebook_new_account");
      return sendRedirect(res, err.location, err.cookies);
    }
    const nonce = crypto.randomBytes(32).toString("hex");
    const state = nonce + "." + role;
    const auth = new URL("https://www.facebook.com/dialog/oauth");
    auth.searchParams.set("client_id", process.env.FACEBOOK_APP_ID);
    auth.searchParams.set("redirect_uri", redirectUri(origin));
    auth.searchParams.set("state", state);
    auth.searchParams.set("response_type", "code");
    const basic = requestUrl.searchParams.get("basic") === "1";
    const scopes = ["public_profile", "email"];
    if (process.env.FACEBOOK_REQUEST_USER_LOCATION === "true" && !basic) scopes.push("user_location");
    auth.searchParams.set("scope", scopes.join(","));
    const startCookies = [stateCookie(state, origin)];
    if (basic) startCookies.push("fb_basic=1; Path=/api/facebook; HttpOnly; SameSite=Lax; Max-Age=600" + secureFlag(origin));
    return sendRedirect(res, auth.toString(), startCookies);
  }
  if (action !== "callback") return res.status(404).end();

  const query = requestUrl.searchParams;
  if (query.has("error")) {
    const reason = ["error", "error_code", "error_reason", "error_message", "error_description"].map(k => query.get(k) || "").join(" ");
    const savedState = cookies(req.headers.cookie)[COOKIE] || "", retryState = query.get("state") || "";
    const alreadyBasic = cookies(req.headers.cookie).fb_basic === "1";
    if (process.env.FACEBOOK_REQUEST_USER_LOCATION === "true" && !alreadyBasic && /scope|permission|quyền/i.test(reason) && retryState && retryState === savedState && /^[a-f0-9]{64}\.(tho|biz|sup|login)$/.test(retryState)) {
      // Meta chưa duyệt quyền user_location: thử lại đăng nhập chỉ với quyền cơ bản.
      return sendRedirect(res, origin + "/api/facebook?action=start&role=" + retryState.split(".")[1] + "&basic=1", [stateCookie("", origin, 0)]);
    }
    const err = loginError(origin, "facebook_cancel");
    return sendRedirect(res, err.location, err.cookies);
  }
  const saved = cookies(req.headers.cookie)[COOKIE] || "";
  const state = query.get("state") || "";
  if (!state || !saved || state !== saved || !/^[a-f0-9]{64}\.(tho|biz|sup|login)$/.test(state)) {
    const err = loginError(origin, "facebook_state");
    return sendRedirect(res, err.location, err.cookies);
  }
  const role = state.split(".")[1];
  const code = query.get("code") || "";
  if (!code || code.length > 4000) {
    const err = loginError(origin, "facebook_login");
    return sendRedirect(res, err.location, err.cookies);
  }

  try {
    const tokenUrl = new URL("https://graph.facebook.com/" + GRAPH_VERSION + "/oauth/access_token");
    tokenUrl.searchParams.set("client_id", process.env.FACEBOOK_APP_ID);
    tokenUrl.searchParams.set("client_secret", process.env.FACEBOOK_APP_SECRET);
    tokenUrl.searchParams.set("redirect_uri", redirectUri(origin));
    tokenUrl.searchParams.set("code", code);
    const tokenRes = await fetch(tokenUrl, { signal: AbortSignal.timeout(6000) });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) throw new Error("oauth_exchange");

    const meUrl = new URL("https://graph.facebook.com/" + GRAPH_VERSION + "/me");
    const locationPermission = process.env.FACEBOOK_REQUEST_USER_LOCATION === "true";
    meUrl.searchParams.set("fields", locationPermission ? "id,name,email,location" : "id,name,email");
    meUrl.searchParams.set("access_token", tokenData.access_token);
    const profileRes = await fetch(meUrl, { signal: AbortSignal.timeout(6000) });
    let profile = await profileRes.json().catch(() => ({})), profileOk = profileRes.ok;
    if (!profileOk && locationPermission) {
      const basicUrl = new URL("https://graph.facebook.com/" + GRAPH_VERSION + "/me");
      basicUrl.searchParams.set("fields", "id,name,email");
      basicUrl.searchParams.set("access_token", tokenData.access_token);
      const basicRes = await fetch(basicUrl, { signal: AbortSignal.timeout(6000) });
      profile = await basicRes.json().catch(() => ({}));
      profileOk = basicRes.ok;
    }
    if (!profileOk || !/^\d{3,40}$/.test(String(profile.id || ""))) throw new Error("profile");
    const email = String(profile.email || "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      const err = loginError(origin, "facebook_email");
      return sendRedirect(res, err.location, err.cookies);
    }

    let isNewAccount = false;
    let user = (await db.query("select u.id,u.email,u.name,u.role,u.logo,u.account_status from social_accounts s join users u on u.id=s.user_id where s.provider='facebook' and s.provider_user_id=$1", [profile.id]))[0];
    if (!user) {
      user = (await db.query("select id,email,name,role,logo,account_status from users where lower(email)=$1", [email]))[0];
      if (!user) {
        if (role === "login") {
          const err = loginError(origin, "facebook_new_account");
          return sendRedirect(res, err.location, err.cookies);
        }
        const id = crypto.randomUUID();
        const name = String(profile.name || email.split("@")[0]).trim().slice(0, 80);
        isNewAccount = true;
        try {
          await db.query("insert into users (id,email,name,role,pw,created_at) values ($1,$2,$3,$4,$5,$6)", [id, email, name || "ThợViệt", role, randomPasswordHash(), Date.now()]);
        } catch (e) {
          if (e?.code !== "23505") throw e;
        }
        user = (await db.query("select id,email,name,role,logo,account_status from users where lower(email)=$1", [email]))[0];
      }
      if (!user) throw new Error("account");
      await db.query("insert into social_accounts (provider,provider_user_id,user_id,created_at) values ('facebook',$1,$2,$3) on conflict (provider,provider_user_id) do nothing", [String(profile.id), user.id, Date.now()]);
      user = (await db.query("select u.id,u.email,u.name,u.role,u.logo,u.account_status from social_accounts s join users u on u.id=s.user_id where s.provider='facebook' and s.provider_user_id=$1", [String(profile.id)]))[0];
      if (!user) throw new Error("account");
    }
    if (user.account_status === "locked") {
      const err = loginError(origin, "facebook_locked");
      return sendRedirect(res, err.location, err.cookies);
    }
    if (!["tho", "biz", "sup"].includes(user.role)) throw new Error("account");

    await syncFacebookAvatar(db, user.id, String(profile.id), tokenData.access_token, GRAPH_VERSION);
    const session = crypto.randomBytes(32).toString("hex");
    await db.query("delete from sessions where expires_at<$1", [Date.now()]);
    await db.query("insert into sessions (id,user_id,expires_at) values ($1,$2,$3)", [hash(session), user.id, Date.now() + 30 * 86400000]);
    const setCookies = [stateCookie("", origin, 0), sessionCookie(session, origin), "fb_basic=; Path=/api/facebook; Max-Age=0"];
    const chosenRole = role === "login" ? null : role;
    if (!isNewAccount && chosenRole && chosenRole !== user.role) {
      return sendRedirect(res, origin + "/index.html?role_kept=1", setCookies);   // vẫn vào tài khoản cũ, báo rõ vai trò hiện có
    }
    const cityHint = user.role === "tho" ? String(profile.location?.name || "").split(",")[0].trim().slice(0, 80) : "";
    if (cityHint) setCookies.push("fb_city_hint=" + encodeURIComponent(cityHint) + "; Path=/worker.html; SameSite=Lax; Max-Age=300" + secureFlag(origin));
    return sendRedirect(res, origin + destination(user.role), setCookies);
  } catch (e) {
    console.error("Facebook login failed:", e?.message || "unknown");
    const err = loginError(origin, "facebook_account");
    return sendRedirect(res, err.location, err.cookies);
  }
}
