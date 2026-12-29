import crypto from "node:crypto";

// A stable ID distinguishes the Facebook-managed image from a user upload.
export function facebookAvatarId(userId) {
  return crypto.createHash("sha256").update("timtho:facebook-avatar:v1:" + userId).digest("hex").slice(0, 24);
}

function permittedImageUrl(value) {
  try {
    const u = new URL(value);
    const host = u.hostname.toLowerCase();
    return u.protocol === "https:" && !u.username && !u.password && (!u.port || u.port === "443")
      && ["fbcdn.net", "fbsbx.com", "facebook.com"].some(d => host === d || host.endsWith("." + d));
  } catch { return false; }
}

async function imageBytes(url, signal) {
  for (let i = 0; i < 4; i++) {
    if (!permittedImageUrl(url)) throw new Error("Invalid Facebook image host");
    const r = await fetch(url, { redirect: "manual", signal });
    if ([301, 302, 303, 307, 308].includes(r.status)) {
      const next = r.headers.get("location");
      if (!next) throw new Error("Missing image redirect");
      url = new URL(next, url).href;
      continue;
    }
    if (!r.ok || !r.body || Number(r.headers.get("content-length") || 0) > 1048576) throw new Error("Invalid image");
    const mime = (r.headers.get("content-type") || "").split(";")[0].toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) throw new Error("Invalid image type");
    const reader = r.body.getReader(), chunks = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 1048576) { await reader.cancel(); throw new Error("Image too large"); }
      chunks.push(Buffer.from(value));
    }
    const bytes = Buffer.concat(chunks);
    const valid = mime === "image/jpeg" ? bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : mime === "image/png" ? bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : bytes.length > 12 && bytes.toString("ascii",0,4) === "RIFF" && bytes.toString("ascii",8,12) === "WEBP";
    if (!valid) throw new Error("Invalid image signature");
    return { mime, bytes };
  }
  throw new Error("Too many image redirects");
}

// Failure to fetch a picture must never prevent Facebook login.
export async function syncFacebookAvatar(db, userId, facebookId, token, version) {
  if (!userId || !/^\d{3,40}$/.test(String(facebookId)) || !token || !/^v\d+\.\d+$/.test(version)) return;
  try {
    // Repair older worker profiles using the stored Facebook avatar.
    const savedPath = "/api/img?id=" + facebookAvatarId(userId);
    await db.query("update workers set photo=$2 where user_id=$1 and coalesce(photo,'')='' and exists (select 1 from users where id=$1 and logo=$2)", [userId, savedPath]);
    const signal = AbortSignal.timeout(5000);
    const url = new URL("https://graph.facebook.com/" + version + "/" + facebookId + "/picture");
    url.searchParams.set("type", "large");
    url.searchParams.set("redirect", "false");
    url.searchParams.set("access_token", token);
    const response = await fetch(url, { redirect: "error", signal });
    if (!response.ok) return;
    const picture = (await response.json()).data;
    if (!picture?.url || picture.is_silhouette) return;
    const { mime, bytes } = await imageBytes(picture.url, signal);
    const id = facebookAvatarId(userId), imagePath = "/api/img?id=" + id;
    const stored = await db.query(
      "insert into images (id,owner_id,mime,data,created_at) values ($1,$2,$3,$4,$5) " +
      "on conflict (id) do update set mime=excluded.mime,data=excluded.data where images.owner_id=excluded.owner_id returning id",
      [id, userId, mime, bytes.toString("base64"), Date.now()]);
    if (!stored.length) return;
    const updated = await db.query("update users set logo=$2 where id=$1 and (coalesce(logo,'')='' or logo=$2) returning id", [userId, imagePath]);
    if (updated.length) await db.query(
      "update workers set photo=$2 where user_id=$1 and (coalesce(photo,'')='' or photo=$2)", [userId, imagePath]);
  } catch {
    // Keep the existing avatar and session when Meta or storage is unavailable.
  }
}
