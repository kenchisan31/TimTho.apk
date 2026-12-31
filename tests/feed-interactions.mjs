import assert from "node:assert/strict";
import fs from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {createApp} from "../lib/core.js";
import {FEED_SCHEMA} from "../lib/feed-schema.js";
const db=new PGlite();
await db.exec(fs.readFileSync("db/schema.sql","utf8"));
await db.exec(FEED_SCHEMA); // Mô phỏng bảng tin đã tồn tại trước khi có trả lời.
const app=createApp({async query(sql,params=[]){return (await db.query(sql,params,{parsers:{20:v=>v}})).rows;}});
async function rpc(jar,op,args={},status=200){
  const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com",cookie:jar.cookie||""},body:{op,args}});
  if(r.headers["Set-Cookie"])jar.cookie=r.headers["Set-Cookie"].split(";")[0];
  assert.equal(r.status,status,op+": "+JSON.stringify(r.body));return r.body;
}
const owner={},worker={},shop={};
for(const [jar,role] of [[owner,"biz"],[worker,"tho"],[shop,"sup"]])
  await rpc(jar,"signup",{email:role+"@example.com",name:role,role,pw:"123456"});
const post=await rpc(owner,"feed_publish",{kind:"hire",title:"Tìm thợ",body:"Lắp kính",city:"Hà Nội"});
const other=await rpc(shop,"feed_publish",{kind:"share",title:"Vật tư",body:"Có hàng",city:"Hà Nội"});
await rpc(worker,"feed_like",{id:post.id,liked:true});
await rpc(worker,"feed_like",{id:post.id,liked:true});
await rpc(worker,"feed_like",{id:post.id,liked:false});
await rpc(worker,"feed_like",{id:post.id,liked:true});
const root=(await rpc(worker,"feed_comment",{id:post.id,body:"Tôi nhận việc"})).item;
const reply=(await rpc(shop,"feed_comment",{id:post.id,parentId:root.id,body:"Tôi có vật tư"})).item;
await rpc(owner,"feed_comment",{id:other.id,parentId:root.id,body:"Sai bài"},400);
const comments=await rpc(owner,"feed_comments",{id:post.id});
assert.equal(comments.items.length,2);
assert.equal(comments.items.find(c=>c.id===reply.id).parentId,root.id);
assert.equal(comments.items.find(c=>c.id===reply.id).parentName,"tho");
const notices=await rpc(owner,"notifications_list");
assert.equal(notices.items.filter(n=>n.type==="feed_like").length,1);
assert.equal(notices.items.filter(n=>n.type==="feed_comment").length,1);
assert.equal(notices.items.filter(n=>n.type==="feed_reply").length,1);
const workerNotices=await rpc(worker,"notifications_list");
assert.equal(workerNotices.items.filter(n=>n.type==="feed_reply").length,1);
assert.equal((await rpc(shop,"notifications_list")).items.length,0);
assert.equal(notices.items.find(n=>n.type==="feed_like").data.postId,post.id);
assert.equal((await rpc(owner,"feed_list",{postId:post.id})).items[0].id,post.id);
await rpc(owner,"feed_delete",{id:post.id});
const count=await db.query("select count(*) as n from feed_comments");
assert.equal(Number(count.rows[0].n),0);
await db.close();console.log("OK thông báo thích, bình luận, trả lời và nâng cấp DB");
