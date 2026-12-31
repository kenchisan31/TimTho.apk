import assert from "node:assert/strict";
import fs from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {createApp} from "../lib/core.js";
const db=new PGlite();await db.exec(fs.readFileSync("db/schema.sql","utf8"));
// Exercise the same retention migration used by older installations.
for(const [table,col,ref] of [["contracts","job_id","jobs"],["contracts","owner_id","users"],
  ["contracts","worker_id","workers"],["transactions","payer_id","users"],["transactions","payee_id","users"]]){
  await db.exec(`alter table ${table} drop constraint ${table}_${col}_fkey;
    alter table ${table} add constraint ${table}_${col}_fkey foreign key(${col}) references ${ref}(id) on delete restrict;`);
}
const q=async(s,p=[])=> (await db.query(s,p,{parsers:{20:v=>v}})).rows;
const app=createApp({query:q});
async function rpc(jar,op,args={},status=200){
  const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com",cookie:jar.cookie||""},body:{op,args}});
  if(r.headers["Set-Cookie"])jar.cookie=r.headers["Set-Cookie"].split(";")[0];
  assert.equal(r.status,status,op+": "+JSON.stringify(r.body));return r.body;
}
const owner={},worker={};
const o=await rpc(owner,"signup",{email:"o@example.com",name:"Khách",role:"biz",pw:"123456"});
const t=await rpc(worker,"signup",{email:"t@example.com",name:"Thợ",role:"tho",pw:"123456"});
await rpc(worker,"worker_save",{w:{id:101,name:"Thợ",cat:"Điện dân dụng",city:"Hà Nội",cv:{
  serviceModes:["service_247"],serviceSkills:["Điện dân dụng"],serviceTasks:["Sửa điện"]
}},c:{phone:"0912345678"}});
const hire=await rpc(owner,"hire_start",{worker:101});
assert.equal((await rpc(owner,"account_work_pending")).items[0].type,"hire");
await rpc(owner,"delete_account",{},409);await rpc(worker,"delete_account",{},409);
await rpc(worker,"hire_end",{msg:hire.messageId,result:"cancel"},403);
await rpc(owner,"hire_end",{msg:hire.messageId,result:"done",stars:5});
assert.equal((await rpc(owner,"account_work_pending")).items.length,0);
assert.equal((await q("select busy_pub from workers where id=101"))[0].busy_pub,false);
const second=await rpc(owner,"hire_start",{worker:101});
await rpc(owner,"delete_account",{},409);
await rpc(owner,"hire_end",{msg:second.messageId,result:"cancel"});
assert.equal((await q("select busy_pub from workers where id=101"))[0].busy_pub,false);
// A legacy selected job and contract must also be closed.
const ownerId=(await q("select id from users where email='o@example.com'"))[0].id;
await q("insert into jobs(id,owner_id,title,cat,chosen,done_at) values(502,$1,'Việc khác','Thợ điện',101,0)",[ownerId]);
let jobs=(await rpc(owner,"account_work_pending")).items;
assert.equal((await rpc(owner,"account_work_open",{type:"job",id:"502"})).conv,hire.conv);
await rpc(owner,"job_cancel",{job:502});
assert.equal((await q("select chosen from jobs where id=502"))[0].chosen,null);
await q("insert into jobs(id,owner_id,title,cat,chosen,done_at) values(501,$1,'Dự án','Thợ điện',101,0)",[ownerId]);
await q("insert into contracts(id,job_id,owner_id,worker_id,created_at,updated_at) values('contract1',501,$1,101,1,1)",[ownerId]);
await q("insert into transactions(id,contract_id,payer_id,kind,amount,created_at,updated_at) values('payment1','contract1',$1,'deposit',100,1,1)",[ownerId]);
await rpc(owner,"delete_account",{},409);
const pending=(await rpc(owner,"account_work_pending")).items;
assert.ok(pending.some(x=>x.type==="job")&&pending.some(x=>x.type==="contract"));
await rpc(owner,"contract_status",{id:"contract1",status:"cancelled"});
assert.equal((await rpc(owner,"account_work_pending")).items.length,0);
await rpc(owner,"delete_account");
const retained=(await q("select owner_id,job_id,worker_id,status from contracts where id='contract1'"))[0];
assert.equal(retained.owner_id,null);assert.equal(retained.job_id,null);assert.equal(retained.status,"cancelled");
assert.equal((await q("select payer_id from transactions where id='payment1'"))[0].payer_id,null);
assert.equal((await q("select busy_pub from workers where id=101"))[0].busy_pub,false);
await db.close();console.log("OK chặn xóa khi còn việc, kết thúc và giữ lịch sử hợp đồng");
