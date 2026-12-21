console.error=()=>{};
import fs from "node:fs"; import { PGlite } from "@electric-sql/pglite"; import { createApp } from "../lib/core.js";
process.env.ADMIN_EMAILS="admin@x.vn";
const pg=new PGlite(); const clean=f=>fs.readFileSync(f,"utf8").split("\n").filter(l=>!/^\s*--/.test(l)).join("\n").split(/;[ \t]*\n/).map(s=>s.trim()).filter(Boolean);
for(const s of clean("db/schema.sql")) await pg.query(s);
const app=createApp({async query(q,p=[]){return (await pg.query(q,p,{parsers:{20:v=>v}})).rows}},{push:async()=>{}});
const t=(n,c)=>console.log(c?"OK  ":"FAIL",n);
const rpc=async(jar,op,args)=>{const r=await app.rpc({method:"POST",headers:{host:"x.com",origin:"https://x.com","x-forwarded-proto":"https",cookie:jar.c||""},body:{op,args}});if(r.headers["Set-Cookie"])jar.c=r.headers["Set-Cookie"].split(";")[0];return r};
const mk=async(e,n,r)=>{const j={};await rpc(j,"signup",{email:e,pw:"123456",name:n,role:r});return j};
const jB=await mk("b@x.vn","Cty B","biz"), jT=await mk("t@x.vn","Thợ T","tho"), jT2=await mk("t2@x.vn","Thợ T2","tho");
const PNG="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
console.log("--- CHỐT CHẶN DỮ LIỆU SAI KIỂU");
t("mã số sai kiểu trả 400 (không còn 500)", (await rpc(jT,"bid_add",{job:"'; drop table users;--",worker:"x",price:"1"})).status===400 && (await rpc(jB,"conv_add",{worker:{}})).status===400 && (await rpc(jB,"review_add",{worker:1e30,stars:5})).status===400);
await rpc(jT,"worker_save",{w:{id:1794000000000010,name:"T",cat:"Thợ điện",city:"HN",skills:[],albums:[],cv:{}},c:{phone:"1"},s:{}});
await rpc(jT2,"worker_save",{w:{id:1794000000000011,name:"T2",cat:"Thợ điện",city:"HN",skills:[],albums:[],cv:{}},c:{phone:"1"},s:{}});
console.log("--- GIỚI HẠN SPAM");
const cid=(await rpc(jB,"conv_add",{worker:1794000000000010})).body.id;
let codes=[]; for(let i=0;i<34;i++) codes.push((await rpc(jB,"msg_add",{conv:cid,body:"tin "+i,ts:Date.now()})).status);
t("30 tin đầu gửi được, từ tin 31 trở đi bị chặn 429", codes.slice(0,30).every(c=>c===200) && codes.slice(30).every(c=>c===429));
const r429=await rpc(jB,"msg_add",{conv:cid,body:"x",ts:Date.now()}); t("thông báo lỗi dễ hiểu", /quá nhanh/.test(r429.body.error));
t("người khác (thợ trả lời) không bị ảnh hưởng", (await rpc(jT,"msg_add",{conv:cid,body:"dạ em đây",ts:Date.now()})).status===200);
// ép thời gian lùi 2 phút → hết hạn phút, gửi lại được
await pg.query("update messages set upd=upd-120000"); t("sau 1 phút gửi lại được", (await rpc(jB,"msg_add",{conv:cid,body:"lại",ts:Date.now()})).status===200);
// dự án: 15/giờ
let jc=[]; for(let i=0;i<17;i++) jc.push((await rpc(jB,"job_save",{j:{id:1794000000001000+i,title:"Việc "+i,cat:"Thợ điện",city:"HN"}})).status);
t("15 dự án/giờ: dự án 16-17 bị chặn", jc.slice(0,15).every(c=>c===200) && jc.slice(15).every(c=>c===429));
t("sửa dự án đã có không bị tính vào giới hạn", (await rpc(jB,"job_save",{j:{id:1794000000001000,title:"Sửa tên",cat:"Thợ điện",city:"HN"}})).status===200);
// ảnh: 80/giờ
let uc=[]; for(let i=0;i<82;i++) uc.push((await rpc(jB,"upload",{data:PNG})).status);
t("80 ảnh/giờ: ảnh 81-82 bị chặn", uc.slice(0,80).every(c=>c===200) && uc.slice(80).every(c=>c===429));
// cuộc trò chuyện mới: 40/giờ — tạo 41 thợ
const jx=[]; for(let i=0;i<42;i++){const j=await mk(`w${i}@x.vn`,"W"+i,"tho"); await rpc(j,"worker_save",{w:{id:1794000000002000+i,name:"W"+i,cat:"Thợ điện",city:"HN",skills:[],albums:[],cv:{}},c:{phone:"1"},s:{}}); jx.push(j)}
const jB2=await mk("b2@x.vn","Cty B2","biz"); let cc=[]; for(let i=0;i<42;i++) cc.push((await rpc(jB2,"conv_add",{worker:1794000000002000+i})).status);
t("40 cuộc trò chuyện mới/giờ: cuộc 41-42 bị chặn", cc.slice(0,40).every(c=>c===200) && cc.slice(40).every(c=>c===429));
t("trò chuyện với người đã có cuộc trò chuyện vẫn mở được", (await rpc(jB2,"conv_add",{worker:1794000000002000})).status===200);
// đăng ký hàng loạt
await pg.query("insert into users (id,email,name,role,pw,created_at) select 'bot'||g,'bot'||g||'@x.vn','b','tho','x',"+Date.now()+" from generate_series(1,300) g");
t("đăng ký hàng loạt (300+ trong 10 phút) bị chặn 429", (await rpc({},"signup",{email:"late@x.vn",pw:"123456",name:"L",role:"tho"})).status===429);
await pg.query("update users set created_at=created_at-3600000"); t("sau đó đăng ký bình thường được", (await rpc({},"signup",{email:"late@x.vn",pw:"123456",name:"L",role:"tho"})).status===200);
process.exit(0);
