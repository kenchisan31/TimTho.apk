import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../lib/core.js";
import { parseShopMapPoint, resolveShopMapPoint, lookupShopAddress, uniqueExactShopPoint } from "../lib/shop-location.js";
import { addressQueries, matchesProvince, matchesStreet, matchesLocality } from "../lib/vn-address.js";
const point={lat:20.1234,lng:106.5678};
assert.deepEqual(parseShopMapPoint("20.1234, 106.5678"),point);
assert.deepEqual(parseShopMapPoint("https://www.google.com/maps/place/Shop/data=!3d20.1234!4d106.5678"),point);
assert.deepEqual(parseShopMapPoint("https://www.google.com/maps/search/?api=1&query=20.1234%2C106.5678"),point);
assert.equal(parseShopMapPoint("https://www.google.com/maps/search/?api=1&query=179%20Bui%20Sy%20Tiem"),null);
assert.equal(parseShopMapPoint("https://evil.example/maps/place/!3d20!4d106"),null);
assert.equal(parseShopMapPoint("91,106"),null);
assert.equal(parseShopMapPoint("https://www.google.com/maps/@20.1234,106.5678,15z"),null);
let calls=0;
assert.deepEqual(await resolveShopMapPoint("https://maps.app.goo.gl/abc",async()=>{
  calls++;return {status:302,headers:new Headers({location:"https://www.google.com/maps/place/Shop/data=!3d20.1234!4d106.5678"})};
}),point);
assert.equal(calls,1);
assert.equal(await resolveShopMapPoint("https://maps.app.goo.gl/abc",async()=>({status:302,headers:new Headers({location:"http://127.0.0.1/"})})),null);
assert.deepEqual(await lookupShopAddress("179 Bùi Sỹ Tiêm","Hưng Yên",""),{configured:false,items:[]});
const queries=addressQueries("179 Bùi Sỹ Tiêm, xã Đông Hưng, Hưng Yên","Hưng Yên");
assert.ok(queries.some(q=>q.includes("Thái Bình")));
assert.ok(queries.some(q=>q.includes("thị trấn Đông Hưng")));
assert.equal(matchesProvince({state:"Thái Bình"},"Hưng Yên"),true);
assert.equal(matchesProvince({state:"Hà Nội",formatted:"179 Bùi Sỹ Tiêm, Hà Nội"},"Hưng Yên"),false);
assert.equal(matchesStreet({street:"Bùi Sỹ Tiêm"},"179 đường Bùi Sỹ Tiêm, xã Đông Hưng"),true);
assert.equal(matchesStreet({street:"Bùi Sỹ Tiến"},"179 Bùi Sỹ Tiêm, xã Đông Hưng"),false);
assert.equal(matchesLocality({formatted:"179 Bùi Sỹ Tiêm, thị trấn Đông Hưng, Thái Bình"},"179 Bùi Sỹ Tiêm, xã Đông Hưng, Hưng Yên"),true);
assert.equal(matchesLocality({formatted:"179 Bùi Sỹ Tiêm, xã khác, Hưng Yên"},"179 Bùi Sỹ Tiêm, xã Đông Hưng, Hưng Yên"),false);
assert.equal(uniqueExactShopPoint([{exact:true},{exact:true}]),null);
const attempted=[];
const legacy=await lookupShopAddress("179 Bùi Sỹ Tiêm, xã Đông Hưng, Hưng Yên","Hưng Yên","test",async url=>{
  const query=url.searchParams.get("text");attempted.push(query);
  const features=query.includes("thị trấn") ? [{properties:{lat:20.1234,lon:106.5678,country_code:"vn",
    state:"Thái Bình",street:"Bùi Sỹ Tiêm",housenumber:"179",result_type:"building",
    rank:{confidence:1,match_type:"full_match"},formatted:"179 Bùi Sỹ Tiêm, thị trấn Đông Hưng, Thái Bình"}}] : [];
  return {ok:true,json:async()=>({features})};
});
assert.equal(attempted.length,3);
assert.equal(uniqueExactShopPoint(legacy.items)?.lat,point.lat);
const found=await lookupShopAddress("179 Bùi Sỹ Tiêm","Hưng Yên","test",async()=>({ok:true,json:async()=>({features:[
  {properties:{lat:20.1234,lon:106.5678,country_code:"vn",state:"Thái Bình",street:"Bùi Sỹ Tiêm",housenumber:"179",result_type:"building",rank:{confidence:1,match_type:"full_match"},formatted:"179 Bùi Sỹ Tiêm, Thái Bình"}},
  {properties:{lat:20,lon:106,country_code:"vn",state:"Hưng Yên",result_type:"city",rank:{confidence:1,match_type:"full_match"},formatted:"Hưng Yên"}},
  {properties:{lat:20,lon:106,country_code:"us"}}
]})}));
assert.equal(found.items.length,2);
assert.equal(found.items[0].exact,true);
assert.equal(found.items[1].exact,false);
const db=new PGlite();
await db.exec(fs.readFileSync("db/schema.sql","utf8"));
const app=createApp({async query(sql,p=[]){return (await db.query(sql,p,{parsers:{20:v=>v}})).rows;}});
const jar={cookie:""};
async function rpc(op,args) {
  const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com","x-forwarded-proto":"https",cookie:jar.cookie},body:{op,args}});
  if(r.headers["Set-Cookie"]) jar.cookie=r.headers["Set-Cookie"].split(";")[0];
  assert.equal(r.status,200,JSON.stringify(r.body));return r.body;
}
await rpc("signup",{email:"shop@example.com",name:"Shop",role:"sup",pw:"123456"});
const originalFetch=globalThis.fetch, originalKey=process.env.GEOAPIFY_API_KEY;
try {
  process.env.GEOAPIFY_API_KEY="test";
  globalThis.fetch=async()=>({ok:true,json:async()=>({features:[
    {properties:{lat:20.1234,lon:106.5678,country_code:"vn",state:"Hưng Yên",street:"Bùi Sỹ Tiêm",housenumber:"179",result_type:"building",rank:{confidence:1,match_type:"full_match"},formatted:"179 Bùi Sỹ Tiêm, Hưng Yên"}}
  ]})});
  const saved=await rpc("worker_save",{w:{id:123,name:"Shop",cat:"Sắt thép",city:"Hưng Yên",addr:"179 Bùi Sỹ Tiêm",cv:{}},c:{phone:"0912345678"}});
  assert.equal(saved.shopLocationSource,"geoapify");
  const cv=JSON.parse((await db.query("select cv from workers where id=123")).rows[0].cv);
  assert.equal(cv.shopLat,point.lat);assert.equal(cv.shopLng,point.lng);
  assert.equal((await rpc("shop_address_lookup",{address:"179 Bùi Sỹ Tiêm",city:"Hưng Yên"})).items[0].exact,true);
} finally {
  globalThis.fetch=originalFetch;
  if(originalKey===undefined)delete process.env.GEOAPIFY_API_KEY;else process.env.GEOAPIFY_API_KEY=originalKey;
  await db.close();
}
console.log("OK ghim bản đồ và tra địa chỉ cửa hàng");
