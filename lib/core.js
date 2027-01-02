// ThợViệt – API phía server (chạy trên Vercel, nói chuyện với Neon Postgres).
// Mọi kiểm tra quyền nằm ở đây: trình duyệt không bao giờ chạm trực tiếp vào database.
import crypto from "node:crypto";
import { facebookAvatarId } from "./facebook-avatar.js";
import { sendPush, vapidPublicKey } from "./push.js";
import { feedOperations } from "./feed.js";
import { marketLocationOperations } from "./market-location.js";
import { createShopLookup, shopLocationOperations } from "./shop-location.js";
import { pendingAccountWork, deleteAccountSafely, deletionMessage } from "./account-deletion.js";

const CATS = ["Thợ cơ khí", "Thợ điện", "Kỹ sư công trình", "May mặc", "Nhôm kính & cơ khí", "Quảng cáo & in ấn"];
const SERVICE_GROUPS = ["Điện máy & điện lạnh", "Điện dân dụng", "Nước & vệ sinh", "Chống thấm dột", "Nhôm kính & cơ khí", "Quảng cáo & in ấn"];
const SHOP_CATS = ["Sắt thép", "Xi măng, gạch, cát đá", "Sơn và chống thấm", "Thiết bị vệ sinh", "Điện, dây cáp", "Ống nước, phụ kiện", "Gỗ, nội thất", "Kính, nhôm", "Phụ kiện nhôm kính, bản lề", "Vật tư quảng cáo", "Vật liệu khác"];
const CITY_GROUPS = [["Hồ Chí Minh", "TP.HCM", "TP HCM", "HCM", "Sài Gòn", "Bà Rịa - Vũng Tàu", "Bình Dương"], ["Hải Phòng", "Hải Dương"], ["Đà Nẵng", "Quảng Nam"], ["Cần Thơ", "Sóc Trăng", "Hậu Giang"], ["Tuyên Quang", "Hà Giang"], ["Lào Cai", "Yên Bái"], ["Thái Nguyên", "Bắc Kạn"], ["Phú Thọ", "Vĩnh Phúc", "Hòa Bình"], ["Bắc Ninh", "Bắc Giang"], ["Hưng Yên", "Thái Bình"], ["Ninh Bình", "Hà Nam", "Nam Định"], ["Quảng Trị", "Quảng Bình"], ["Quảng Ngãi", "Kon Tum"], ["Gia Lai", "Bình Định"], ["Khánh Hòa", "Ninh Thuận"], ["Lâm Đồng", "Đắk Nông", "Bình Thuận"], ["Đắk Lắk", "Phú Yên"], ["Đồng Nai", "Bình Phước"], ["Tây Ninh", "Long An"], ["Vĩnh Long", "Bến Tre", "Trà Vinh"], ["Đồng Tháp", "Tiền Giang"], ["Cà Mau", "Bạc Liêu"], ["An Giang", "Kiên Giang"]];
const CITY_CANON = Object.fromEntries(CITY_GROUPS.flatMap(group => group.map(city => [city.toLocaleLowerCase("vi"), group[0].toLocaleLowerCase("vi")])));
const canonCity = value => { const key = String(value || "").toLocaleLowerCase("vi").replace(/^(tỉnh|thành phố)\s+/, "").trim(); return CITY_CANON[key] || key; };
const IMG = "/api/img?id=";
const DAY = 86400000;
const s = (x, n) => String(x == null ? "" : x).slice(0, n);
const num = x => (x == null ? null : Number(x));
const J = t => { try { return JSON.parse(t); } catch { return null; } };
const sha = x => crypto.createHash("sha256").update(x).digest("hex");
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k))));
const hashPw = async pw => { const salt = crypto.randomBytes(16); return salt.toString("hex") + ":" + (await scrypt(pw, salt)).toString("hex"); };
const verifyPw = async (pw, stored) => {
  const [salt, h, extra] = String(stored || "").split(":");
  if (extra !== undefined || !/^[a-f0-9]{32}$/i.test(salt || "") || !/^[a-f0-9]{128}$/i.test(h || "")) return false;
  const k = await scrypt(pw, Buffer.from(salt, "hex")), b = Buffer.from(h, "hex");
  return k.length === b.length && crypto.timingSafeEqual(k, b);
};
class HttpErr extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = m => new HttpErr(400, m), forbid = (m = "Không có quyền thực hiện thao tác này.") => new HttpErr(403, m);
const needCustomer = c => { const u=need(c); if(u.role!=="biz"&&u.role!=="sup") throw forbid(); return u; };
const parseCookies = h => Object.fromEntries(String(h || "").split(/;\s*/).filter(Boolean).map(c => {
  const i = c.indexOf("=");
  if (i < 1) return ["", ""];
  try { return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }
  catch { return ["", ""]; }
}));
const cookie = (v, age, req) => `tv_session=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`;
const need = (c, role) => { if (!c.user) throw new HttpErr(401, "Bạn cần đăng nhập."); if (role && c.user.role !== role) throw forbid(); return c.user; };
const isImg = u => !u || /^\/api\/img\?id=[a-f0-9]{24}$/.test(String(u));

/* ---------- đối tượng gửi về cho giao diện ---------- */
const wObj = (r, ct, st, own = false) => { const cv = J(r.cv) || {}; return { id: num(r.id), email: r.user_id || "", name: r.name, cat: r.cat, city: r.city || "", rate: r.rate || "", negot: !!r.negot, exp: num(r.exp) || 0, bio: r.bio || "", skills: J(r.skills) || [], gender: r.gender || "", byear: r.byear || "", photo: r.photo || "", albums: J(r.albums) || [], gallery: [], kind: r.kind || "tho", addr: r.addr || "", workType: cv.workType || "", serviceModes: Array.isArray(cv.serviceModes) ? cv.serviceModes : [], serviceSkills: Array.isArray(cv.serviceSkills) ? cv.serviceSkills : [], serviceTasks: Array.isArray(cv.serviceTasks) ? cv.serviceTasks : [], serviceLat: own && cv.serviceLat != null ? Number(cv.serviceLat) : null, serviceLng: own && cv.serviceLng != null ? Number(cv.serviceLng) : null, shopLat: own && cv.shopLat != null ? Number(cv.shopLat) : null, shopLng: own && cv.shopLng != null ? Number(cv.shopLng) : null, shopLocationSource: r.kind === "shop" ? cv.shopLocationSource || "" : "", work: cv.work || [], edu: cv.edu || [], cert: cv.cert || [], award: cv.award || [], pub: !!r.pub, listed: !!r.listed, phone: own || r.kind === "shop" ? ct?.phone || "" : "", cmail: ct ? ct.cmail || "" : "", ref: ct ? J(ct.ref) || [] : [], busy: st ? !!st.busy : !!r.busy_pub, active: st ? J(st.active) || [] : [], reviews: [] }; };
const jObj = (r, bids) => ({ id: num(r.id), title: r.title, cat: r.cat, city: r.city || "", budget: r.budget || "", days: r.days || "", desc: r.descr || "", photos: J(r.photos) || [], addr: r.addr || "", by: r.owner_id || "", byName: r.owner_name || "", byLogo: r.owner_logo || "", chosen: num(r.chosen) || 0, doneReq: num(r.done_req_at) || 0, done: num(r.done_at) > 0, doneAt: num(r.done_at) || 0, bids: bids || [] });
const cObj = (r, msgs) => ({ id: r.id, owner: r.owner_id, ownerName: r.owner_name || "", ownerLogo: r.owner_logo || "", ownerRole: r.owner_role || "", worker: num(r.worker_id), workerName: r.worker_name || "", workerPhoto: r.worker_photo || "", seen: { o: num(r.seen_o) || 0, w: num(r.seen_w) || 0 }, msgs: msgs || [] });
const mObj = r => { const m = { id: num(r.id), f: r.side, t: r.body || "", ts: num(r.ts) }; const o = J(r.offer), attachment = J(r.attachment); if (o) m.offer = o; if (attachment) m.attachment = attachment; return m; };
const vnDate = ms => new Date(ms).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

export function createApp(db) {
  // Chốt chặn trung tâm: tham số số phải là số nguyên an toàn (số thập phân như tiền/tỷ lệ phí truyền dưới dạng chuỗi); đối tượng, mảng sai kiểu bị từ chối bị từ chối bằng lỗi 400, không bao giờ chạm tới database.
  const q = (t, p = []) => { for (const v of p) if ((typeof v === "number" && !Number.isSafeInteger(v)) || (v !== null && typeof v === "object" && !(Array.isArray(v) && v.length <= 1000 && v.every(x => typeof x === "string")))) throw bad("Dữ liệu gửi lên không hợp lệ."); return db.query(t, p); };
  const shopLookup = createShopLookup(q);
  // Giới hạn chống spam: đếm số lần gần đây trong database, vượt ngưỡng thì trả lỗi 429.
  async function throttle(sql, params, max, msg) { if (num((await q(sql, params))[0].n) >= max) throw new HttpErr(429, msg); }
  const isAdmin = u => !!u && String(process.env.ADMIN_EMAILS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean).includes(String(u.email || "").toLowerCase());
  const billingRequired = async () => (await q("select value from platform_settings where key='billing_required'"))[0]?.value === "true";
  const MYC = "(c.owner_id=$1 or c.worker_id in (select id from workers where user_id=$1))";

  async function authUser(req) {
    const tk = parseCookies(req.headers.cookie).tv_session; if (!tk) return null;
    return (await q("select u.id,u.email,u.name,u.role,u.logo from sessions s join users u on u.id=s.user_id where s.id=$1 and s.expires_at>$2 and u.account_status='active'", [sha(tk), Date.now()]))[0] || null;
  }
  async function startSession(c, uid) {
    const tk = crypto.randomBytes(32).toString("hex");
    await q("delete from sessions where expires_at<$1", [Date.now()]);
    await q("insert into sessions (id,user_id,expires_at) values ($1,$2,$3)", [sha(tk), uid, Date.now() + 30 * DAY]);
    c.out.headers["Set-Cookie"] = cookie(tk, 30 * 86400, c.req);
  }
  async function convFor(c, id) {
    const r = (await q("select c.*,w.user_id as wuid from convs c join workers w on w.id=c.worker_id where c.id=$1", [id]))[0];
    if (!r) throw new HttpErr(404, "Không tìm thấy cuộc trò chuyện.");
    const side = r.owner_id === c.user.id ? "o" : r.wuid === c.user.id ? "w" : null;
    if (!side) throw forbid();
    return { r, side };
  }
  async function workMessage(owner,worker,side,body) {
    const conv=(await q("select id from convs where owner_id=$1 and worker_id=$2",[owner,worker]))[0];
    if(conv){const now=Date.now();await q("insert into messages(conv_id,side,body,ts,upd) values($1,$2,$3,$4,$4)",[conv.id,side,body,now]);}
  }
  async function chatsData(uid) {
    const [C, M, work] = await Promise.all([
      q(`select c.*, coalesce(nullif(ow.logo,''), os.photo, '') as owner_logo, ow.role as owner_role,
          coalesce(nullif(w.photo,''), wu.logo, '') as worker_photo from convs c
          join users ow on ow.id=c.owner_id join workers w on w.id=c.worker_id
          join users wu on wu.id=w.user_id left join workers os on os.user_id=ow.id
          where ${MYC}`, [uid]),
      q(`select m.* from messages m join convs c on c.id=m.conv_id where ${MYC} order by m.id`, [uid]),
      pendingAccountWork(q,uid)]);
    const by = {}; M.forEach(m => (by[m.conv_id] = by[m.conv_id] || []).push(mObj(m)));
    return C.map(r => ({...cObj(r, by[r.id] || []), work:work.filter(x=>x.conv===r.id&&x.type!=="hire")}));
  }
  async function sigOf(uid) {
    const m = (await q(`select count(*) as n, coalesce(max(m.id),0) as mx, coalesce(max(m.upd),0) as up from messages m join convs c on c.id=m.conv_id where ${MYC}`, [uid]))[0];
    const k = (await q(`select count(*) as n from convs c where ${MYC}`, [uid]))[0];
    const work=await pendingAccountWork(q,uid);
    const workSig=sha(JSON.stringify(work.map(x=>[x.type,x.id,x.status,x.conv]).sort())).slice(0,12);
    return `${num(m.mx)}:${num(m.n)}:${num(m.up)}:${num(k.n)}:${workSig}`;
  }

  async function notifyUser(uid, type, title, body, url = "/", data = {}) {
    if (!uid) return;
    const now = Date.now();
    try {
      await q("insert into notifications (user_id,type,title,body,url,data,created_at) values ($1,$2,$3,$4,$5,$6,$7)", [uid, s(type,40), s(title,120), s(body,300), s(url,500), JSON.stringify(data || {}), now]);
      const subs = await q("select id,subscription from push_subscriptions where user_id=$1", [uid]);
      const results = await Promise.all(subs.map(async row => ({ id: row.id, result: await sendPush(row.subscription, { title:s(title,120), body:s(body,300), url:s(url,500), tag:`tv-${type}-${data?.id || now}`, icon:"/icon-192.png", badge:"/icon-192.png", data }) })));
      const expired = results.filter(x => x.result === "expired").map(x => x.id);
      if (expired.length) await q("delete from push_subscriptions where id = any($1::bigint[])", [expired]);
    } catch (e) { console.error("Notification error:", e.message); }
  }
  async function notifyJobParties(jobId, type, title, body, url = "/") {
    const j = (await q("select owner_id,chosen from jobs where id=$1", [jobId]))[0];
    if (!j) return;
    if (j.owner_id) await notifyUser(j.owner_id, type, title, body, url, { jobId });
    if (j.chosen) {
      const w = (await q("select user_id from workers where id=$1", [j.chosen]))[0];
      if (w?.user_id) await notifyUser(w.user_id, type, title, body, url, { jobId });
    }
  }

  const OPS = {
    ...feedOperations({ q, need, bad, forbid, isAdmin, canonCity, throttle, notifyUser }),
    ...marketLocationOperations({ q, need, bad, canonCity }),
    ...shopLocationOperations({ need, bad, forbid, lookupForUser: shopLookup }),
    async signup(c) {
      const a = c.a, email = s(a.email, 200).trim().toLowerCase(), pw = String(a.pw || ""), name = s(a.name, 80).trim(), role = a.role;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad("Email không hợp lệ.");
      if (pw.length < 6 || pw.length > 200) throw bad("Mật khẩu cần từ 6 ký tự.");
      if (!name) throw bad("Vui lòng nhập tên.");
      if (role !== "tho" && role !== "biz" && role !== "sup") throw bad("Vai trò không hợp lệ.");
      if ((await q("select id from users where email=$1", [email])).length) throw new HttpErr(409, "Email này đã được đăng ký.");
      await throttle("select count(*) as n from users where created_at>$1", [Date.now() - 600000], 300, "Hệ thống đang nhận quá nhiều đăng ký. Hãy thử lại sau ít phút.");
      const id = crypto.randomUUID();
      await q("insert into users (id,email,name,role,pw,created_at) values ($1,$2,$3,$4,$5,$6)", [id, email, name, role, await hashPw(pw), Date.now()]);
      await startSession(c, id);
      return { me: { id, name, role, logo: "" } };
    },
    async login(c) {
      const email = s(c.a.email, 200).trim().toLowerCase(), pw = String(c.a.pw || "").slice(0, 200);
      const u = (await q("select * from users where email=$1", [email]))[0];
      if (!u) { await scrypt(pw, Buffer.alloc(16)); throw new HttpErr(401, "Sai email hoặc mật khẩu."); }
      if (u.account_status === "locked") throw new HttpErr(403, "Tài khoản đang bị tạm khóa. Vui lòng liên hệ quản trị viên.");
      if (num(u.lock_until) > Date.now()) throw new HttpErr(429, "Đăng nhập sai quá nhiều lần. Hãy thử lại sau 10 phút.");
      if (!(await verifyPw(pw, u.pw))) {
        const n = num(u.fail_n) + 1;
        await q("update users set fail_n=$2,lock_until=$3 where id=$1", [u.id, n >= 5 ? 0 : n, n >= 5 ? Date.now() + 600000 : 0]);
        throw new HttpErr(401, "Sai email hoặc mật khẩu.");
      }
      if (num(u.fail_n)) await q("update users set fail_n=0,lock_until=0 where id=$1", [u.id]);
      await startSession(c, u.id);
      return { me: { id: u.id, name: u.name, role: u.role, logo: u.logo || "" } };
    },
    async logout(c) {
      const tk = parseCookies(c.req.headers.cookie).tv_session;
      if (tk) await q("delete from sessions where id=$1", [sha(tk)]);
      c.out.headers["Set-Cookie"] = cookie("", 0, c.req);
    },
    async load(c) {
      const u = c.user; if (!u) return { me: null };
      const R = u.role, wWhere = R === "biz" || R === "sup" ? "(moderation_status='approved' or user_id=$1)" : "((kind='shop' and moderation_status='approved') or user_id=$1)";   // chủ thuê và nhà phân phối cùng xem hồ sơ công khai, nhà phân phối còn thấy gian hàng Chợ
      const [W, CT, ST, RV, JB, BD] = await Promise.all([
        q(`select * from workers where ${wWhere}`, [u.id]),
        q(`select * from worker_contact where worker_id in (select id from workers where (${wWhere}) and (user_id=$1 or pub=true))`, [u.id]),
        q("select * from worker_state where worker_id in (select id from workers where user_id=$1)", [u.id]),
        q("select * from reviews order by id desc"),
        q("select j.*, u.logo as owner_logo from jobs j left join users u on u.id=j.owner_id where j.moderation_status='approved' or j.owner_id=$1 order by j.id desc", [u.id]),
        q("select * from bids where worker_id in (select id from workers where user_id=$1) or job_id in (select id from jobs where owner_id=$1)", [u.id])]);
      const key = a => Object.fromEntries(a.map(x => [num(x.worker_id), x])), cm = key(CT), sm = key(ST), rv = {}, bd = {};
      RV.forEach(r => (rv[num(r.worker_id)] = rv[num(r.worker_id)] || []).push({ id: num(r.id), n: r.author_name, s: num(r.stars), t: r.body || "", img: r.img || "", d: vnDate(num(r.at)), v: !!r.verified }));
      BD.forEach(b => (bd[num(b.job_id)] = bd[num(b.job_id)] || []).push({ id: num(b.id), w: num(b.worker_id), p: b.price || "", m: b.msg || "" }));
      return {
        me: { id: u.id, name: u.name, role: u.role, logo: u.logo || "" },
        workers: W.map(r => { const w = wObj(r, cm[num(r.id)], sm[num(r.id)], r.user_id === u.id); w.reviews = rv[w.id] || []; return w; }),
        jobs: JB.map(r => jObj(r, bd[num(r.id)])),
        convs: await chatsData(u.id), sig: await sigOf(u.id)
      };
    },
    async chats(c) { const u = need(c); return { convs: await chatsData(u.id), sig: await sigOf(u.id) }; },
    async chat_poll(c) { const u = need(c); return { sig: await sigOf(u.id) }; },

    async worker_location_save(c) {
      const u=need(c,"tho"),lat=c.a.lat==null?NaN:Number(c.a.lat),lng=c.a.lng==null?NaN:Number(c.a.lng),city=c.a.city==null?null:s(c.a.city,60).trim();
      if(!Number.isFinite(lat)||lat < -90||lat>90||!Number.isFinite(lng)||lng < -180||lng>180) throw bad("Tọa độ vị trí không hợp lệ.");
      const row=(await q("select id,cv from workers where user_id=$1 and kind='tho'",[u.id]))[0];
      if(!row) throw bad("Hãy lưu hồ sơ thợ trước khi lưu vị trí.");
      const cv=J(row.cv)||{};if(!(cv.serviceModes||[]).includes("service_247"))throw bad("Chỉ hồ sơ thợ dịch vụ 24/7 mới lưu vị trí hoạt động.");
      cv.serviceLat=lat;cv.serviceLng=lng;cv.serviceLocationAt=Date.now();const serialized=JSON.stringify(cv);if(serialized.length>100000)throw bad("Dữ liệu hồ sơ quá lớn.");
      await q("update workers set cv=$2,city=coalesce($4,city) where id=$1 and user_id=$3",[num(row.id),serialized,u.id,city]);
      return {ok:true,locationAt:cv.serviceLocationAt};
    },
    async worker_save(c) {
      const u = need(c), shop = u.role === "sup", w = c.a.w || {}, ct = c.a.c || {}, st = c.a.s || {};
      if (!shop && u.role !== "tho") throw forbid();
      const ex = (await q("select id,cv,addr,city from workers where user_id=$1", [u.id]))[0], id = ex ? num(ex.id) : num(w.id);
      if (!Number.isSafeInteger(id) || id <= 0) throw bad("Mã gian hàng không hợp lệ.");
      const profileCv = w.cv && typeof w.cv === "object" ? w.cv : {};
      if (!(shop ? SHOP_CATS : SERVICE_GROUPS).includes(w.cat)) throw bad(shop ? "Loại vật liệu không hợp lệ." : "Nhóm dịch vụ không hợp lệ.");
      const name = s(w.name, 80).trim(); if (!name) throw bad(shop ? "Vui lòng nhập tên doanh nghiệp." : "Vui lòng nhập họ tên.");
      const phone = s(ct.phone, 30).trim(), phoneDigits = phone.replace(/\D/g, "");
      if (!shop && (phoneDigits.length < 8 || phoneDigits.length > 15)) throw bad("Thợ cần nhập số điện thoại hợp lệ (8–15 chữ số). Số này sẽ được ẩn trên hồ sơ.");
      if (shop && (!s(w.addr, 200).trim() || !phone)) throw bad("Vui lòng nhập địa chỉ và số điện thoại.");
      const skills = JSON.stringify((Array.isArray(w.skills) ? w.skills : []).slice(0, 40).map(x => s(x, 60).trim()).filter(Boolean));
        const albumList = Array.isArray(w.albums) ? w.albums.slice(0, 20).map(a => {
          if (!a || typeof a !== "object" || Array.isArray(a) || !/^[A-Za-z0-9_-]{1,40}$/.test(String(a.id || ""))) throw bad("Thư mục công trình không hợp lệ.");
          if (a.photos != null && !Array.isArray(a.photos)) throw bad("Danh sách ảnh công trình không hợp lệ.");
          const photos = (a.photos || []).slice(0, 12).map(p => {
            if (!p || typeof p !== "object" || Array.isArray(p) || !isImg(p.src)) throw bad("Ảnh album chưa được tải lên hệ thống.");
            return { src: s(p.src, 300), e: s(p.e, 20), note: s(p.note, 500) };
          });
          return { id: String(a.id), title: s(a.title, 120), place: s(a.place, 60), addr: s(a.addr, 200), year: s(a.year, 10), role: s(a.role, 100), desc: s(a.desc, 2000), photos };
        }) : [];
      const albums = JSON.stringify(albumList), cvObj = profileCv;
      const modes = Array.isArray(cvObj.serviceModes) ? [...new Set(cvObj.serviceModes.map(x=>s(x,30)))] : [], groups = Array.isArray(cvObj.serviceSkills) ? [...new Set(cvObj.serviceSkills.map(x=>s(x,80)))] : [], tasks = Array.isArray(cvObj.serviceTasks) ? [...new Set(cvObj.serviceTasks.slice(0,100).map(x=>s(x,120).trim()).filter(Boolean))] : [];
      if(!shop&&(modes.some(x=>x!=="service_247") || groups.some(x=>!SERVICE_GROUPS.includes(x)) || modes.length!==1 || modes[0]!=="service_247")) throw bad("Hồ sơ thợ chỉ hỗ trợ dịch vụ 24/7.");
      const serviceLat=cvObj.serviceLat==null?null:Number(cvObj.serviceLat),serviceLng=cvObj.serviceLng==null?null:Number(cvObj.serviceLng);
      if((serviceLat!==null&&(!Number.isFinite(serviceLat)||serviceLat < -90||serviceLat>90))||(serviceLng!==null&&(!Number.isFinite(serviceLng)||serviceLng < -180||serviceLng>180))||(serviceLat===null)!==(serviceLng===null)) throw bad("Vị trí hoạt động không hợp lệ.");
      if(modes.includes("service_247")&&!groups.length) throw bad("Bật dịch vụ 24/7 cần chọn ít nhất một nhóm dịch vụ.");
      const oldCv=ex?(J(ex.cv)||{}):{};
      if(shop){
        let a=cvObj.shopLat, b=cvObj.shopLng;
        if(!Object.hasOwn(cvObj,"shopLat") && !Object.hasOwn(cvObj,"shopLng")){
          a=oldCv.shopLat; b=oldCv.shopLng;
        }
        if(a==null && b==null){a=null;b=null;}
        else if(typeof a!=="number"||typeof b!=="number"||!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>90||Math.abs(b)>180)
          throw bad("Vị trí cửa hàng không hợp lệ.");
        if(ex && (s(w.addr,200).trim()!==String(ex.addr||"") || canonCity(w.city)!==canonCity(ex.city)) && a===oldCv.shopLat && b===oldCv.shopLng){a=null;b=null;}
        let source=["gps","map_link","geoapify"].includes(cvObj.shopLocationSource) ? cvObj.shopLocationSource :
          (a===oldCv.shopLat && b===oldCv.shopLng ? oldCv.shopLocationSource||"gps" : "gps");
        if(a===null && process.env.GEOAPIFY_API_KEY){
          try {
            const found=await shopLookup(u.id,s(w.addr,200).trim(),s(w.city,60).trim());
            const match=found.items.find(x=>x.exact);
            if(match){a=match.lat;b=match.lng;source="geoapify";}
          } catch { /* Saving a shop still works if lookup is unavailable. */ }
        }
        cvObj.shopLat=a;cvObj.shopLng=b;cvObj.shopLocationSource=a===null?"":source;
      }
      cvObj.serviceLocationAt=serviceLat===null?null:
        oldCv.serviceLat===serviceLat&&oldCv.serviceLng===serviceLng?(oldCv.serviceLocationAt||null):Date.now();
      cvObj.serviceModes=modes;cvObj.serviceSkills=groups;cvObj.serviceTasks=tasks;cvObj.serviceLat=serviceLat;cvObj.serviceLng=serviceLng;const cv=JSON.stringify(cvObj);
      const ref=JSON.stringify(Array.isArray(ct.ref)?ct.ref:[]),service247=!shop,oldState=ex?(await q("select busy,active from worker_state where worker_id=$1",[id]))[0]:null,oldActive=oldState?J(oldState.active)||[]:[];if(service247&&oldActive.length)throw bad("Hãy kết thúc công việc đang hoạt động trước khi cập nhật hồ sơ.");const activeItems=service247?[]:oldActive,active=JSON.stringify(activeItems),stateBusy=service247?false:!!oldState?.busy;
      if (albums.length > 300000 || cv.length > 100000 || ref.length > 20000 || active.length > 20000) throw bad("Dữ liệu quá lớn.");
      const photo = s(w.photo, 300) || (u.logo === "/api/img?id=" + facebookAvatarId(u.id) ? u.logo : "");
      if (/data:/i.test(photo + albums) || !isImg(photo)) throw bad("Ảnh chưa được tải lên.");
      const busyPub = service247 ? activeItems.length>0 : !!st.busy;
      const r = await q(`insert into workers (id,user_id,name,cat,city,rate,negot,exp,bio,skills,gender,byear,photo,albums,cv,pub,busy_pub,created_at,kind,addr,listed)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
        on conflict (id) do update set name=excluded.name,cat=excluded.cat,city=excluded.city,rate=excluded.rate,negot=excluded.negot,exp=excluded.exp,bio=excluded.bio,skills=excluded.skills,gender=excluded.gender,byear=excluded.byear,photo=excluded.photo,albums=excluded.albums,cv=excluded.cv,pub=excluded.pub,busy_pub=excluded.busy_pub,addr=excluded.addr,listed=excluded.listed
        where workers.user_id=excluded.user_id returning id`,
      [id, u.id, name, w.cat, s(w.city, 60), s(w.rate, 60), !!w.negot, Math.max(0, Math.min(80, parseInt(w.exp) || 0)), s(w.bio, 3000), skills, s(w.gender, 10), s(w.byear, 4), photo, albums, cv, shop ? true : !!w.pub, busyPub, Date.now(), shop ? "shop" : "tho", s(w.addr, 200).trim(), shop ? false : !!w.listed]);
      if (!r.length) throw forbid();
      await q(`insert into worker_contact (worker_id,phone,cmail,ref) values ($1,$2,$3,$4) on conflict (worker_id) do update set phone=excluded.phone,cmail=excluded.cmail,ref=excluded.ref`, [id, phone, s(ct.cmail, 120), ref]);
      await q(`insert into worker_state (worker_id,busy,active) values ($1,$2,$3) on conflict (worker_id) do update set busy=excluded.busy,active=excluded.active`, [id, stateBusy, active]);
      return { id, ...(shop ? {shopLat:cvObj.shopLat,shopLng:cvObj.shopLng,shopLocationSource:cvObj.shopLocationSource} : {}) };
    },
    async worker_call(c) {
      const u = needCustomer(c), workerId = num(c.a.worker);
      if (!Number.isSafeInteger(workerId) || workerId <= 0) throw bad("Mã hồ sơ thợ không hợp lệ.");
      const now = Date.now();
      await throttle("select count(*) as n from notifications where type='worker_call' and data->>'callerId'=$1 and created_at>$2", [u.id, now - 600000], 5, "Bạn đã yêu cầu gọi nhiều lần. Hãy thử lại sau ít phút.");
      await throttle("select count(*) as n from notifications where type='worker_call' and data->>'callerId'=$1 and created_at>$2", [u.id, now - DAY], 20, "Bạn đã đạt giới hạn gọi trong ngày.");
      const target = (await q(`select w.name,w.user_id,ct.phone from workers w
        join worker_contact ct on ct.worker_id=w.id join users wu on wu.id=w.user_id
        where w.id=$1 and w.kind='tho' and w.moderation_status='approved' and wu.account_status='active'`, [workerId]))[0];
      if (!target || !target.user_id) throw new HttpErr(404, "Không tìm thấy hồ sơ thợ đang hoạt động.");
      const digits = String(target.phone || "").replace(/\D/g, "");
      if (digits.length < 8 || digits.length > 15) throw bad("Thợ chưa có số điện thoại hợp lệ.");
      await q("insert into notifications (user_id,type,title,body,url,data,created_at) values ($1,'worker_call',$2,$3,'/worker.html#gianhang',$4,$5)", [target.user_id, "Có khách thuê yêu cầu gọi bạn", `${u.name} đã mở số điện thoại để gọi.`, JSON.stringify({ callerId: u.id, callerName: u.name, workerId }), now]);
      return { phone: target.phone };
    },
    async service_nearby(c) {
      needCustomer(c);
      const group=s(c.a.group,80).trim(), task=s(c.a.task,120).trim(), city=s(c.a.city,60).trim();
      const lat=c.a.lat==null?null:Number(c.a.lat), lng=c.a.lng==null?null:Number(c.a.lng);
      const byGeo=lat!==null&&lng!==null;
      if(byGeo&&(!Number.isFinite(lat)||lat < -90||lat>90||!Number.isFinite(lng)||lng < -180||lng>180)) throw bad("Vị trí tìm kiếm không hợp lệ.");
      if(!byGeo&&!city) throw bad("Hãy cho phép vị trí hoặc chọn tỉnh/thành.");
      const rows=await q("select w.*,ct.cmail as contact_email,st.busy as state_busy,st.active as state_active from workers w join users u on u.id=w.user_id left join worker_contact ct on ct.worker_id=w.id left join worker_state st on st.worker_id=w.id where w.kind='tho' and w.moderation_status='approved' and u.account_status='active' and not exists (select 1 from jobs j where j.chosen=w.id and j.done_at=0) order by w.id desc limit 1000");
      const rad=(a)=>a*Math.PI/180, dist=(a,b,x,y)=>{const d1=rad(x-a),d2=rad(y-b),z=Math.sin(d1/2)**2+Math.cos(rad(a))*Math.cos(rad(x))*Math.sin(d2/2)**2;return 6371*2*Math.atan2(Math.sqrt(z),Math.sqrt(1-z))};
      const items=[];
      for(const r of rows){const cv=J(r.cv)||{},modes=Array.isArray(cv.serviceModes)?cv.serviceModes:[],skills=Array.isArray(cv.serviceSkills)?cv.serviceSkills:[],tasks=Array.isArray(cv.serviceTasks)?cv.serviceTasks:[];if(!modes.includes("service_247")||(group&&!skills.includes(group))||(task&&!tasks.includes(task)))continue;
        let km=null;if(byGeo){if(cv.serviceLat==null||cv.serviceLng==null)continue;const a=Number(cv.serviceLat),b=Number(cv.serviceLng);if(!Number.isFinite(a)||!Number.isFinite(b))continue;km=dist(lat,lng,a,b);if(km>50)continue}else if(canonCity(r.city)!==canonCity(city))continue;
        const worker=wObj(r,{cmail:r.contact_email},{busy:!!r.state_busy,active:J(r.state_active)||[]},false);if(worker.busy||(worker.active||[]).length)continue;items.push({...worker,serviceModes:modes,serviceSkills:skills,serviceTasks:tasks,serviceLocationAt:Number(cv.serviceLocationAt)||null,distanceKm:km===null?null:Number(km.toFixed(1))});
      }
      items.sort((a,b)=>(a.distanceKm??9999)-(b.distanceKm??9999)||Number(a.busy)-Number(b.busy));
      if(items.length){const ids=items.map(x=>String(x.id)),reviews=await q("select worker_id,author_name,stars,body,img,at,verified from reviews where worker_id=any($1::bigint[]) order by id desc",[ids]);for(const x of items)x.reviews=reviews.filter(y=>num(y.worker_id)===x.id).map(y=>({n:y.author_name,s:num(y.stars),t:y.body||"",img:y.img||"",d:vnDate(num(y.at)),v:!!y.verified}))}
      return {items:items.slice(0,100),radiusKm:byGeo?50:null,city:byGeo?"":city};
    },
    async job_save(c) {
      const u = need(c, "biz"), j = c.a.j || {}, id = num(j.id);
      if (await billingRequired()) {
        const plan = (await q("select subscription_tier,subscription_until from users where id=$1", [u.id]))[0];
        if (!plan || !["vip", "vip_plus"].includes(plan.subscription_tier) || num(plan.subscription_until) <= Date.now()) throw new HttpErr(403, "Nền tảng đang yêu cầu gói tháng còn hiệu lực để đăng dự án. Vui lòng liên hệ quản trị viên để đăng ký hoặc gia hạn gói.");
      }
      if (!Number.isSafeInteger(id) || id <= 0) throw bad("Mã dự án không hợp lệ.");
      if (!CATS.includes(j.cat)) throw bad("Ngành nghề không hợp lệ.");
      const title = s(j.title, 150).trim(); if (!title) throw bad("Vui lòng nhập tên dự án.");
      const chosen = num(j.chosen) || null;
      if (chosen && !(await q("select id from workers where id=$1 and kind='tho'", [chosen])).length) throw bad("Thợ được chọn không hợp lệ.");
      const photos = (Array.isArray(j.photos) ? j.photos : []).slice(0, 6).map(x => s(x, 300));
      if (photos.some(p => !/^\/api\/img\?id=[a-f0-9]{24}$/.test(p))) throw bad("Ảnh chưa được tải lên.");
      const existingJob=(await q("select id,chosen,done_at from jobs where id=$1 and owner_id=$2",[id,u.id]))[0];
      if(existingJob?.chosen && !num(existingJob.done_at) && num(existingJob.chosen)!==chosen)
        throw bad("Hãy hủy hoặc hoàn thành công việc trong Tin nhắn trước khi đổi thợ.");
      const jobExists = (await q("select id from jobs where id=$1", [id])).length > 0;
      if (!jobExists)
        await throttle("select count(*) as n from jobs where owner_id=$1 and created_at>$2", [u.id, Date.now() - 3600000], 15, "Bạn đăng quá nhiều dự án trong 1 giờ. Hãy thử lại sau.");
      const r = await q(`insert into jobs (id,owner_id,owner_name,title,cat,city,budget,days,descr,chosen,created_at,photos,addr) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
        on conflict (id) do update set title=excluded.title,cat=excluded.cat,city=excluded.city,budget=excluded.budget,days=excluded.days,descr=excluded.descr,chosen=case when jobs.done_at>0 then jobs.chosen else excluded.chosen end,photos=excluded.photos,addr=excluded.addr
        where jobs.owner_id=excluded.owner_id and (jobs.chosen is null or jobs.done_at>0 or jobs.chosen is not distinct from excluded.chosen) returning id`,
      [id, u.id, u.name, title, j.cat, s(j.city, 60), s(j.budget, 60), s(j.days, 60), s(j.desc, 3000), chosen, Date.now(), JSON.stringify(photos), s(j.addr, 200).trim()]);
      if (!r.length) throw forbid();
      // Chỉ phát thông báo khi tạo mới, không gửi lại mỗi lần hồ sơ dự án được đồng bộ/cập nhật.
      if (!jobExists) {
        const city = s(j.city, 60).trim();
        const workers = await q(`select distinct w.user_id from workers w join users u on u.id=w.user_id
          where w.kind='tho' and w.moderation_status='approved' and w.cat=$1 and u.account_status='active'
            and $2<>'' and lower(trim(w.city))=lower(trim($2))
          limit 250`, [j.cat, city]);
        await Promise.all(workers.filter(w => w.user_id !== u.id).map(w => notifyUser(w.user_id, "matching_job", "Việc mới phù hợp với bạn", `${title}${city ? ` · ${city}` : ""}`, "/worker.html#gianhang", { jobId: id, title })));
      }
    },
    async job_delete(c) {
      const u = need(c, "biz"), id = num(c.a.id);
      if (!Number.isSafeInteger(id) || id <= 0) throw bad("Mã dự án không hợp lệ.");
      const row = (await q("select photos,chosen,done_at from jobs where id=$1 and owner_id=$2", [id, u.id]))[0];
      if (!row) throw new HttpErr(404, "Không tìm thấy dự án của bạn.");
      if(row.chosen&&!num(row.done_at))throw bad("Hãy hủy hoặc hoàn thành công việc trong Tin nhắn trước khi xóa dự án.");
      await q("delete from jobs where id=$1 and owner_id=$2", [id, u.id]);
      for (const p of (J(row.photos) || []).slice(0, 6)) { const k = String(p).slice(IMG.length); if (/^[a-f0-9]{24}$/.test(k)) await q("delete from images where id=$1 and owner_id=$2", [k, u.id]); }   // dọn ảnh của dự án
    },
    async job_assign(c) {
      const u = need(c, "tho"), w = num(c.a.worker), job = num(c.a.job);
      const mine = (await q("select id from workers where id=$1 and user_id=$2", [w, u.id]))[0]; if (!mine) throw forbid();
      if (c.a.on) {
        const r=await q("update jobs set chosen=$2 where id=$1 and moderation_status='approved' and (chosen is null or chosen=$2) returning owner_id,title", [job, w]);
        if(r.length && r[0].owner_id) await notifyUser(r[0].owner_id,"worker_selected","Thợ đã nhận dự án",`Thợ đã chọn tham gia dự án ${r[0].title}.`,`/owner.html#w-${w}`,{jobId:job,workerId:w});
      } else throw bad("Hãy nhờ người thuê hủy công việc trong Tin nhắn.");
    },
    // Thợ báo đã xong việc (chờ chủ dự án xác nhận)
    async job_done_request(c) {
      const u = need(c, "tho"), job = num(c.a.job);
      if (!Number.isSafeInteger(job) || job <= 0) throw bad("Mã dự án không hợp lệ.");
      const r = await q("update jobs set done_req_at=$2 where id=$1 and done_at=0 and chosen in (select id from workers where user_id=$3) returning chosen", [job, Date.now(), u.id]);
      if (!r.length) throw forbid("Bạn không phải thợ được chọn cho dự án này, hoặc dự án đã hoàn thành.");
      const owner=(await q("select owner_id from jobs where id=$1",[job]))[0],worker=num(r[0].chosen);
      if(owner?.owner_id) await notifyUser(owner.owner_id,"completion_request","Thợ báo đã hoàn thành","Thợ đã gửi yêu cầu xác nhận hoàn thành công việc.",worker?`/owner.html#w-${worker}`:"/owner.html",{jobId:job,workerId:worker});
    },
    // Chủ dự án xác nhận hoàn thành: mốc này là căn cứ để xác thực đánh giá (và sau này là tính phí)
    async job_done_confirm(c) {
      const u = need(c, "biz"), job = num(c.a.job);
      if (!Number.isSafeInteger(job) || job <= 0) throw bad("Mã dự án không hợp lệ.");
      const j = (await q("select chosen,done_at from jobs where id=$1 and owner_id=$2", [job, u.id]))[0];
      if (!j) throw new HttpErr(404, "Không tìm thấy dự án của bạn.");
      if (!j.chosen) throw bad("Hãy chọn thợ trước khi xác nhận hoàn thành.");
      if (num(j.done_at) > 0) return;
      await q("update jobs set done_at=$2 where id=$1 and owner_id=$3 and done_at=0", [job, Date.now(), u.id]);
      await workMessage(u.id,j.chosen,"o","Người thuê đã xác nhận hoàn thành công việc.");
      const worker=(await q("select user_id from workers where id=$1",[j.chosen]))[0];
      if(worker?.user_id) await notifyUser(worker.user_id,"job_completed","Chủ dự án xác nhận hoàn thành","Công việc của bạn đã được xác nhận hoàn thành.","/worker.html",{jobId:job});
    },
    async bid_add(c) {
      const u = need(c, "tho"), w = num(c.a.worker), job = num(c.a.job);
      if (!(await q("select id from workers where id=$1 and user_id=$2", [w, u.id])).length) throw forbid();
      const j=(await q("select id,owner_id,title from jobs where id=$1 and done_at=0 and moderation_status='approved'", [job]))[0]; if(!j) throw bad("Không tìm thấy dự án đang tuyển thợ.");
      await q("insert into bids (job_id,worker_id,price,msg,created_at) values ($1,$2,$3,$4,$5) on conflict (job_id,worker_id) do nothing", [job, w, s(c.a.price, 60), s(c.a.msg, 1000), Date.now()]);
      if(j.owner_id) await notifyUser(j.owner_id,"new_bid","Có báo giá mới",`Thợ vừa gửi báo giá cho dự án ${j.title}.`,`/owner.html#w-${w}`,{jobId:job,workerId:w});
      return { id: num((await q("select id from bids where job_id=$1 and worker_id=$2", [job, w]))[0].id) };
    },
    async conv_add(c) {
      const u = need(c), a = c.a, wId = num(a.worker), W = (await q("select id,user_id,name,moderation_status from workers where id=$1", [wId]))[0];
      if (!W) throw bad("Không tìm thấy thợ.");
      if ((u.role === "biz"||u.role === "sup") && W.moderation_status !== "approved") throw bad("Hồ sơ thợ chưa được quản trị viên duyệt.");
      let owner;
      if (u.role === "sup" && a.owner && W.user_id === u.id) owner = s(a.owner, 64);
      else if (u.role === "biz"||u.role === "sup") owner = u.id;
      else { if (W.user_id !== u.id) throw forbid(); owner = s(a.owner, 64); }
      const O = (await q("select id,name from users where id=$1 and role in ('biz','sup')", [owner]))[0]; if (!O) throw bad("Không tìm thấy tài khoản khách hàng.");
      if (!(await q("select id from convs where owner_id=$1 and worker_id=$2", [owner, wId])).length)
        await throttle("select count(*) as n from convs where created_at>$2 and (owner_id=$1 or worker_id in (select id from workers where user_id=$1))", [u.id, Date.now() - 3600000], 40, "Bạn đã bắt đầu quá nhiều cuộc trò chuyện trong 1 giờ. Hãy thử lại sau.");
      const id = /^c\d{1,20}$/.test(String(a.id || "")) ? a.id : "c" + Date.now();
      await q("insert into convs (id,owner_id,worker_id,owner_name,worker_name,created_at) values ($1,$2,$3,$4,$5,$6) on conflict (owner_id,worker_id) do nothing", [id, owner, wId, O.name, W.name, Date.now()]);
      return { id: (await q("select id from convs where owner_id=$1 and worker_id=$2", [owner, wId]))[0].id };
    },
    async hire_start(c) {
      const u = needCustomer(c), workerId = num(c.a.worker);
      if (!Number.isSafeInteger(workerId) || workerId <= 0) throw bad("Mã hồ sơ thợ không hợp lệ.");
      if (!(await q("select id from convs where owner_id=$1 and worker_id=$2", [u.id,workerId])).length)
        await throttle("select count(*) as n from convs where created_at>$2 and (owner_id=$1 or worker_id in (select id from workers where user_id=$1))", [u.id,Date.now()-3600000], 40, "Bạn đã bắt đầu quá nhiều cuộc trò chuyện trong 1 giờ. Hãy thử lại sau.");
      const hireId = crypto.randomUUID(), convId = `c${Date.now()}${crypto.randomBytes(5).toString("hex")}`, now = Date.now();
      const profile=(await q("select cv from workers where id=$1",[workerId]))[0];if(!profile)throw bad("Không tìm thấy hồ sơ thợ.");const serviceHire=(J(profile.cv)?.serviceModes||[]).includes("service_247");if(!serviceHire)throw bad("Chỉ có thể thuê hồ sơ thợ dịch vụ 24/7.");const offer = JSON.stringify({ kind: "hire", hireId, mode: "service_247", job: "Đơn dịch vụ", st: "active" });
      const rows = await q(`with target as (
          select w.id,w.name from workers w join users wu on wu.id=w.user_id
          left join worker_state st on st.worker_id=w.id
          where w.id=$1 and w.kind='tho' and w.moderation_status='approved' and wu.account_status='active'
            and not w.busy_pub and not coalesce(st.busy,false) and (not $8::boolean or coalesce(st.active,'[]')::jsonb='[]'::jsonb)
            and (not $8::boolean or not exists (select 1 from jobs j where j.chosen=w.id and j.done_at=0))
        ), cv as (
          insert into convs (id,owner_id,worker_id,owner_name,worker_name,created_at)
          select $2,$3,target.id,$4,target.name,$5 from target
          on conflict (owner_id,worker_id) do update set worker_name=excluded.worker_name returning id
        ), claimed as (
          insert into worker_state (worker_id,busy,active)
          select target.id,false,jsonb_build_array(jsonb_build_object('hireId',$6::text,'cid',cv.id,'job','Đã nhận việc'))::text
          from target cross join cv where $8::boolean
          on conflict (worker_id) do update set active=excluded.active
          where worker_state.busy=false and worker_state.active::jsonb='[]'::jsonb
          returning worker_id
        ), new_msg as (
          insert into messages (conv_id,side,body,offer,attachment,ts,upd)
          select cv.id,'o','',$7,null,$5,$5 from cv where not $8::boolean or exists (select 1 from claimed) returning id,conv_id
        ) select id,conv_id from new_msg`, [workerId,convId,u.id,u.name,now,hireId,offer,serviceHire]);
      if (!rows.length) throw new HttpErr(409, "Thợ vừa bận hoặc đã nhận việc khác. Hãy tải lại danh sách thợ.");
      if(serviceHire) await q("update workers set busy_pub=true where id=$1", [workerId]);
      const worker = (await q("select user_id from workers where id=$1", [workerId]))[0];
      if (worker?.user_id) await notifyUser(worker.user_id,"work_invite","Bạn đã được thuê",`${u.name} đã thuê bạn. Hai bên có thể trao đổi chi tiết trong tin nhắn.`,`/worker.html#chat-${rows[0].conv_id}`,{conversationId:rows[0].conv_id,messageId:num(rows[0].id)});
      return { conv: rows[0].conv_id, hireId, messageId: num(rows[0].id) };
    },
    async hire_end(c) {
      const u = needCustomer(c), messageId = num(c.a.msg), result = String(c.a.result || "");
      if (!Number.isSafeInteger(messageId) || messageId <= 0 || !["done","cancel"].includes(result)) throw bad("Thông tin kết thúc việc không hợp lệ.");
      const msg = (await q("select id,conv_id,offer from messages where id=$1", [messageId]))[0];
      if (!msg || !msg.offer) throw bad("Không tìm thấy lượt thuê.");
      const convo = (await q("select id,owner_id,worker_id from convs where id=$1", [msg.conv_id]))[0];
      if (!convo || convo.owner_id !== u.id) throw forbid();
      const hire = J(msg.offer);
      const isNewHire = hire?.kind === "hire" && hire.st === "active" && !!hire.hireId;
      const isAcceptedOffer = hire && hire.st === "ok";
      if (!isNewHire && !isAcceptedOffer) throw bad("Lượt thuê này đã được xử lý.");
      const workerId = num(convo.worker_id),workerProfile=(await q("select cv from workers where id=$1",[workerId]))[0],serviceHire=hire.mode==="service_247"||(J(workerProfile?.cv)?.serviceModes||[]).includes("service_247"),stars=result==="done"?Number(c.a.stars):null;
      if(serviceHire&&result==="done"&&(!Number.isInteger(stars)||stars<1||stars>5))throw bad("Vui lòng chọn từ 1 đến 5 sao để xác nhận hoàn thành dịch vụ.");
      // A confirmed hire is the source of truth. Legacy worker_state.active
      // entries may have a different shape, so release the worker even when
      // the old active item cannot be matched by hireId/cid/job.
      hire.st = result;
      // Claim the end action and release both availability fields in one SQL
      // statement. This prevents a stale/double click from leaving the worker
      // marked busy after the hire message has already been closed.
      const ended = await q(`with ended as (
          update messages set offer=$2,job_completed=$4,upd=$3
          where id=$1 and conv_id=$5 and offer::jsonb->>'st'=any($6::text[])
          returning conv_id
        ), target as (
          select c.worker_id from convs c join ended e on e.conv_id=c.id
        ), review_added as (
          insert into reviews (worker_id,author_id,author_name,stars,body,img,at,verified)
          select t.worker_id,$8,$9,$7::int,'','',$3,true from target t
          where $4 and $10::boolean and $7::int between 1 and 5
          returning worker_id
        ), released_state as (
          insert into worker_state (worker_id,busy,active)
          select worker_id,false,'[]' from target where $10::boolean
          on conflict (worker_id) do update set busy=false,active='[]'
          returning worker_id
        ), released_worker as (
          update workers w set busy_pub=false from target t where w.id=t.worker_id and $10::boolean
          returning w.id
        )
        select e.conv_id,t.worker_id from ended e join target t on true
        where (not $10::boolean or exists (select 1 from released_state rs where rs.worker_id=t.worker_id))
          and (not $10::boolean or exists (select 1 from released_worker rw where rw.id=t.worker_id))
          and (not $10::boolean or not $4 or exists (select 1 from review_added ra where ra.worker_id=t.worker_id))`,
        [messageId,JSON.stringify(hire),Date.now(),result==="done",msg.conv_id,isNewHire?["active"]:["ok"],stars,u.id,u.name,serviceHire]);
      if (!ended.length) throw bad("Lượt thuê này đã được xử lý hoặc không còn hoạt động.");
      if (isAcceptedOffer && num(hire.jobId) > 0) {
        if (result === "done") await q("update jobs set done_at=$2,done_req_at=0 where id=$1 and owner_id=$3 and chosen=$4 and done_at=0", [num(hire.jobId),Date.now(),u.id,num(convo.worker_id)]);
        else await q("update jobs set chosen=null,done_req_at=0 where id=$1 and owner_id=$2 and chosen=$3 and done_at=0", [num(hire.jobId),u.id,num(convo.worker_id)]);
      }
      await q("insert into messages (conv_id,side,body,ts,upd) values ($1,'o',$2,$3,$3)", [msg.conv_id,result==="done"?"Việc đã hoàn thành":"Đã hủy việc",Date.now()]);
      const worker = (await q("select user_id from workers where id=$1", [num(convo.worker_id)]))[0];
      if (worker?.user_id) await notifyUser(worker.user_id,result==="done"?"Công việc đã hoàn thành":"Chủ dự án đã hủy việc",result==="done"?`${u.name} đã xác nhận hoàn thành công việc.${serviceHire?" Bạn đã trở về trạng thái rảnh.":" Trạng thái rảnh/bận vẫn do bạn tự quản lý."}`:`${u.name} đã hủy việc.${serviceHire?" Bạn đã trở về trạng thái rảnh.":" Trạng thái rảnh/bận vẫn do bạn tự quản lý."}`,`/worker.html#chat-${msg.conv_id}`,{conversationId:msg.conv_id,messageId});
      return { status: result };
    },
    async conv_seen(c) {
      need(c); const { side } = await convFor(c, c.a.id), ts = num(c.a.ts) || 0;
      if (side === "o") await q("update convs set seen_o=$2 where id=$1 and seen_o<$2", [c.a.id, ts]);
      else await q("update convs set seen_w=$2 where id=$1 and seen_w<$2", [c.a.id, ts]);
    },
    async msg_add(c) {
      need(c); const a = c.a, { side } = await convFor(c, a.conv), body = s(a.body, 4000);
      let offer = null;
      if (a.offer) { if (side !== "o") throw forbid(); const o = a.offer; offer = JSON.stringify({ job: s(o.job, 200), jobId: num(o.jobId) || 0, price: s(o.price, 60), days: s(o.days, 60), note: s(o.note, 1000), st: "pending" }); }
      let attachment = null;
      if (a.attachment && a.attachment.type === "image") {
        const url = s(a.attachment.url, 300), match = /^\/api\/img\?id=([a-f0-9]{24})$/.exec(url);
        if (!match || !(await q("select id from images where id=$1 and owner_id=$2", [match[1], c.user.id])).length) throw bad("Ảnh chat không hợp lệ hoặc không thuộc tài khoản của bạn.");
        attachment = JSON.stringify({ type: "image", url });
      } else if (a.attachment && a.attachment.type === "location") {
        const lat = Number(a.attachment.lat), lng = Number(a.attachment.lng);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) throw bad("Vị trí không hợp lệ.");
        attachment = JSON.stringify({ type: "location", lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 });
      } else if (a.attachment) throw bad("Loại tệp đính kèm không được hỗ trợ.");
      if (a.offer && attachment) throw bad("Không thể đính kèm ảnh/vị trí vào lời mời công việc.");
      if (!body.trim() && !attachment && !offer) throw bad("Tin nhắn trống.");
      const now = Date.now(); let ts = Math.round(Number(a.ts)); if (!Number.isFinite(ts) || Math.abs(ts - now) > DAY) ts = now;
      const SENT = "select count(*) as n from messages m join convs c on c.id=m.conv_id where m.upd>$2 and ((m.side='o' and c.owner_id=$1) or (m.side='w' and c.worker_id in (select id from workers where user_id=$1)))";
      await throttle(SENT, [c.user.id, now - 60000], 30, "Bạn gửi tin nhắn quá nhanh. Hãy chờ một chút rồi gửi tiếp.");
      await throttle(SENT, [c.user.id, now - 3600000], 400, "Bạn đã gửi quá nhiều tin nhắn trong 1 giờ. Hãy thử lại sau.");
      const r = await q("insert into messages (conv_id,side,body,offer,attachment,ts,upd) values ($1,$2,$3,$4,$5,$6,$7) returning id", [a.conv, side, body, offer, attachment, ts, now]);
      const conv=(await q("select c.owner_id,w.user_id as worker_user,ou.role as owner_role from convs c join workers w on w.id=c.worker_id join users ou on ou.id=c.owner_id where c.id=$1",[a.conv]))[0];
      const recipient=side==='o'?conv?.worker_user:conv?.owner_id;
      const preview=offer?"Doanh nghiệp vừa gửi đề nghị công việc.":body.trim()?s(body,120):attachment&&J(attachment)?.type==="image"?"Đã gửi một ảnh.":"Đã chia sẻ vị trí.";
      if(recipient) await notifyUser(recipient,offer?"work_invite":"new_message",offer?"Bạn có lời mời nhận việc":"Bạn có tin nhắn mới",preview,`${side==='o'?"/worker.html":conv?.owner_role==="sup"?"/supplier.html":"/owner.html"}#chat-${a.conv}`,{conversationId:a.conv,messageId:num(r[0].id),actorId:c.user.id});
      return { id: num(r[0].id) };
    },
    async offer_set(c) {
      need(c, "tho"); const m = (await q("select id,offer,conv_id from messages where id=$1", [num(c.a.msg)]))[0];
      if (!m || !m.offer) throw bad("Không tìm thấy đề nghị.");
      if ((await convFor(c, m.conv_id)).side !== "w") throw forbid();
      const o = J(m.offer), st = String(c.a.st);
      if (!["ok", "no", "cancel"].includes(st)) throw bad("Trạng thái không hợp lệ.");
      if (o.st === st) return;
      if (!(o.st === "pending" || (o.st === "ok" && st === "cancel"))) throw bad("Đề nghị này đã được xử lý.");
      o.st = st; await q("update messages set offer=$2,upd=$3 where id=$1", [m.id, JSON.stringify(o), Date.now()]);
      const cv=(await q("select c.owner_id,c.worker_id from convs c where c.id=$1",[m.conv_id]))[0];
      if(cv?.owner_id) await notifyUser(cv.owner_id,"offer_response",st==='ok'?"Thợ đã nhận lời mời":st==='no'?"Thợ từ chối lời mời":"Lời mời đã được hủy",`Đề nghị công việc #${m.id} vừa được cập nhật.`,`/owner.html#w-${num(cv.worker_id)}`,{messageId:num(m.id),workerId:num(cv.worker_id),status:st});
    },
    async review_add(c) {
      const u = needCustomer(c), a = c.a, w = num(a.worker), W = (await q("select id from workers where id=$1 and kind='tho'", [w]))[0];
      if (!W) throw bad("Không tìm thấy thợ.");
      const stars = parseInt(a.stars); if (!(stars >= 1 && stars <= 5)) throw bad("Số sao không hợp lệ.");
      if (!isImg(a.img)) throw bad("Ảnh chưa được tải lên.");
      const verified = (await q("select 1 from jobs where owner_id=$1 and chosen=$2 and done_at>0 limit 1", [u.id, w])).length > 0;
      const r = await q("insert into reviews (worker_id,author_id,author_name,stars,body,img,at,verified) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id", [w, u.id, u.name, stars, s(a.body, 2000), s(a.img, 300), Date.now(), verified]);
      return { id: num(r[0].id) };
    },
    async profile_save(c) {
      const u = need(c, "biz"), logo = s(c.a.logo, 300);
      if (logo) {
        if (!/^\/api\/img\?id=[a-f0-9]{24}$/.test(logo)) throw bad("Ảnh chưa được tải lên.");
        if (!(await q("select id from images where id=$1 and owner_id=$2", [logo.slice(IMG.length), u.id])).length) throw forbid();
      }
      const old = (await q("select logo from users where id=$1", [u.id]))[0];
      await q("update users set logo=$2 where id=$1", [u.id, logo]);
      if (old && old.logo && old.logo !== logo) { const k = String(old.logo).slice(IMG.length); if (/^[a-f0-9]{24}$/.test(k)) await q("delete from images where id=$1 and owner_id=$2", [k, u.id]); }   // dọn logo cũ
      return { logo };
    },
    async password_change(c) {
      const u = need(c), old = String(c.a.old || "").slice(0, 200), pw = String(c.a.pw || "");
      if (pw.length < 6 || pw.length > 200) throw bad("Mật khẩu mới cần từ 6 ký tự.");
      const r = (await q("select pw,fail_n,lock_until from users where id=$1", [u.id]))[0];
      if (num(r.lock_until) > Date.now()) throw new HttpErr(429, "Bạn nhập sai quá nhiều lần. Hãy thử lại sau 10 phút.");
      if (!(await verifyPw(old, r.pw))) {
        const n = num(r.fail_n) + 1;
        await q("update users set fail_n=$2,lock_until=$3 where id=$1", [u.id, n >= 5 ? 0 : n, n >= 5 ? Date.now() + 600000 : 0]);
        throw bad("Mật khẩu hiện tại không đúng.");
      }
      await q("update users set pw=$2,fail_n=0,lock_until=0 where id=$1", [u.id, await hashPw(pw)]);
      const tk = parseCookies(c.req.headers.cookie).tv_session;
      await q("delete from sessions where user_id=$1 and id<>$2", [u.id, sha(tk)]);   // các thiết bị khác phải đăng nhập lại
    },
    async upload(c) {
      const u = need(c), m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(c.a.data || ""));
      if (!m || m[2].length > 1400000) throw bad("Ảnh không hợp lệ hoặc quá lớn.");
      const bytes = Buffer.from(m[2], "base64");
      const valid = m[1] === "image/png"
        ? bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
        : m[1] === "image/jpeg"
          ? bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
          : bytes.length > 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
      if (!valid) throw bad("Nội dung ảnh không khớp định dạng tệp.");
      if (num((await q("select count(*) as n from images where owner_id=$1", [u.id]))[0].n) >= 400) throw bad("Bạn đã tải lên quá nhiều ảnh.");
      await throttle("select count(*) as n from images where owner_id=$1 and created_at>$2", [u.id, Date.now() - 3600000], 80, "Bạn tải ảnh quá nhanh. Hãy thử lại sau ít phút.");
      const id = crypto.randomBytes(12).toString("hex");
      await q("insert into images (id,owner_id,mime,data,created_at) values ($1,$2,$3,$4,$5)", [id, u.id, m[1], m[2], Date.now()]);
      return { url: IMG + id };
    },
    async push_key(c) { return { publicKey: vapidPublicKey() }; },
    async push_subscribe(c) {
      const u = need(c), sub = c.a.subscription;
      if (!sub || typeof sub !== "object" || !/^https:\/\//.test(String(sub.endpoint || "")) || !sub.keys?.p256dh || !sub.keys?.auth) throw bad("Thông tin thiết bị không hợp lệ.");
      let host = ""; try { host = new URL(String(sub.endpoint)).hostname; } catch { /* sai định dạng */ }
      // Chỉ nhận địa chỉ của các dịch vụ thông báo thật; nếu không, người dùng có thể bắt máy chủ gửi yêu cầu tới website bất kỳ.
      if (!/^(fcm|android)\.googleapis\.com$|(^|\.)push\.services\.mozilla\.com$|(^|\.)notify\.windows\.com$|(^|\.)push\.apple\.com$/.test(host)) throw bad("Thiết bị nhận thông báo không được hỗ trợ.");
      const count=(await q("select count(*) as n from push_subscriptions where user_id=$1",[u.id]))[0];
      if(Number(count.n)>=12) throw bad("Tài khoản đã đăng ký tối đa 12 thiết bị nhận thông báo.");
      const now = Date.now();
      await q(`insert into push_subscriptions (user_id,endpoint,subscription,created_at,last_seen) values ($1,$2,$3,$4,$4)
        on conflict(endpoint) do update set user_id=excluded.user_id,subscription=excluded.subscription,last_seen=excluded.last_seen`, [u.id, s(sub.endpoint,2000), JSON.stringify(sub), now]);
      return { ok:true };
    },
    async push_unsubscribe(c) {
      const u = need(c), endpoint = s(c.a.endpoint,2000);
      if (endpoint) await q("delete from push_subscriptions where user_id=$1 and endpoint=$2", [u.id,endpoint]);
      return { ok:true };
    },
    async notifications_poll(c) {
      const u=need(c), after=c.a.after==null?null:Number(c.a.after);
      const latest=Number((await q("select coalesce(max(id),0) as id from notifications where user_id=$1",[u.id]))[0].id)||0;
      if(after===null)return {lastId:latest,items:[]};
      if(!Number.isSafeInteger(after)||after<0)throw bad("Mốc thông báo không hợp lệ.");
      const rows=await q("select id,type,title,body,url,data,created_at from notifications where user_id=$1 and id>$2 and read_at=0 order by id desc limit 10",[u.id,after]);
      return {lastId:latest,items:rows.map(x=>({...x,id:Number(x.id),created_at:Number(x.created_at),
        data:typeof x.data==="string"?J(x.data)||{}:x.data||{}}))};
    },
    async notifications_list(c) {
      const u = need(c);
      const rows = await q("select id,type,title,body,url,data,created_at,read_at from notifications where user_id=$1 order by created_at desc limit 60", [u.id]);
      const unread = (await q("select count(*) as n from notifications where user_id=$1 and read_at=0", [u.id]))[0];
      const actorIds=[...new Set(rows.map(x=>{const d=typeof x.data==="string"?J(x.data):x.data;return d?.actorId||d?.callerId}).filter(Boolean))];
      const actors=actorIds.length?await q("select id,name,logo from users where id=any($1::text[]) and account_status='active'",[actorIds]):[];
      const actorMap=new Map(actors.map(a=>[a.id,{name:a.name,photo:a.logo||""}]));
      const items=await Promise.all(rows.map(async x=>{
        const data=(typeof x.data==="string"?J(x.data):x.data)||{},workerTypes=["new_bid","worker_selected","completion_request","offer_response"];
        let workerId=u.role==="biz"&&workerTypes.includes(x.type)?num(data.workerId):null;
        if(u.role==="biz"&&!workerId&&workerTypes.includes(x.type)){
          if(data.messageId) workerId=num((await q("select c.worker_id from messages m join convs c on c.id=m.conv_id where m.id=$1",[num(data.messageId)]))[0]?.worker_id);
          if(!workerId&&data.jobId){
            const isBid=x.type==="new_bid",col=isBid?"worker_id":"chosen",table=isBid?"bids":"jobs",key=isBid?"job_id":"id",timeClause=isBid?" and created_at<=$2":"";
            workerId=num((await q(`select ${col} as worker_id from ${table} where ${key}=$1${timeClause} order by ${isBid?"created_at":"id"} desc limit 1`,timeClause?[num(data.jobId),num(x.created_at)]:[num(data.jobId)]))[0]?.worker_id);
          }
        }
        const url=workerId?`/owner.html#w-${workerId}`:x.url;
        return {...x,id:num(x.id),created_at:num(x.created_at),read_at:num(x.read_at),url,actor:actorMap.get(data.actorId||data.callerId)||null};
      }));
      return { items, unread:num(unread.n)||0 };
    },
    async notification_read(c) {
      const u=need(c), id=num(c.a.id);
      await q("update notifications set read_at=$3 where id=$1 and user_id=$2 and read_at=0",[id,u.id,Date.now()]);
    },
    async notification_read_all(c) {
      const u=need(c); await q("update notifications set read_at=$2 where user_id=$1 and read_at=0",[u.id,Date.now()]);
    },
    async notification_delete(c) {
      const u=need(c), id=num(c.a.id);
      if (!Number.isSafeInteger(id) || id<=0) throw bad("Mã thông báo không hợp lệ.");
      await q("delete from notifications where id=$1 and user_id=$2",[id,u.id]);
      return { ok:true };
    },
    async report_create(c) {
      const u=need(c), a=c.a;
      if (!['user','worker','job','message'].includes(a.targetType)) throw bad("Đối tượng báo cáo không hợp lệ.");
      const reason=s(a.reason,100).trim(); if(!reason) throw bad("Vui lòng chọn lý do báo cáo.");
      const targetId=s(a.targetId,80).trim(); if(!targetId) throw bad("Vui lòng nhập mã đối tượng.");
      if(a.targetType!=='user' && !/^\d{1,18}$/.test(targetId)) throw bad("Mã đối tượng phải là số.");
      const exists=a.targetType==='user' ? await q("select id from users where id=$1",[targetId])
        : a.targetType==='worker' ? await q("select id from workers where id=$1",[num(targetId)])
        : a.targetType==='job' ? await q("select id from jobs where id=$1",[num(targetId)])
        : await q("select id from messages where id=$1",[num(targetId)]);
      if(!exists.length) throw bad("Không tìm thấy đối tượng cần báo cáo.");
      const recent=(await q("select count(*) as n from reports where reporter_id=$1 and created_at>$2",[u.id,Date.now()-86400000]))[0];
      if(Number(recent.n)>=10) throw bad("Bạn đã gửi quá nhiều báo cáo trong 24 giờ. Vui lòng thử lại sau.");
      const r=await q("insert into reports(reporter_id,target_type,target_id,reason,details,created_at) values($1,$2,$3,$4,$5,$6) returning id",[u.id,a.targetType,targetId,reason,s(a.details,1500),Date.now()]);
      const admins=await q("select id from users where lower(email)=any($1::text[])",[String(process.env.ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)]);
      for(const a of admins) await notifyUser(a.id,"report","Có báo cáo mới",`Báo cáo #${r[0].id}: ${reason}`,"/admin.html",{reportId:num(r[0].id)});
      return {id:num(r[0].id)};
    },
    async contract_create(c) {
      const u=need(c,"biz"), job=num(c.a.job), worker=num(c.a.worker), amount=Math.max(0,Number(c.a.amount)||0), terms=s(c.a.terms,3000);
      if(!Number.isSafeInteger(job)||!Number.isSafeInteger(worker)||amount<=0||amount>1e11) throw bad("Dự án, thợ và giá trị hợp đồng không hợp lệ.");
      const j=(await q("select id,chosen,title from jobs where id=$1 and owner_id=$2 and moderation_status='approved'",[job,u.id]))[0];
      if(!j||num(j.chosen)!==worker) throw forbid("Chỉ có thể lập hợp đồng với thợ đã được chọn cho dự án.");
      const wid=(await q("select user_id from workers where id=$1 and kind='tho'",[worker]))[0]; if(!wid?.user_id) throw bad("Không tìm thấy tài khoản thợ.");
      const id=crypto.randomUUID(), now=Date.now(), rate=Math.min(.2,Math.max(0,Number(process.env.PLATFORM_FEE_RATE)||.05)), fee=Math.round(amount*rate);
      await q("insert into contracts(id,job_id,owner_id,worker_id,amount,terms,fee_rate,platform_fee,status,created_at,updated_at) values($1,$2,$3,$4,$5,$6,$7,$8,'proposed',$9,$9)",[id,job,u.id,worker,String(amount),terms,String(rate),fee,now]);
      await notifyUser(wid.user_id,"contract","Có hợp đồng mới",`Doanh nghiệp gửi hợp đồng cho dự án ${j.title}.`,"/worker.html",{contractId:id});
      return {id,fee,rate};
    },
    async contracts_list(c) {
      const u=need(c);
      const rows=await q(`select c.*,coalesce(j.title,'Công việc đã lưu') as title,coalesce(w.name,'Tài khoản đã xóa') as worker_name,
        coalesce(ow.name,'Tài khoản đã xóa') as owner_name from contracts c left join jobs j on j.id=c.job_id
        left join workers w on w.id=c.worker_id left join users ow on ow.id=c.owner_id
        where c.owner_id=$1 or w.user_id=$1 order by c.created_at desc limit 100`,[u.id]);
      return {items:rows.map(x=>({...x,amount:Number(x.amount),platform_fee:Number(x.platform_fee),fee_rate:Number(x.fee_rate),created_at:num(x.created_at),updated_at:num(x.updated_at)}))};
    },
    async contract_status(c) {
      const u=need(c), id=s(c.a.id,50), next=s(c.a.status,40);
      const row=(await q("select c.*,w.user_id as worker_user from contracts c join workers w on w.id=c.worker_id where c.id=$1",[id]))[0];
      if(!row) throw new HttpErr(404,"Không tìm thấy hợp đồng.");
      const isOwner=row.owner_id===u.id, isWorker=row.worker_user===u.id;
      if(!isOwner&&!isWorker) throw forbid();
      const allowed={proposed:isWorker?['accepted','cancelled']:['cancelled'],accepted:isOwner?['in_progress','cancelled']:[],in_progress:isWorker?['completion_requested']:['cancelled'],completion_requested:isOwner?['completed','disputed','cancelled']:[],disputed:isOwner?['completed','cancelled']:[]};
      if(!allowed[row.status]?.includes(next)) throw bad("Không thể chuyển hợp đồng sang trạng thái này.");
      const changed=await q("update contracts set status=$2,updated_at=$3 where id=$1 and status=$4 returning id",[id,next,Date.now(),row.status]);
      if(!changed.length)throw new HttpErr(409,"Hợp đồng vừa được cập nhật. Hãy tải lại Tin nhắn.");
      if(next==='completed') await q("update jobs set done_at=$2,done_req_at=0 where id=$1 and owner_id=$3 and done_at=0",[row.job_id,Date.now(),row.owner_id]);
      if(next==='cancelled') await q("update jobs set chosen=null,done_req_at=0 where id=$1 and owner_id=$2 and chosen=$3 and done_at=0",[row.job_id,row.owner_id,row.worker_id]);
      const other=isOwner?row.worker_user:row.owner_id;
      const labels={accepted:'Thợ đã chấp nhận hợp đồng',in_progress:'Công việc đã bắt đầu',completion_requested:'Thợ yêu cầu xác nhận hoàn thành',completed:'Hợp đồng đã hoàn thành',cancelled:'Hợp đồng đã hủy',disputed:'Hợp đồng có tranh chấp'};
      await workMessage(row.owner_id,row.worker_id,isOwner?"o":"w",labels[next]);
      await notifyUser(other,"contract",labels[next],`Hợp đồng ${id.slice(0,8)} đã cập nhật trạng thái.`,isOwner?"/worker.html":"/owner.html",{contractId:id,status:next});
      return {ok:true,status:next};
    },
    async transactions_list(c) {
      const u=need(c);
      const rows=await q(`select t.* from transactions t join contracts c on c.id=t.contract_id left join workers w on w.id=c.worker_id where c.owner_id=$1 or w.user_id=$1 order by t.created_at desc limit 100`,[u.id]);
      return {items:rows.map(x=>({...x,amount:Number(x.amount),created_at:num(x.created_at),updated_at:num(x.updated_at)}))};
    },
    async transaction_create(c) {
      const u=need(c,"biz"), id=s(c.a.contractId,50), kind=s(c.a.kind,30), amount=Math.max(0,Number(c.a.amount)||0);
      if(!['deposit','balance','platform_fee'].includes(kind)||amount<=0||amount>1e11) throw bad("Loại hoặc số tiền giao dịch không hợp lệ.");
      const ct=(await q("select * from contracts where id=$1 and owner_id=$2",[id,u.id]))[0]; if(!ct) throw forbid();
      const tid=crypto.randomUUID(), now=Date.now();
      await q("insert into transactions(id,contract_id,payer_id,payee_id,kind,provider,amount,status,note,created_at,updated_at) values($1,$2,$3,$4,$5,'manual',$6,'pending',$7,$8,$8)",[tid,id,u.id,null,kind,String(amount),s(c.a.note,500),now]);
      return {id:tid,status:"pending",note:"Đã tạo khoản cần thanh toán. Chưa phát sinh thanh toán thật; cần kết nối cổng thanh toán và xác minh webhook."};
    },
    async admin_data(c) {
      const u=need(c); if(!isAdmin(u)) throw forbid();
      const [users,businesses,workers,jobs,reports,contracts,transactions,required]=await Promise.all([
        q("select id,email,name,role,account_status,account_status_note,created_at from users order by created_at desc limit 100"),
        q("select id,email,name,subscription_tier,subscription_until from users where role='biz' order by created_at desc limit 500"),
        q("select w.id,w.name,w.cat,w.city,w.pub,w.kind,w.moderation_status,w.moderation_note,u.email from workers w left join users u on u.id=w.user_id order by w.created_at desc limit 100"),
        q("select j.id,j.title,j.city,j.moderation_status,j.moderation_note,j.created_at,u.email as owner_email from jobs j left join users u on u.id=j.owner_id order by j.created_at desc limit 100"),
        q("select r.*,u.email as reporter_email from reports r join users u on u.id=r.reporter_id order by r.created_at desc limit 100"),
        q("select c.*,j.title,w.name as worker_name from contracts c join jobs j on j.id=c.job_id join workers w on w.id=c.worker_id order by c.created_at desc limit 100"),
        q("select t.* from transactions t order by t.created_at desc limit 100"),
        billingRequired()
      ]);
      return {users,businesses,workers,jobs,reports,contracts,transactions,billingRequired:required};
    },
    async admin_billing_set(c) {
      const u=need(c); if(!isAdmin(u)) throw forbid();
      const enabled=c.a.enabled===true;
      if(enabled){const active=await q("select count(*) as n from users where role='biz' and subscription_tier in ('vip','vip_plus') and subscription_until>$1",[Date.now()]);if(num(active[0]?.n)===0&&c.a.confirmEmpty!==true)throw bad("Chưa có doanh nghiệp nào được cấp gói còn hạn. Xác nhận bật dù hiện tại mọi doanh nghiệp sẽ bị yêu cầu liên hệ admin để đăng ký gói.")}
      await q("insert into platform_settings (key,value) values ('billing_required',$1) on conflict (key) do update set value=excluded.value",[String(enabled)]);
      return {billingRequired:enabled};
    },
    async admin_plan_set(c) {
      const u=need(c); if(!isAdmin(u)) throw forbid();
      const id=s(c.a.id,80),tier=s(c.a.tier,20),days=num(c.a.days);
      if(!['free','vip','vip_plus'].includes(tier)) throw bad("Gói tài khoản không hợp lệ.");
      if(tier==='free') await q("update users set subscription_tier='free',subscription_until=0 where id=$1 and role='biz'",[id]);
      else {if(!Number.isSafeInteger(days)||days<1||days>366)throw bad("Thời hạn gói phải từ 1 đến 366 ngày.");const row=(await q("select subscription_until from users where id=$1 and role='biz'",[id]))[0];if(!row)throw bad("Chỉ doanh nghiệp mới được cấp gói đăng dự án.");const until=Math.max(Date.now(),num(row.subscription_until)||0)+days*DAY;await q("update users set subscription_tier=$2,subscription_until=$3 where id=$1 and role='biz'",[id,tier,until])}
      return {ok:true};
    },
    async admin_user_set(c) {
      const u=need(c); if(!isAdmin(u)) throw forbid();
      const id=s(c.a.id,80), status=s(c.a.status,20), note=s(c.a.note,500);
      if(!['active','locked'].includes(status)) throw bad("Trạng thái tài khoản không hợp lệ.");
      if(id===u.id&&status==='locked') throw bad("Không thể tự khóa tài khoản quản trị đang sử dụng.");
      await q("update users set account_status=$2,account_status_note=$3 where id=$1",[id,status,note]);
      if(status==='locked') await q("delete from sessions where user_id=$1",[id]);
      return {ok:true};
    },
    async admin_moderate(c) {
      const u=need(c); if(!isAdmin(u)) throw forbid();
      const type=s(c.a.type,20), id=num(c.a.id), status=s(c.a.status,20), note=s(c.a.note,500);
      if(!['approved','rejected','pending'].includes(status)) throw bad("Trạng thái kiểm duyệt không hợp lệ.");
      if(type==='worker') await q("update workers set moderation_status=$2,moderation_note=$3,pub=case when $2='approved' then pub else false end where id=$1",[id,status,note]);
      else if(type==='job') await q("update jobs set moderation_status=$2,moderation_note=$3 where id=$1",[id,status,note]);
      else throw bad("Loại nội dung không hợp lệ.");
      return {ok:true};
    },
    async admin_report_set(c) {
      const u=need(c); if(!isAdmin(u)) throw forbid();
      const id=num(c.a.id), status=s(c.a.status,20), note=s(c.a.note,1000);
      if(!['reviewing','resolved','rejected'].includes(status)) throw bad("Trạng thái báo cáo không hợp lệ.");
      await q("update reports set status=$2,admin_note=$3,resolved_at=$4 where id=$1",[id,status,note,['resolved','rejected'].includes(status)?Date.now():0]);
      return {ok:true};
    },
    async admin_transaction_set(c) {
      const u=need(c); if(!isAdmin(u)) throw forbid();
      const id=s(c.a.id,50), status=s(c.a.status,20), ref=s(c.a.providerRef,150), note=s(c.a.note,500);
      if(!['paid','failed','refunded'].includes(status)) throw bad("Trạng thái giao dịch không hợp lệ.");
      // Chỉ dùng cho đối soát thủ công. Khi tích hợp MoMo/VNPay, thay bằng webhook đã xác minh chữ ký.
      await q("update transactions set status=$2,provider_ref=$3,note=$4,updated_at=$5 where id=$1",[id,status,ref,note,Date.now()]);
      return {ok:true};
    },

    // Thống kê cho quản trị (chỉ email trong ADMIN_EMAILS). Chỉ trả số tổng hợp, loại bỏ dữ liệu mẫu (không có chủ sở hữu).
    async admin_stats(c) {
      const u = need(c); if (!isAdmin(u)) throw forbid();
      const now = Date.now(), d7 = now - 7 * DAY, d30 = now - 30 * DAY, one = async (t, p = []) => (await q(t, p))[0] || {}, N = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, num(v) || 0]));
      const [us, wk, jb, bd, cv, ms, of, rv, daily, prov] = await Promise.all([
        one("select count(*) as total, count(*) filter (where role='tho') as tho, count(*) filter (where role='biz') as biz, count(*) filter (where role='sup') as sup, count(*) filter (where created_at>$1) as d7, count(*) filter (where created_at>$2) as d30 from users", [d7, d30]),
        one("select count(*) filter (where kind='tho') as tho, count(*) filter (where kind='tho' and pub) as tho_pub, count(*) filter (where kind='shop') as shop from workers where user_id is not null"),
        one("select count(*) as total, count(*) filter (where created_at>$1) as d30, count(*) filter (where exists(select 1 from bids b where b.job_id=jobs.id)) as with_bid, count(*) filter (where chosen is not null) as chosen, count(*) filter (where done_req_at>0) as done_req, count(*) filter (where done_at>0) as done from jobs where owner_id is not null", [d30]),
        one("select count(*) as total from bids b join jobs j on j.id=b.job_id where j.owner_id is not null"),
        one("select count(*) as total, count(*) filter (where exists(select 1 from messages m where m.conv_id=convs.id and m.side='o') and exists(select 1 from messages m where m.conv_id=convs.id and m.side='w')) as replied from convs"),
        one("select count(*) as total, count(*) filter (where ts>$1) as d7 from messages", [d7]),
        one("select count(*) as total, count(*) filter (where offer::jsonb->>'st'='ok') as accepted from messages where offer is not null"),
        one("select count(*) as total, count(*) filter (where verified) as verified from reviews where author_id is not null"),
        q("select to_char(to_timestamp(created_at/1000.0) at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD') as d, count(*) as n from users where created_at>$1 group by 1 order by 1", [d30]),
        q("select city, count(*) as n from jobs where owner_id is not null and city<>'' group by city order by n desc limit 8")]);
      return { at: now, users: N(us), workers: N(wk), jobs: N(jb), bids: N(bd), convs: N(cv), messages: N(ms), offers: N(of), reviews: N(rv), signups: daily.map(r => ({ d: r.d, n: num(r.n) })), provinces: prov.map(r => ({ city: r.city, n: num(r.n) })) };
    },
    async delete_account(c) {
      const u = need(c);
      if(!await deleteAccountSafely(q,u.id)) throw new HttpErr(409,deletionMessage);
      c.out.headers["Set-Cookie"] = cookie("", 0, c.req);
    },
    async account_work_pending(c) {
      const u=need(c);return {items:await pendingAccountWork(q,u.id)};
    },
    async account_work_open(c) {
      const u=need(c), item=(await pendingAccountWork(q,u.id)).find(x=>x.type===c.a.type&&String(x.id)===String(c.a.id));
      if(!item)throw bad("Công việc đã được xử lý.");
      if(item.conv)return {conv:item.conv};
      const row=item.type==="job"
        ?(await q("select owner_id,chosen as worker_id from jobs where id=$1",[item.id]))[0]
        :(await q("select owner_id,worker_id from contracts where id=$1",[item.id]))[0];
      if(!row)throw bad("Không tìm thấy công việc.");
      const names=(await q("select u.name as owner_name,w.name as worker_name from users u cross join workers w where u.id=$1 and w.id=$2",[row.owner_id,row.worker_id]))[0];
      if(!names)throw bad("Không tìm thấy người tham gia.");
      const id="c"+Date.now()+crypto.randomBytes(5).toString("hex");
      await q("insert into convs(id,owner_id,worker_id,owner_name,worker_name,created_at) values($1,$2,$3,$4,$5,$6) on conflict(owner_id,worker_id) do nothing",
        [id,row.owner_id,row.worker_id,names.owner_name,names.worker_name,Date.now()]);
      return {conv:(await q("select id from convs where owner_id=$1 and worker_id=$2",[row.owner_id,row.worker_id]))[0].id};
    },
    async job_cancel(c) {
      const u=need(c,"biz"), id=num(c.a.job);
      if(!Number.isSafeInteger(id)||id<=0)throw bad("Mã dự án không hợp lệ.");
      const r=await q(`with old as (select id,chosen from jobs where id=$1 and owner_id=$2 and chosen is not null and done_at=0 for update),
        changed as (update jobs j set chosen=null,done_req_at=0 from old where j.id=old.id returning old.chosen)
        select chosen from changed`,[id,u.id]);
      if(!r.length)throw bad("Không tìm thấy công việc đang thực hiện.");
      const w=(await q("select user_id from workers where id=$1",[r[0].chosen]))[0];
      await workMessage(u.id,r[0].chosen,"o","Người thuê đã hủy công việc.");
      if(w?.user_id)await notifyUser(w.user_id,"job_cancelled","Công việc đã hủy","Người thuê đã hủy công việc.","/worker.html",{jobId:id});
      return {ok:true};
    }
  };

  return {
    async rpc(req) {
      const out = { headers: {} }, base = {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin"
      };
      try {
        if (req.method !== "POST") throw new HttpErr(405, "Phương thức không hợp lệ.");
        const origin = req.headers.origin;
        if (origin) {
          let originHost = "";
          try { originHost = new URL(origin).host.toLowerCase(); } catch { throw forbid("Nguồn gửi yêu cầu không hợp lệ."); }
          if (req.headers.host && originHost !== String(req.headers.host).toLowerCase()) throw forbid("Nguồn gửi yêu cầu không hợp lệ.");
        }
        if (String(req.headers["sec-fetch-site"] || "").toLowerCase() === "cross-site") throw forbid("Yêu cầu từ website khác bị từ chối.");
        const rawSize = (() => { try { return Buffer.byteLength(JSON.stringify(req.body || {}), "utf8"); } catch { return Infinity; } })();
        if (rawSize > 1_500_000) throw new HttpErr(413, "Dữ liệu gửi lên quá lớn.");
        const { op, args } = req.body || {}, fn = Object.prototype.hasOwnProperty.call(OPS, op) ? OPS[op] : null;
        if (!fn) throw bad("Thao tác không hợp lệ.");
        const body = await fn({ q, user: await authUser(req), a: args || {}, req, out });
        return { status: 200, headers: { ...base, ...out.headers }, body: body === undefined ? { ok: true } : body };
      } catch (e) {
        const st = e instanceof HttpErr ? e.status : e && e.code === "23505" ? 409 : 500;
        if (st === 500) console.error(e);
        return { status: st, headers: { ...base, ...out.headers }, body: { error: st === 500 ? "Lỗi máy chủ, hãy thử lại sau." : st === 409 && !(e instanceof HttpErr) ? "Dữ liệu bị trùng." : e.message } };
      }
    },
    async img(id) {
      if (!/^[a-f0-9]{24}$/.test(String(id || ""))) return { status: 404, headers: {} };
      const r = (await q("select owner_id,mime,data from images where id=$1", [id]))[0];
      if (!r) return { status: 404, headers: {} };
      return { status: 200, headers: { "Content-Type": r.mime, "Cache-Control": id === facebookAvatarId(r.owner_id) ? "private, no-cache, max-age=0, must-revalidate" : "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" }, raw: Buffer.from(r.data, "base64") };
    }
  };
}
