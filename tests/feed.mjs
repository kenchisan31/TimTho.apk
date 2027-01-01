import assert from "node:assert/strict";
import fs from "node:fs";
import {randomUUID} from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../lib/core.js";
const db=new PGlite();
await db.exec(fs.readFileSync("db/schema.sql","utf8"));
const app=createApp({async query(sql,params=[]){return (await db.query(sql,params,{parsers:{20:v=>v}})).rows;}});
async function rpc(jar,op,args={},status=200){
  const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com","x-forwarded-proto":"https",cookie:jar.cookie||""},body:{op,args}});
  if(r.headers["Set-Cookie"])jar.cookie=r.headers["Set-Cookie"].split(";")[0];
  assert.equal(r.status,status,`${op}: ${JSON.stringify(r.body)}`);return r.body;
}
const owner={},tech={},shop={},anon={};
for(const [jar,role] of [[owner,"biz"],[tech,"tho"],[shop,"sup"]])
  await rpc(jar,"signup",{email:role+"@example.com",name:role,role,pw:"123456"});
await rpc(anon,"feed_list",{},401);
const a=await rpc(owner,"feed_publish",{kind:"hire",title:"Lắp cửa",body:"Cần thợ tại Hà Nội",city:"Hà Nội",lat:21.03,lng:105.84});
const b=await rpc(tech,"feed_publish",{kind:"work",title:"Thợ nhôm kính",body:"Nhận việc",city:"Hà Nội",lat:21.04,lng:105.85});
const c=await rpc(shop,"feed_publish",{kind:"share",title:"Vật tư",body:"Chia sẻ",city:"Đà Nẵng"});
for(const [post,stamp] of [[a,1000],[b,2000],[c,3000]])
  await db.query("update feed_posts set created_at=$1 where id=$2",[stamp,post.id]);
const list=await rpc(owner,"feed_list",{city:"Hà Nội"});
assert.equal(list.items[0].id,b.id);assert.equal(list.items.length,2);
const stored=await db.query("select lat_cell,lng_cell from feed_posts where id=$1",[a.id]);
assert.equal(stored.rows[0].lat_cell,null);assert.equal(stored.rows[0].lng_cell,null);
assert.deepEqual((await rpc(owner,"feed_list")).items.map(p=>p.id),[c.id,b.id,a.id]);
assert.deepEqual((await rpc(owner,"feed_list",{city:"Hà Nội"})).items.map(p=>p.id),[b.id,a.id]);
assert.deepEqual((await rpc(owner,"feed_list",{mineOnly:true})).items.map(p=>p.id),[a.id]);
assert.deepEqual((await rpc(tech,"feed_list",{mineOnly:true})).items.map(p=>p.id),[b.id]);
assert.deepEqual((await rpc(shop,"feed_list",{mineOnly:true})).items.map(p=>p.id),[c.id]);
assert.ok(!JSON.stringify(list).includes("lat_cell"));
await rpc(tech,"feed_like",{id:a.id,liked:true});
await rpc(tech,"feed_comment",{id:a.id,body:"Tôi nhận được"});
assert.equal((await rpc(owner,"feed_comments",{id:a.id})).items[0].body,"Tôi nhận được");
await rpc(tech,"feed_delete",{id:a.id},403);
await rpc(tech,"feed_report",{id:a.id,reason:"Kiểm tra"});
await rpc(tech,"feed_moderation",{},403);
process.env.ADMIN_EMAILS="biz@example.com";
assert.equal((await rpc(owner,"feed_moderation")).items[0].id,a.id);
await rpc(owner,"feed_moderation",{id:a.id,hidden:true});
assert.ok(!(await rpc(tech,"feed_list")).items.some(p=>p.id===a.id));
await rpc(owner,"feed_moderation",{id:a.id,hidden:false});
const image=await rpc(owner,"upload",{data:"data:image/jpeg;base64,/9j/2Q=="});
await rpc(tech,"feed_publish",{kind:"share",title:"Ảnh",body:"Ảnh",city:"Hà Nội",photos:[image.url]},403);
await rpc(owner,"feed_publish",{kind:"share",title:"Ảnh",body:"Ảnh",city:"Hà Nội",photos:[image.url]});
await rpc(owner,"feed_delete",{id:a.id});
assert.equal((await rpc(tech,"feed_list",{kind:"work"})).items[0].id,b.id);
for(let i=0;i<35;i++)await db.query(
  "insert into feed_posts(id,author_id,kind,title,body,city,created_at) select $1,id,'share','Bài thử','Nội dung','Hà Nội',4000 from users where email='biz@example.com'",
  [randomUUID()]);
const first=await rpc(owner,"feed_list");assert.equal(first.items.length,30);assert.ok(first.next);
const newest=await rpc(owner,"feed_publish",{kind:"share",title:"Mới nhất",body:"Nội dung",city:"Hà Nội"});
assert.equal((await rpc(owner,"feed_list",{headOnly:true})).items[0].id,newest.id);
const second=await rpc(owner,"feed_list",{cursor:first.next});
assert.ok(second.items.every(p=>!first.items.some(x=>x.id===p.id)&&p.id!==newest.id));
await db.close();console.log("OK bảng tin cho ba vai trò, ưu tiên khu vực, tương tác và quyền");
