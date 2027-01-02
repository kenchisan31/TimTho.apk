// Run without flags to count candidates. --preview queries Geoapify without writing.
// --apply writes only high-confidence building matches. Both require a configured API key.
import fs from "node:fs";
import { neon } from "@neondatabase/serverless";
import { lookupShopAddress, uniqueExactShopPoint } from "../lib/shop-location.js";
for (const file of [".env.local",".env"]) {
  if (!fs.existsSync(file)) continue;
  for (const line of fs.readFileSync(file,"utf8").split(/\r?\n/)) {
    const m=line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]]=m[2].replace(/^["']|["']$/g,"");
  }
}
if (!process.env.DATABASE_URL) { console.error("Thiếu DATABASE_URL."); process.exit(1); }
const apply=process.argv.includes("--apply"), preview=process.argv.includes("--preview");
if ((apply || preview) && !process.env.GEOAPIFY_API_KEY) { console.error("Thiếu GEOAPIFY_API_KEY."); process.exit(1); }
const sql=neon(process.env.DATABASE_URL.replace(/channel_binding=[^&]*&?/,"").replace(/[?&]$/,""));
const rows=await sql.query("select id,addr,city,cv from workers where kind='shop' and moderation_status='approved' and addr<>'' and city<>'' order by id");
const candidates=rows.filter(r=>{try {const cv=JSON.parse(r.cv);return cv.shopLat==null && cv.shopLng==null;} catch {return false;}});
console.log("Cửa hàng chưa có tọa độ:",candidates.length);
if (!apply && !preview) process.exit(0);
let matched=0,updated=0,failed=0;
for (const r of candidates) {
  try {
    const result=await lookupShopAddress(r.addr,r.city);
    const match=uniqueExactShopPoint(result.items);
    if (match) {
      matched++;
      if (apply) {
        const cv={...JSON.parse(r.cv),shopLat:match.lat,shopLng:match.lng,shopLocationSource:"geoapify"};
        const changed=await sql.query("update workers set cv=$1 where id=$2 and cv=$3 and addr=$4 and city=$5 returning id",
          [JSON.stringify(cv),r.id,r.cv,r.addr,r.city]);
        updated+=changed.length;
      }
    }
  } catch { failed++; }
  await new Promise(resolve=>setTimeout(resolve,1000));
}
console.log({matched,updated,failed,needsConfirmation:candidates.length-matched-failed});
