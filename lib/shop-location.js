import { addressQueries, matchesProvince, matchesStreet, matchesLocality } from "./vn-address.js";
// Resolve explicit map pins locally. Only Google Maps short links may be fetched.
const valid = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) &&
  Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
const pair = (a,b) => {
  if (a == null || b == null || String(a).trim() === "" || String(b).trim() === "") return null;
  const lat=Number(a), lng=Number(b);
  return valid(lat,lng) ? {lat,lng} : null;
};
const googleHost = h => ["google.com","www.google.com","maps.google.com"].includes(h);
const shortLink = u => u.hostname === "maps.app.goo.gl" ||
  (u.hostname === "goo.gl" && u.pathname.startsWith("/maps/"));
function mapUrl(input) {
  try {
    const u=new URL(input);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    if (shortLink(u) || (googleHost(u.hostname) && (u.hostname === "maps.google.com" || /^\/maps(?:\/|$)/.test(u.pathname)))) return u;
  } catch {}
  return null;
}
export function parseShopMapPoint(input) {
  const raw=String(input || "").trim().slice(0,3000);
  const plain=raw.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (plain) return pair(plain[1],plain[2]);
  const u=mapUrl(raw);
  if (!u || shortLink(u)) return null;
  let decoded; try { decoded=decodeURIComponent(u.href); } catch { return null; }
  const pin=decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pin) return pair(pin[1],pin[2]);
  for (const key of ["query","q","ll"]) {
    const m=(u.searchParams.get(key)||"").match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (m) return pair(m[1],m[2]);
  }
  // An @ position can be the map viewport rather than a place pin.
  return null;
}
export async function resolveShopMapPoint(input, fetcher=fetch) {
  const direct=parseShopMapPoint(input); if (direct) return direct;
  let u=mapUrl(String(input || "").trim());
  for (let i=0; u && shortLink(u) && i<4; i++) {
    const response=await fetcher(u.href,{redirect:"manual",signal:AbortSignal.timeout(7000)});
    const location=response.headers.get("location");
    if (!location || response.status<300 || response.status>=400) return null;
    try { u=mapUrl(new URL(location,u).href); } catch { return null; }
  }
  return u && !shortLink(u) ? parseShopMapPoint(u.href) : null;
}
export async function lookupShopAddress(address, city, key=process.env.GEOAPIFY_API_KEY, fetcher=fetch) {
  if (!key) return {configured:false,items:[]};
  const items=[];
  let successes=0;
  for(const query of addressQueries(address,city)) {
    const url=new URL("https://api.geoapify.com/v1/geocode/search");
    url.searchParams.set("text",query);
    url.searchParams.set("filter","countrycode:vn");
    url.searchParams.set("limit","5");
    url.searchParams.set("apiKey",key);
    let data;
    try {
      const response=await fetcher(url,{signal:AbortSignal.timeout(3500)});
      if(!response.ok) continue;
      data=await response.json();successes++;
    } catch { continue; }
    items.push(...(data.features||[]).flatMap(f=>{
      const p=f.properties||{}, point=pair(p.lat,p.lon);
      if (!point || p.country_code!=="vn" || !matchesProvince(p,city)) return [];
      const house=String(address).trim().match(/^\d+[A-Za-z]?(?:\/\d+)?/);
      const confidence=Number(p.rank?.confidence)||0;
      const exact=!!house && String(p.housenumber||"").toLowerCase()===house[0].toLowerCase() &&
        matchesStreet(p,address) && matchesLocality(p,address) &&
        confidence>=0.9 && ["full_match","match_by_building"].includes(p.rank?.match_type) &&
        ["building","amenity"].includes(p.result_type);
      return [{...point,label:String(p.formatted||"").slice(0,300),exact}];
    }));
    const unique=new Map(items.map(p=>[p.lat+","+p.lng,p]));
    if([...unique.values()].some(p=>p.exact)) break;
  }
  if(!successes) throw new Error("Không tra được địa chỉ lúc này.");
  items.sort((a,b)=>Number(b.exact)-Number(a.exact));
  const seen=new Set();
  return {configured:true,items:items.filter(p=>{
    const id=p.lat+","+p.lng;if(seen.has(id))return false;seen.add(id);return true;
  }).slice(0,5)};
}
export function uniqueExactShopPoint(items) {
  const exact=items.filter(p=>p.exact);
  return exact.length===1 ? exact[0] : null;
}
export function createShopLookup(q) {
  return async function lookupForUser(uid,address,city) {
    if (!process.env.GEOAPIFY_API_KEY) return {configured:false,items:[]};
    await q(`create table if not exists shop_lookup_usage (
      user_id text not null references users(id) on delete cascade,
      day bigint not null, count integer not null, primary key(user_id,day)
    )`);
    const day=Math.floor(Date.now()/86400000);
    const row=(await q(`insert into shop_lookup_usage(user_id,day,count) values($1,$2,1)
      on conflict(user_id,day) do update set count=shop_lookup_usage.count+1 returning count`,[uid,day]))[0];
    if (Number(row.count)>20) throw new Error("Đã đạt giới hạn tra địa chỉ hôm nay.");
    return lookupShopAddress(address,city);
  };
}
export function shopLocationOperations({need,bad,forbid,lookupForUser}) {
  const supplier=c=>{const u=need(c);if(u.role!=="sup")throw forbid();return u;};
  return {
    async shop_map_point(c) {
      supplier(c);
      let point; try { point=await resolveShopMapPoint(c.a.link); } catch { throw bad("Không mở được liên kết bản đồ. Hãy thử liên kết dài hoặc nhập tọa độ."); }
      if (!point) throw bad("Liên kết chưa chứa ghim tọa độ. Hãy mở Google Maps, chọn đúng cửa hàng rồi Chia sẻ.");
      return point;
    },
    async shop_address_lookup(c) {
      const u=supplier(c);
      const address=String(c.a.address||"").trim().slice(0,200), city=String(c.a.city||"").trim().slice(0,60);
      if (!address || !city) throw bad("Hãy nhập địa chỉ và tỉnh/thành trước.");
      try { return await lookupForUser(u.id,address,city); }
      catch { throw bad("Không tra được địa chỉ lúc này. Bạn có thể dùng ghim Google Maps."); }
    }
  };
}
