import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../lib/core.js";
const db=new PGlite();
await db.exec(fs.readFileSync("db/schema.sql","utf8"));
const app=createApp({async query(sql,params=[]){return (await db.query(sql,params,{parsers:{20:v=>v}})).rows;}});
async function rpc(jar,op,args={},status=200){
  const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com","x-forwarded-proto":"https",cookie:jar.cookie||""},body:{op,args}});
  if(r.headers["Set-Cookie"])jar.cookie=r.headers["Set-Cookie"].split(";")[0];
  assert.equal(r.status,status,op+": "+JSON.stringify(r.body));return r.body;
}
const owner={},tech={},shop1={},shop2={},legacy={};
for(const [jar,role,email] of [[owner,"biz","o"],[tech,"tho","t"],[shop1,"sup","s1"],[shop2,"sup","s2"],[legacy,"sup","s3"]])
  await rpc(jar,"signup",{email:email+"@example.com",name:email,role,pw:"123456"});
async function shop(jar,id,city,lat,lng){
  return rpc(jar,"worker_save",{w:{id,name:"Shop "+id,cat:"Sắt thép",city,addr:"Address "+id,cv:{shopLat:lat,shopLng:lng}},c:{phone:"0912345678"}});
}
await shop(shop1,101,"Hà Nội",21.03,105.84);
await shop(shop2,102,"Đà Nẵng",16.05,108.20);
await shop(legacy,103,"Hà Nội",null,null);
await rpc({}, "market_rank",{},401);
await rpc(owner,"market_location_save",{lat:200,lng:1},400);
await rpc(owner,"market_location_save",{lat:21.03,lng:105.84,city:"Hà Nội"});
let rank=await rpc(owner,"market_rank");
assert.deepEqual(rank.items.map(x=>x.id),[101,102,103]);
assert.equal(rank.items[0].distanceKm,0);
assert.equal(rank.items[2].sameCity,true);
assert.ok(!JSON.stringify(rank).includes("105.84"));
assert.equal((await rpc(tech,"market_rank")).hasLocation,false);
await rpc(tech,"worker_save",{w:{id:201,name:"Thợ",cat:"Điện dân dụng",city:"Đà Nẵng",cv:{
  serviceModes:["service_247"],serviceSkills:["Điện dân dụng"],serviceTasks:["Sửa điện"],serviceLat:16.05,serviceLng:108.20
}},c:{phone:"0912345678"}});
rank=await rpc(tech,"market_rank");assert.equal(rank.items[0].id,102);
await rpc(owner,"market_location_save",{city:"Hà Nội"});
await rpc(owner,"market_location_save",{lat:21.03,lng:105.84,city:"Hà Nội",enrich:true});
rank=await rpc(owner,"market_rank");assert.equal(rank.hasCoordinates,false);assert.equal(rank.items[0].sameCity,true);
await rpc(shop1,"worker_save",{w:{id:101,name:"Shop 101",cat:"Sắt thép",city:"Hà Nội",addr:"New address",cv:{shopLat:21.03,shopLng:105.84}},c:{phone:"0912345678"}});
const stored=(await db.query("select cv from workers where id=101")).rows[0];
assert.equal(JSON.parse(stored.cv).shopLat,null);
await rpc(owner,"market_location_save",{clear:true});
assert.equal((await rpc(owner,"market_rank")).hasLocation,false);
// Distance takes priority over creation date.
const shop4={};await rpc(shop4,"signup",{email:"s4@example.com",name:"s4",role:"sup",pw:"123456"});
await shop(shop4,104,"Hà Nội",21.10,105.84);
await db.query("update workers set created_at=$1 where id=101",[Date.now()-90*86400000]);
await rpc(shop1,"worker_save",{w:{id:101,name:"Shop 101",cat:"Sắt thép",city:"Hà Nội",addr:"New address",cv:{shopLat:21.03,shopLng:105.84}},c:{phone:"0912345678"}});
await rpc(owner,"market_location_save",{lat:21.03,lng:105.84,city:"Hà Nội"});
rank=await rpc(owner,"market_rank");
assert.ok(rank.items.findIndex(x=>x.id===101)<rank.items.findIndex(x=>x.id===104));
assert.equal(rank.items.find(x=>x.id===104).isNew,true);
assert.equal(rank.items.find(x=>x.id===101).isNew,false);
assert.equal(rank.area,"Hà Nội");
assert.equal(rank.precise,true);
await rpc(owner,"market_location_save",{lat:21.0341,lng:105.8441,city:"Hà Nội"});
rank=await rpc(owner,"market_rank");
assert.ok(rank.items.find(x=>x.id===101).distanceKm>0);
await rpc(owner,"market_location_save",{clear:true});
rank=await rpc(owner,"market_rank");
assert.equal(rank.hasLocation,false);
assert.deepEqual(rank.items.map(x=>x.id),[101,102,103,104]);
await db.close();console.log("OK vị trí Chợ, thứ tự, riêng tư và vị trí hồ sơ thợ");
