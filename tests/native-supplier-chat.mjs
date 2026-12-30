import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../lib/core.js";

const db = new PGlite();
const schema = fs.readFileSync("db/schema.sql","utf8").split("\n").filter(l=>!/^\s*--/.test(l)).join("\n").split(/;[ \t]*\n/).map(s=>s.trim()).filter(Boolean);
await db.exec(schema.join(";\n"));
const app=createApp({async query(sql,params=[]){return (await db.query(sql,params,{parsers:{20:v=>v}})).rows;}});
async function rpc(jar,op,args={}){
  const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com","x-forwarded-proto":"https",cookie:jar.cookie||""},body:{op,args}});
  if(r.headers["Set-Cookie"])jar.cookie=r.headers["Set-Cookie"].split(";")[0];
  return r;
}
async function signup(email,role){
  const jar={};const r=await rpc(jar,"signup",{email,role,name:email,pw:"123456"});
  assert.equal(r.status,200);return jar;
}
const buyer=await signup("buyer@example.com","biz"), supplier=await signup("shop@example.com","sup");
const owner=(await rpc(buyer,"load")).body.me.id;
const worker=1794000000000101;
assert.equal((await rpc(supplier,"worker_save",{w:{id:worker,name:"Shop",cat:"Sắt thép",city:"Hà Nội",addr:"Hà Nội",photo:"",albums:[],cv:{}},c:{phone:"0900000000"},s:{}})).status,200);
await db.query("update users set logo=$1 where id=$2",["/api/img?id=111111111111111111111111",owner]);
await db.query("update workers set photo=$1 where id=$2",["/api/img?id=222222222222222222222222",worker]);
const conv=await rpc(supplier,"conv_add",{worker,owner});assert.equal(conv.status,200);
assert.equal((await rpc(supplier,"msg_add",{conv:conv.body.id,body:"Xin chào"})).status,200);
const chats=(await rpc(buyer,"chats")).body.convs;
assert.equal(chats[0].owner,owner);assert.equal(chats[0].msgs[0].f,"w");
assert.equal(chats[0].ownerLogo,"/api/img?id=111111111111111111111111");
assert.equal(chats[0].workerPhoto,"/api/img?id=222222222222222222222222");
assert.equal(chats[0].ownerRole,"biz");
assert.equal((await rpc(supplier,"chats")).body.convs[0].ownerLogo,chats[0].ownerLogo);
const again=await rpc(supplier,"conv_add",{worker,owner});assert.equal(again.body.id,conv.body.id);
const tech=await signup("tech@example.com","tho"), techId=1794000000000102;
assert.equal((await rpc(tech,"worker_save",{w:{id:techId,name:"Thợ",cat:"Điện máy & điện lạnh",city:"Hà Nội",photo:"",albums:[],cv:{serviceModes:["service_247"],serviceSkills:["Điện máy & điện lạnh"],serviceTasks:["Sửa máy giặt"]}},c:{phone:"0900000001"},s:{}})).status,200);
await db.query("update workers set photo=$1 where id=$2",["/api/img?id=333333333333333333333333",techId]);
const techConv=await rpc(buyer,"conv_add",{worker:techId});assert.equal(techConv.status,200);
const techChats=(await rpc(tech,"chats")).body.convs;
assert.equal(techChats[0].ownerLogo,chats[0].ownerLogo);
assert.equal(techChats[0].workerPhoto,"/api/img?id=333333333333333333333333");
assert.equal((await rpc(buyer,"chats")).body.convs.find(c=>c.id===techConv.body.id).workerPhoto,techChats[0].workerPhoto);
console.log("OK nhà phân phối nhắn đúng chủ dự án và dùng lại cuộc trò chuyện");
await db.close();
