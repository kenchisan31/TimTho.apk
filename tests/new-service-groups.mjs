import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../lib/core.js";

const catalog = vm.runInNewContext(fs.readFileSync("public/service-catalog.js", "utf8") + "\nSERVICE_CATALOG");
assert.deepEqual(JSON.parse(JSON.stringify(catalog)), JSON.parse(fs.readFileSync("native-android/app/src/main/assets/services.json", "utf8")));
const groups = catalog.filter(g => ["Nhôm kính & cơ khí", "Quảng cáo & in ấn"].includes(g.name));
assert.equal(groups.length, 2);
const sections = catalog.flatMap(g => g.sections);
for (const group of groups) for (const section of group.sections) {
  assert.ok(section.tasks.length > 0);
  assert.ok(fs.existsSync(`native-android/app/src/main/res/drawable/service_icon_${sections.indexOf(section)}.xml`));
}

const db = new PGlite();
const schema = fs.readFileSync("db/schema.sql", "utf8").split("\n").filter(l => !/^\s*--/.test(l)).join("\n");
await db.exec(schema);
await db.exec(fs.readFileSync("db/migrate_platform.sql", "utf8"));
const app = createApp({ async query(sql, params = []) { return (await db.query(sql, params, { parsers: { 20: v => v } })).rows; } });
async function rpc(jar, op, args = {}) {
  const r = await app.rpc({ method:"POST", headers:{host:"x.com", origin:"https://x.com", "x-forwarded-proto":"https", cookie:jar.cookie || ""}, body:{op,args} });
  if (r.headers["Set-Cookie"]) jar.cookie = r.headers["Set-Cookie"].split(";")[0];
  assert.equal(r.status, 200, `${op}: ${JSON.stringify(r.body)}`);
  return r.body;
}
const worker = {}, customer = {};
await rpc(worker, "signup", {email:"worker@example.com", name:"Thợ", role:"tho", pw:"123456"});
await rpc(customer, "signup", {email:"owner@example.com", name:"Khách", role:"biz", pw:"123456"});
const tasks = groups.flatMap(g => g.sections.flatMap(s => s.tasks.map(t => t[0])));
await rpc(worker, "worker_save", {w:{id:1794000000000300, name:"Thợ", cat:groups[0].name, city:"Hà Nội", photo:"", albums:[], cv:{serviceModes:["service_247"], serviceSkills:groups.map(g=>g.name), serviceTasks:tasks}}, c:{phone:"0900000000"}, s:{}});
const location=await rpc(worker,"worker_location_save",{lat:21.03,lng:105.84});
assert.ok(location.locationAt>0);
const nearby=await rpc(customer,"service_nearby",{group:groups[0].name,task:groups[0].sections[0].tasks[0][0],lat:21.03,lng:105.84});
assert.equal(nearby.items[0].distanceKm,0);
assert.equal(nearby.items[0].serviceLocationAt,location.locationAt);
assert.equal(nearby.items[0].serviceLat,null);
for (const g of groups) {
  for (const section of g.sections) {
    const result = await rpc(customer, "service_nearby", {group:g.name, task:section.tasks[0][0], city:"Hà Nội"});
    assert.equal(result.items.length, 1, section.name);
  }
  await rpc(customer, "job_save", {j:{id:g===groups[0]?1794000000000301:1794000000000302, title:g.name, cat:g.name, city:"Hà Nội", budget:"Thỏa thuận"}});
}
const elsewhere = await rpc(customer, "service_nearby", {group:groups[0].name, task:groups[0].sections[0].tasks[0][0], city:"Hải Phòng"});
assert.equal(elsewhere.items.length, 0);
for (const [i, cat] of ["Phụ kiện nhôm kính, bản lề", "Vật tư quảng cáo"].entries()) {
  const supplier = {};
  await rpc(supplier, "signup", {email:`supplier${i}@example.com`, name:"Nhà phân phối", role:"sup", pw:"123456"});
  await rpc(supplier, "worker_save", {w:{id:1794000000000310+i, name:"Gian hàng", cat, city:"Hà Nội", addr:"Hà Nội", photo:"", albums:[], cv:{}}, c:{phone:"0900000000"}, s:{}});
}
await db.close();
console.log("OK danh mục web/Android, biểu tượng, lưu hồ sơ, tìm thợ Hà Nội, đăng dự án và gian hàng cho hai nhóm mới");
