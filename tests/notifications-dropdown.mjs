import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";
const dom=new JSDOM('<header><div id="nav"><a class="me">Tài khoản</a></div></header><main>Bảng tin</main>',{
  url:"https://example.com/owner.html#bangtin",runScripts:"dangerously"
});
const w=dom.window,d=w.document;
const observers=[],Observer=w.MutationObserver;
w.MutationObserver=class extends Observer{constructor(callback){super(callback);observers.push(this)}};
let wide=true;
w.matchMedia=q=>({matches:q.includes("1024")?wide:false,addEventListener(){}});
w.setInterval=()=>0;
let notices=[{id:1,type:"feed_like",title:"Có lượt thích",body:"Bài của bạn",created_at:Date.now(),read_at:0,url:"/owner.html#bangtin"}];
const calls=[];
w.fetch=async(_url,options)=>{
  const {op}=JSON.parse(options.body);calls.push(op);
  if(op==="notification_read_all")notices=notices.map(x=>({...x,read_at:Date.now()}));
  const data=op==="load"?{me:{id:"user",role:"biz"}}:
    op==="notifications_list"?{items:notices,unread:notices.filter(x=>!x.read_at).length}:
    op==="notifications_poll"?{lastId:1,items:[]}:{ok:true};
  return {ok:true,json:async()=>data};
};
w.eval(fs.readFileSync("public/notifications.js","utf8"));
const settle=()=>new Promise(resolve=>setTimeout(resolve,20));
await settle();
const bell=d.querySelector("#tv-nbtn");assert.ok(bell);
bell.click();await settle();
const panel=d.querySelector("#tv-notify-panel");
assert.ok(panel&&!panel.hidden);
assert.equal(bell.getAttribute("aria-expanded"),"true");
assert.match(panel.textContent,/Có lượt thích/);
panel.querySelector("[data-unread]").click();
assert.equal(panel.querySelectorAll(".tv-np-row").length,1);
panel.querySelector("[data-read-all]").click();await settle();
assert.ok(calls.includes("notification_read_all"));
assert.match(panel.textContent,/đọc hết/);
d.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
assert.ok(panel.hidden);assert.equal(d.activeElement,bell);
bell.click();d.querySelector("main").dispatchEvent(new w.Event("pointerdown",{bubbles:true}));
assert.ok(panel.hidden);
wide=false;w.dispatchEvent(new w.Event("resize"));
assert.equal(bell.hasAttribute("aria-expanded"),false);
for(const observer of observers)observer.disconnect();
dom.window.close();
console.log("OK chuông web, danh sách, bộ lọc và đóng thông báo");
