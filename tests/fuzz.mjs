console.error=()=>{};
import fs from "node:fs"; import { PGlite } from "@electric-sql/pglite"; import { createApp } from "../lib/core.js";
process.env.ADMIN_EMAILS="admin@x.vn";
const pg=new PGlite(); const clean=f=>fs.readFileSync(f,"utf8").split("\n").filter(l=>!/^\s*--/.test(l)).join("\n").split(/;[ \t]*\n/).map(s=>s.trim()).filter(Boolean);
for(const s of clean("db/schema.sql")) await pg.query(s);
const app=createApp({async query(q,p=[]){return (await pg.query(q,p,{parsers:{20:v=>v}})).rows}},{});
const rpc=async(jar,op,args,raw)=>{const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com","x-forwarded-proto":"https",cookie:jar.c||""},body:raw!==undefined?raw:{op,args}});if(r.headers["Set-Cookie"])jar.c=r.headers["Set-Cookie"].split(";")[0];return r};
const mk=async(e,n,r)=>{const j={};await rpc(j,"signup",{email:e,pw:"123456",name:n,role:r});return j};
const users={admin:await mk("admin@x.vn","A","biz"),biz:await mk("b@x.vn","B","biz"),tho:await mk("t@x.vn","T","tho"),sup:await mk("s@x.vn","S","sup")};
await rpc(users.tho,"worker_save",{w:{id:1794000000000010,name:"T",cat:"Thợ điện",city:"HN",skills:[],albums:[],cv:{}},c:{phone:"1"},s:{}});
await rpc(users.biz,"job_save",{j:{id:1794000000000020,title:"x",cat:"Thợ điện"}});
const ops=[...fs.readFileSync("lib/core.js","utf8").matchAll(/^\s{4}async (\w+)\(c\)/gm)].map(m=>m[1]).concat(["khong_ton_tai"]);
const big="x".repeat(300000), nested=JSON.parse('{"a":{"b":{"c":[1,2,{"d":null}]}}}');
const junk=[undefined,null,{},[],"abc",12345,-1,1e30,true,{id:"'; drop table users;--",conv:{},job:[],worker:"x",owner:{},w:"s",j:[],c:5,s:null,a:1,sub:"x",data:123,msg:{},st:{},text:big,body:big,title:big,name:big,email:{},pw:[],old:{},logo:{}},{id:{$ne:1},conv:"c1",body:[1,2],w:{id:"abc",name:{},cat:[],skills:"notarray",albums:"x",cv:5},j:{id:"1e5",title:[],photos:"x",budget:{}},c:{},s:{}},{data:"data:text/html;base64,PHNjcmlwdD4=",url:"javascript:alert(1)"},{id:nested,worker:nested,job:nested,price:nested}];
let n=0,bad=[];
for(const [who,jar] of Object.entries({...users,anon:{}})){
  for(const op of ops){ if(op==="logout"||op==="delete_account"||op==="password_change") continue; // tránh làm mất phiên thử nghiệm
    for(const a of junk){ n++; let r; try{ r=await rpc(jar,op,a) }catch(e){ bad.push(`${who}/${op}: ném lỗi ${e.message}`); continue }
      if(r.status>=500) bad.push(`${who}/${op}(${JSON.stringify(a)?.slice(0,60)}): HTTP ${r.status} ${JSON.stringify(r.body).slice(0,100)}`);
    }}}

const num2=[3.5,"abc",-5,1e30,0,"0x10","1e5",Infinity,NaN,null,{}];
const targeted=[];
for(const v of num2){ targeted.push(["worker_save",{w:{id:1794000000000010,name:"T",cat:"Thợ điện",city:"HN",exp:v,skills:[],albums:[],cv:{}},c:{phone:"1"},s:{}}],
 ["review_add",{worker:v,stars:5,body:"x"}],["review_add",{worker:1794000000000010,stars:v,body:"x"}],["msg_add",{conv:"c1",body:"x",ts:v}],["conv_seen",{id:"c1",ts:v}],
 ["job_save",{j:{id:v,title:"x",cat:"Thợ điện"}}],["bid_add",{job:v,worker:v,price:"1"}],["job_assign",{job:v,worker:v,on:true}],["offer_set",{msg:v,st:"ok"}],["conv_add",{worker:v}],["admin_job_delete",{id:v}],["admin_lock",{id:v,on:true}]); }
for(const [who,jar] of Object.entries({...users,anon:{}})) for(const [op,a] of targeted){ n++; try{const r=await rpc(jar,op,a); if(r.status>=500) bad.push(`${who}/${op}(${JSON.stringify(a)?.slice(0,70)}): HTTP ${r.status}`)}catch(e){bad.push(`${who}/${op}: ném lỗi ${e.message}`)} }
// body không phải đối tượng
for(const raw of [null,"abc",123,[],undefined,{op:{}},{op:"load",args:"zz"},{op:["load"]}]){ n++; try{const r=await rpc(users.tho,null,null,raw); if(r.status>=500) bad.push(`raw ${JSON.stringify(raw)}: HTTP ${r.status}`)}catch(e){bad.push(`raw ${JSON.stringify(raw)}: ném lỗi ${e.message}`)} }
console.log(`Đã gửi ${n} yêu cầu rác. Lỗi 500/ném lỗi: ${bad.length}`); console.log([...new Set(bad)].slice(0,25).join("\n"));
// dữ liệu bẩn có lọt vào database không?
const chk=async(sql)=> (await pg.query(sql)).rows[0].n;
console.log("Tên dài bất thường trong users:", await chk("select count(*)::int n from users where length(name)>200"));
console.log("Tên dài bất thường trong workers:", await chk("select count(*)::int n from workers where length(name)>200 or length(bio)>5000"));
console.log("Dự án tiêu đề >300:", await chk("select count(*)::int n from jobs where length(title)>300 or length(descr)>5000"));
console.log("Tin nhắn >5000:", await chk("select count(*)::int n from messages where length(body)>5000"));
console.log("Ảnh không phải png/jpeg/webp:", await chk("select count(*)::int n from images where mime not in ('image/png','image/jpeg','image/webp')").catch(()=> "n/a"));
process.exit(0);
