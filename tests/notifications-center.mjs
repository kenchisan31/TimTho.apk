import assert from "node:assert/strict";
import fs from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {createApp} from "../lib/core.js";
const db=new PGlite();await db.exec(fs.readFileSync("db/schema.sql","utf8"));
const q=async(s,p=[]) => (await db.query(s,p,{parsers:{20:v=>v}})).rows;
const app=createApp({query:q});
async function rpc(jar,op,args={},status=200){
  const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com",cookie:jar.cookie||""},body:{op,args}});
  if(r.headers["Set-Cookie"])jar.cookie=r.headers["Set-Cookie"].split(";")[0];
  assert.equal(r.status,status,op+": "+JSON.stringify(r.body));return r.body;
}
const a={},b={};
await rpc(a,"signup",{email:"a@example.com",name:"A",role:"biz",pw:"123456"});
await rpc(b,"signup",{email:"b@example.com",name:"B",role:"tho",pw:"123456"});
await rpc({},"notifications_poll",{},401);
const start=await rpc(a,"notifications_poll");assert.equal(start.lastId,0);
const users=await q("select id,email from users");
const aid=users.find(x=>x.email==="a@example.com").id,bid=users.find(x=>x.email==="b@example.com").id;
await q("insert into notifications(user_id,type,title,body,url,data,created_at) values($1,'new_message','Tin mới','Xin chào','/', $2,1)",[aid,JSON.stringify({conversationId:"c123"})]);
await q("insert into notifications(user_id,type,title,body,url,data,created_at) values($1,'other','Riêng tư','B','/', '{}',2)",[bid]);
const n=await rpc(a,"notifications_poll",{after:start.lastId});
assert.equal(n.items.length,1);assert.equal(n.items[0].data.conversationId,"c123");
await rpc(a,"notification_read",{id:n.items[0].id});
assert.equal((await rpc(a,"notifications_poll",{after:0})).items.length,0);
assert.equal((await rpc(a,"notifications_poll",{after:n.lastId})).items.length,0);
await rpc(a,"notifications_poll",{after:-1},400);
await db.close();console.log("OK thông báo mới, con trỏ, trạng thái đọc và quyền riêng tư");
