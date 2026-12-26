/* Tìm thợ – giao diện dùng chung cho cả 3 trang. Dữ liệu/đăng nhập nằm trong data.js (gọi API /api/rpc, database Neon). */

const CATS=["Thợ cơ khí","Thợ điện","Kỹ sư công trình","May mặc"],ICON={"Thợ cơ khí":"⚙️","Thợ điện":"⚡","Kỹ sư công trình":"🏗️","May mặc":"🧵"};
const WORKMODE={seasonal:"",freelance:"",team:"",both:""};
const GR=["linear-gradient(135deg,#fde68a,#f59e0b)","linear-gradient(135deg,#bfdbfe,#3b82f6)","linear-gradient(135deg,#bbf7d0,#22c55e)","linear-gradient(135deg,#fbcfe8,#ec4899)"];
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
(()=>{const queue=[];let open=false;const draw=()=>{if(open||!queue.length||!document.body)return;open=true;const item=queue.shift(),shade=document.createElement("div");shade.className="tv-notice-shade";shade.innerHTML=`<section class="tv-notice-box" role="alertdialog" aria-modal="true" aria-labelledby="tv-notice-title" aria-describedby="tv-notice-message"><div class="tv-notice-icon" aria-hidden="true">!</div><h2 id="tv-notice-title"></h2><p id="tv-notice-message"></p><button type="button" class="btn" id="tv-notice-ok">OK</button></section>`;shade.querySelector("#tv-notice-title").textContent=item.title;const msg=shade.querySelector("#tv-notice-message"),box=shade.querySelector(".tv-notice-box");msg.textContent=item.message;if(!item.message){msg.hidden=true;box.removeAttribute("aria-describedby")}document.body.append(shade);const close=()=>{shade.remove();open=false;draw()};shade.querySelector("#tv-notice-ok").onclick=close;shade.onkeydown=e=>{if(e.key==="Escape"||e.key==="Enter"){e.preventDefault();close()}};shade.querySelector("#tv-notice-ok").focus()};window.showNoticeBox=(title,message)=>{queue.push({title:String(title||"Thông báo"),message:String(message??"")});draw()};window.alert=message=>window.showNoticeBox("Thông báo",message);window.addEventListener("DOMContentLoaded",draw)})();
const avg=w=>w.reviews.length?w.reviews.reduce((a,r)=>a+r.s,0)/w.reviews.length:0,stars=n=>"★".repeat(Math.round(n))+"☆".repeat(5-Math.round(n));
const catOpts=a=>(a?'<option value="">Tất cả ngành</option>':"")+CATS.map(c=>`<option>${c}</option>`).join("");
const rd=(f,cb)=>{if(!f)return;const r=new FileReader;r.onload=()=>cb(r.result);r.readAsDataURL(f)};
const gal=w=>`<div class="gal">${w.gallery.map((g,i)=>`<div class="ph" style="background:${GR[i%4]}">${g.src?`<img src="${g.src}" alt="">`:g.e}<small>${esc(g.t)}</small></div>`).join("")||'<span class="mu">Chưa có ảnh.</span>'}</div>`;
const revs=w=>w.reviews.map(r=>`<div class="rv"><b>${esc(r.n)}</b> <span class="st">${stars(r.s)}</span> <span class="mu">${r.d}</span>${r.v?' <span class="tag" title="Chủ dự án đã xác nhận thợ hoàn thành công việc">✔ Đã xác thực</span>':""}<div>${esc(r.t)}</div>${r.img?`<img src="${r.img}" alt="">`:""}</div>`).join("")||'<span class="mu">Chưa có đánh giá.</span>';
const ini=n=>esc(n.trim().split(" ").pop()[0]||"?");
const DEF={biz:"tho",tho:"gianhang",sup:"gianhang"},ALLOW={biz:["tho","cho","taikhoan"],tho:["gianhang","cho","taikhoan"],sup:["gianhang","tho","cho","taikhoan"]};
const NAV={biz:[["tho","Tìm thợ"],["cho","Chợ"]],tho:[["gianhang","Vị trí & hồ sơ"],["cho","Chợ"]],sup:[["gianhang","Gian hàng"],["tho","Tìm thợ"],["cho","Chợ"]]};
const BN={biz:[["tho","🔍","Tìm thợ"],["cho","🧱","Chợ"],["chat","💬","Tin nhắn"],["taikhoan","👤","Cá nhân"]],tho:[["gianhang","📍","Vị trí"],["cho","🧱","Chợ"],["chat","💬","Tin nhắn"],["taikhoan","👤","Cá nhân"]],sup:[["gianhang","🏪","Gian hàng"],["tho","🔍","Tìm thợ"],["cho","🧱","Chợ"],["chat","💬","Tin nhắn"],["taikhoan","👤","Cá nhân"]]};
const myShop=()=>DB.workers.find(w=>w.email===S.email),wid=id=>DB.workers.find(w=>w.id===id);


const DEST={tho:"worker.html",biz:"owner.html",sup:"supplier.html"};
function guard(role){if(!S||S.role!==role){location.replace(S&&DEST[S.role]?DEST[S.role]:"index.html");return false}return true}
const navOn=(k,h,isW)=>h===k||(k==="tho"&&(isW||h==="tho-dich-vu"||h==="tho-dich-vu-nhom"||h==="tho-gan"))||(k==="duan"&&h==="dangduan");
function bnav(role,h,isW){let b=document.getElementById("bn");if(!BN[role]){if(b)b.remove();document.body.classList.remove("hasbn");return}
if(!b){b=document.createElement("nav");b.id="bn";document.body.appendChild(b)}
const total=(DB.convs||[]).reduce((n,c)=>n+unread(c),0);
b.innerHTML=BN[role].map(([k,i,t])=>k==="chat"?`<a class="bn-chat ${h==="chat"||/^chat-c[\da-f]+$/i.test(h)?"on":""}" href="#chat" aria-label="Tin nhắn"><span class="bn-ico">${i}${total?`<i class="bn-badge">${total>9?"9+":total}</i>`:""}</span><small>${t}</small></a>`:`<a class="${navOn(k,h,isW)?"on":""}" href="#${k}"><span class="bn-ico">${i}</span><small>${t}</small></a>`).join("");document.body.classList.add("hasbn")}
function navHtml(role,h,isW){document.body.dataset.role=role;document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#f1d987");bnav(role,h,isW);const dk=BN[role]?" dk":"";return `<span class="logo">${{biz:"🏢",sup:"🏪"}[role]||"🔧"} Tìm thợ</span>${NAV[role].map(([k,t])=>`<a class="t${dk} ${navOn(k,h,isW)?"on":""}" href="#${k}">${t}</a>`).join("")}${meChip(h)}`}
const myAvatar=()=>S.role==="biz"?(S.logo||""):((myShop()||{}).photo||"");
const meChip=h=>{const a=myAvatar();return`<a class="me${h==="taikhoan"?" on":""}" href="#taikhoan" title="Tài khoản"><span class="av2"${a?` style="background-image:url('${esc(a)}')"`:""}>${a?"":ini(S.name)}</span><span class="nm">${esc(S.name)}</span></a>`};

/* ---------- CHAT (góc phải màn hình, dùng cho cả thợ và chủ) ---------- */
let CH={open:false,cur:null};
window.__tvChatActive=false;
const mobileChat=()=>matchMedia("(max-width:700px)").matches,isChatHash=()=>/^#chat(?:-c[\da-f]+)?$/i.test(location.hash);
const isBuyer=()=>S.role==="biz"||S.role==="sup",mySide=()=>isBuyer()?"o":"w",otherName=c=>isBuyer()?c.workerName:c.ownerName,contactProfileHref=id=>wid(id)?.kind==="shop"?"#shop-"+id:"#w-"+id;
const setChatActivity=()=>{window.__tvChatActive=!!(CH.open&&CH.cur);if(typeof wakeChatPoll==="function")wakeChatPoll()};
const lastTs=c=>c.msgs.length?c.msgs[c.msgs.length-1].ts:0,unread=c=>c.msgs.filter(m=>m.f!==mySide()&&m.ts>((c.seen||{})[mySide()]||0)).length;
function myConvs(){const me=S.role==="tho"?myShop():null;return(DB.convs||[]).filter(c=>isBuyer()?c.owner===S.email:me&&c.worker===me.id).sort((a,b)=>lastTs(b)-lastTs(a))}
function chatInit(){if(!S||document.getElementById("cd"))return;const d=document.createElement("div");d.id="cd";document.body.appendChild(d);chatDraw();
subscribeChat(chatDraw)}
function startConv(oe,on,wId,offer){DB=load("tv_db")||DB;DB.convs=DB.convs||[];const w=wid(wId);let c=DB.convs.find(x=>x.owner===oe&&x.worker===wId);
if(!c){c={id:"c"+nid(),owner:oe,ownerName:on,worker:wId,workerName:w.name,msgs:[],seen:{}};DB.convs.push(c);save()}
CH={open:true,cur:c.id};setChatActivity();if(mobileChat()&&!isChatHash())location.hash="chat";if(offer)pushMsg(c.id,{f:"o",t:"",offer});else chatDraw()}
const openChat=(wId,offer)=>startConv(S.email,S.name,wId,offer);
const hiresInFlight=new Set();
async function hireWorker(wId){const id=Number(wId),w=wid(id),service=(w?.serviceModes||[]).includes("service_247");if(!w||w.kind==="shop"||hiresInFlight.has(id))return;if(w.busy||(service&&(w.active||[]).length)){alert("Hồ sơ này đang bận. Hãy chọn người đang rảnh.");return}hiresInFlight.add(id);try{const r=await api("hire_start",{worker:id});if(service){w.busy=true;w.active=w.active||[];w.active.push({cid:r.conv,hireId:r.hireId,job:"Đơn dịch vụ",client:S.name,price:""})}CH={open:true,cur:r.conv};setChatActivity();if(mobileChat()&&!isChatHash())location.hash="chat";await refreshChats().catch(()=>{});chatDraw()}catch(e){alert(viErr(e))}finally{hiresInFlight.delete(id)}}
function chatOwner(jid){const j=DB.jobs.find(x=>x.id===jid),me=myShop();if(!j||!j.by||!me)return;startConv(j.by,j.byName,me.id)}
function pushMsg(cid,m){DB=load("tv_db")||DB;const c=(DB.convs||[]).find(x=>x.id===cid);if(!c)return;m.ts=Date.now();c.msgs.push(m);c.seen=c.seen||{};c.seen[m.f]=m.ts;save();chatDraw()}
function chatSend(){const i=$("#ci"),t=i.value.trim();if(!t)return;i.value="";pushMsg(CH.cur,{f:mySide(),t})}
function chatSendImage(file){if(!file)return;if(!/^image\/(jpeg|png|webp)$/.test(file.type)){alert("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.");return}if(file.size>12*1024*1024){alert("Ảnh gốc tối đa 12 MB.");return}rd(file,src=>shrinkMax(src,900,async compressed=>{try{const url=await up(compressed);pushMsg(CH.cur,{f:mySide(),t:"",attachment:{type:"image",url}})}catch(e){alert("Không gửi được ảnh: "+viErr(e))}}))}
function chatSendLocation(){if(!navigator.geolocation){alert("Thiết bị này không hỗ trợ chia sẻ vị trí.");return}navigator.geolocation.getCurrentPosition(p=>pushMsg(CH.cur,{f:mySide(),t:"",attachment:{type:"location",lat:p.coords.latitude,lng:p.coords.longitude}}),e=>alert(e.code===1?"Bạn chưa cho phép chia sẻ vị trí.":"Không lấy được vị trí. Hãy bật GPS rồi thử lại."),{enableHighAccuracy:false,timeout:15000,maximumAge:30000})}
function offerAns(cid,i,ok){DB=load("tv_db")||DB;const c=DB.convs.find(x=>x.id===cid),o=c.msgs[i].offer;if(o.st!=="pending")return;o.st=ok?"ok":"no";
if(ok){const w=wid(c.worker);w.active=w.active||[];w.active.push({cid:c.id,offerMsgId:c.msgs[i].id,job:o.job,jobId:o.jobId||0,client:c.ownerName,price:o.price})}
if(ok&&o.jobId){const j=DB.jobs.find(x=>x.id===o.jobId);if(j)j.chosen=c.worker}save();pushMsg(cid,{f:"w",t:ok?"Mình nhận việc này nhé! ✅":"Xin lỗi, mình chưa nhận được việc này."})}
function hireRating(){return new Promise(resolve=>{let stars=0;const modal=document.createElement("div");modal.style.cssText="position:fixed;inset:0;z-index:10000;background:#0008;display:grid;place-items:center;padding:16px";modal.innerHTML='<div role="dialog" aria-modal="true" aria-labelledby="hire-rating-title" style="width:min(100%,380px);background:#fffaf0;border:1px solid #e8d9b5;border-radius:18px;padding:22px;box-shadow:0 12px 40px #0003;text-align:center"><h2 id="hire-rating-title" style="margin:0 0 8px">Đánh giá thợ</h2><p style="margin:0 0 16px;color:#666">Chọn số sao để xác nhận hoàn thành công việc.</p><div style="display:flex;justify-content:center;gap:5px;margin-bottom:8px">'+[1,2,3,4,5].map(n=>`<button type="button" data-stars="${n}" aria-label="${n} sao" style="border:0;background:transparent;color:#b6b1a5;font-size:38px;line-height:1;padding:4px;cursor:pointer">★</button>`).join("")+'</div><div data-rating-note style="height:22px;color:#8a6b19;margin-bottom:12px">Hãy chọn từ 1 đến 5 sao</div><div style="display:flex;justify-content:center;gap:10px"><button type="button" data-cancel class="btn g">Hủy</button><button type="button" data-submit class="btn" disabled style="opacity:.55">Xác nhận hoàn thành</button></div></div>';const onKey=e=>{if(e.key==="Escape")close(null)};const close=value=>{document.removeEventListener("keydown",onKey);modal.remove();resolve(value)};modal.querySelectorAll("[data-stars]").forEach(b=>b.onclick=()=>{stars=Number(b.dataset.stars);modal.querySelectorAll("[data-stars]").forEach(x=>{x.style.color=Number(x.dataset.stars)<=stars?"#b18412":"#b6b1a5"});modal.querySelector("[data-rating-note]").textContent=`Bạn đã chọn ${stars} sao`;const submit=modal.querySelector("[data-submit]");submit.disabled=false;submit.style.opacity="1"});modal.querySelector("[data-cancel]").onclick=()=>close(null);modal.querySelector("[data-submit]").onclick=()=>{if(stars)close(stars)};modal.onclick=e=>{if(e.target===modal)close(null)};document.addEventListener("keydown",onKey);document.body.appendChild(modal)})}
async function hireEnd(cid,i,result){const c=(DB.convs||[]).find(x=>x.id===cid),m=c&&c.msgs[i],o=m&&m.offer,active=o&&(o.st==="ok"||o.kind==="hire"&&o.st==="active"),service=o?.mode==="service_247"||(wid(c?.worker)?.serviceModes||[]).includes("service_247");if(!c||!m||!active)return;let stars=null;if(result==="done"&&service){stars=await hireRating();if(!stars)return}else if(!confirm(result==="done"?"Xác nhận hoàn thành việc này? Thợ phổ thông tự quản lý trạng thái rảnh/bận.":"Hủy đơn này?"+(service?" Thợ dịch vụ sẽ chuyển về rảnh.":" Trạng thái phổ thông do thợ tự quản lý.")))return;try{await api("hire_end",{msg:m.id,result,...(stars?{stars}:{})});o.st=result;const w=wid(c.worker);if(w){const hasHireId=o.hireId&&(w.active||[]).some(x=>x.hireId===o.hireId);w.active=(w.active||[]).filter(x=>hasHireId?x.hireId!==o.hireId:!(x.cid===c.id&&x.job===o.job&&Number(x.jobId||0)===Number(o.jobId||0)));if(service)w.busy=!!(w.active.length)}if(o.jobId){const j=DB.jobs.find(x=>x.id===o.jobId);if(j){if(result==="done"){j.done=true;j.doneAt=Date.now()}else if(j.chosen===c.worker)j.chosen=0}}await refreshChats();chatDraw()}catch(e){alert(viErr(e))}}
const defaultTab=()=>S.role==="biz"?"tho":"gianhang";
const chatToggle=()=>{if(mobileChat()){if(!isChatHash()){CH.open=true;setChatActivity();location.hash="chat"}return}CH.open=!CH.open;setChatActivity();chatDraw()},chatOpen=id=>{CH.open=true;CH.cur=id;setChatActivity();chatDraw()},chatBack=()=>{CH.cur=null;setChatActivity();chatDraw()},chatClose=()=>{CH.open=false;CH.cur=null;setChatActivity();if(mobileChat()&&isChatHash()){location.hash=defaultTab();return}chatDraw()};
function msgHtml(t){return esc(t).replace(/https:\/\/meet\.jit\.si\/[A-Za-z0-9_-]+(?:#config\.startWithVideoMuted=true)?/g,"(liên kết gọi Jitsi cũ đã ngừng)").replace(/\n/g,"<br>")}
function attachmentHtml(a){if(!a)return"";if(a.type==="image"&&/^\/api\/img\?id=[a-f0-9]{24}$/.test(a.url||""))return`<a class="chat-attachment" href="${esc(a.url)}" target="_blank" rel="noopener"><img src="${esc(a.url)}" alt="Ảnh đã gửi" loading="lazy"></a>`;if(a.type==="location"&&Number.isFinite(Number(a.lat))&&Number.isFinite(Number(a.lng))){const lat=Number(a.lat),lng=Number(a.lng);return`<a class="chat-location" href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener">📍 Đã chia sẻ vị trí<br><small>Mở trên Google Maps</small></a>`}return""}
function bub(c,m,i){const mine=m.f===mySide(),o=m.offer;if(!o)return`<div class="cm ${mine?"me":""}"><div class="bb">${m.t?msgHtml(m.t):""}${attachmentHtml(m.attachment)}</div></div>`;
if(o.kind==="hire"){const service=o.mode==="service_247"||(wid(c.worker)?.serviceModes||[]).includes("service_247"),st=o.st==="done"?(service?"✅ Hoàn thành · thợ dịch vụ đã rảnh":"✅ Chủ xác nhận xong việc · thợ tự quản lý rảnh/bận"):o.st==="cancel"?(service?"⚠️ Đã hủy · thợ dịch vụ đã rảnh":"⚠️ Chủ đã hủy thỏa thuận · thợ tự quản lý rảnh/bận"):isBuyer()?`<button class="btn" onclick="hireEnd('${c.id}',${i},'done')">✅ Hoàn thành</button> <button class="btn g" onclick="hireEnd('${c.id}',${i},'cancel')">Hủy</button>`:"✅ Chủ đã thuê bạn · hãy trao đổi chi tiết công việc và giá tại đây.";return`<div class="cm ${mine?"me":""}"><div class="bb of"><b>🤝 Đã thuê thợ</b><br>Không có yêu cầu báo giá. Hai bên có thể tự thỏa thuận trong tin nhắn.<div style="margin-top:6px">${st}</div></div></div>`}
const st=o.st==="ok"?(isBuyer()?`✅ Thợ đã nhận việc<br><button class="btn" onclick="hireEnd('${c.id}',${i},'done')">Hoàn thành việc</button> <button class="btn g" onclick="hireEnd('${c.id}',${i},'cancel')">Hủy đơn</button>`:"✅ Thợ đã nhận việc"):o.st==="done"?"🏁 Chủ đã xác nhận hoàn thành":o.st==="no"?"❌ Thợ đã từ chối":o.st==="cancel"?"⚠️ Đơn đã bị hủy":S.role==="tho"?`<button class="btn" onclick="offerAns('${c.id}',${i},true)">Nhận việc</button> <button class="btn g" onclick="offerAns('${c.id}',${i},false)">Từ chối</button>`:"⏳ Đang chờ thợ phản hồi";
return`<div class="cm ${mine?"me":""}"><div class="bb of"><b>📩 Đề nghị thuê</b><br>${esc(o.job)}<br>💰 ${o.price?esc(o.price):"Thỏa thuận"}${o.days?" · "+esc(o.days):""}${o.note?`<br><i>${esc(o.note)}</i>`:""}<div style="margin-top:6px">${st}</div></div></div>`}
function chatDraw(){const d=document.getElementById("cd");if(!d||!S)return;const old=($("#ci")||{}).value||"",cs=myConvs(),tot=cs.reduce((a,c)=>a+unread(c),0),fullPage=mobileChat()&&isChatHash();let p="";
if(CH.open){const c=cs.find(x=>x.id===CH.cur);
if(c){if(unread(c)){c.seen=c.seen||{};c.seen[mySide()]=Date.now();save()}const demo=S.role==="biz"&&(wid(c.worker)||{}).email==="";
p=`<div class="ch"><span onclick="chatBack()">←</span>${isBuyer()?`<a class="chat-profile-link" href="${contactProfileHref(c.worker)}" title="Mở hồ sơ liên hệ">${esc(otherName(c))}</a>`:`<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(otherName(c))}</span>`}${isBuyer()?`<button class="btn g tv-call" onclick="callContact(${c.worker})" title="Gọi điện thoại">📞 Gọi</button>`:""}${fullPage?"":`<span onclick="chatClose()">✕</span>`}</div>${isBuyer()?`<div style="padding:4px 12px;font-size:12px"><span id="chat-worker-phone-${c.worker}" class="mu" aria-live="polite"></span> <button class="btn g" id="chat-worker-phone-copy-${c.worker}" hidden onclick="copyWorkerPhone(${c.worker})">📋 Sao chép số để tìm trên Zalo</button></div>`:""}<div class="cl" id="cm">${demo?'<div class="mu" style="font-size:12px;text-align:center">Thợ mẫu trong bản demo, sẽ không có người trả lời.</div>':""}${c.msgs.map((m,i)=>bub(c,m,i)).join("")||'<div class="mu" style="text-align:center;margin-top:20px">Hãy gửi lời chào đầu tiên 👋</div>'}</div><div class="cf"><button class="btn g chat-tool" onclick="chatSendLocation()" title="Gửi vị trí">📍</button><label class="btn g chat-tool" title="Gửi ảnh">🖼️<input id="chat-image" type="file" accept="image/jpeg,image/png,image/webp" hidden></label><input id="ci" placeholder="Aa" autocomplete="off"><button class="btn" onclick="chatSend()">Gửi</button></div>`}
else p=`<div class="ch"><span style="flex:1">Tin nhắn</span>${fullPage?"":`<span onclick="chatClose()">✕</span>`}</div><div class="cl">${cs.map(c=>{const u=unread(c),l=c.msgs[c.msgs.length-1];return`<div class="ci" onclick="chatOpen('${c.id}')"><div class="av" style="width:40px;height:40px;font-size:16px">${ini(otherName(c))}</div><div style="min-width:0;flex:1">${isBuyer()?`<a class="chat-profile-link" href="${contactProfileHref(c.worker)}" onclick="event.stopPropagation()">${esc(otherName(c))}</a>`:`<b>${esc(otherName(c))}</b>`}${u?`<span class="bg">${u}</span>`:""}<div class="mu" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${l?esc(l.offer?"📩 Đề nghị thuê: "+l.offer.job:l.t):"Chưa có tin nhắn"}</div></div></div>`}).join("")||'<div class="chat-empty"><div>💬</div><b>Chưa có đoạn hội thoại nào</b><span>Khi có người phản hồi, cuộc trò chuyện sẽ hiển thị tại đây.</span></div>'}</div>`;
p=`<div id="cp">${p}</div>`}
d.innerHTML=p+(fullPage?"":`<button class="btn" id="cb" onclick="chatToggle()">💬 Tin nhắn${tot?`<span class="bg">${tot}</span>`:""}</button>`);d.classList.toggle("chat-open",CH.open);d.classList.toggle("mobile-chat-page",fullPage);const top=document.querySelector("header")?.getBoundingClientRect().bottom||0;d.style.setProperty("--tv-chat-top",Math.max(0,Math.round(top))+"px");const h=location.hash.slice(1);bnav(S.role,h,/^w-\d+$/.test(h));
const m=$("#cm");if(m)m.scrollTop=m.scrollHeight;const f=$("#chat-image");if(f)f.onchange=e=>{const file=e.target.files[0];e.target.value="";chatSendImage(file)};const i=$("#ci");if(i){i.value=old;i.focus();i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();chatSend()}}}}

/* ---------- TRẠNG THÁI THỢ: Đang rảnh / Đang nhận việc ---------- */
const badge=w=>((w.serviceModes||[]).includes("service_247")?(w.busy||(w.active&&w.active.length)):w.busy)?'<span class="tag" style="color:var(--ac);border-color:var(--ac)">🟠 Đang nhận việc</span>':'<span class="tag" style="color:#2a9d4a;border-color:#2a9d4a">🟢 Đang rảnh</span>';

const hasWork=(wId,jId)=>((wid(wId)||{}).active||[]).some(a=>a.jobId===jId);
function ensureConv(oe,on,wId){DB.convs=DB.convs||[];let c=DB.convs.find(x=>x.owner===oe&&x.worker===wId);if(!c){c={id:"c"+Date.now(),owner:oe,ownerName:on,worker:wId,workerName:wid(wId).name,msgs:[],seen:{}};DB.convs.push(c)}return c}

/* ---------- TỈNH/THÀNH (34 đơn vị sau sáp nhập 2025) + Ô NHẬP TIỀN ---------- */
const PROV=[["Hà Nội"],["Hồ Chí Minh","TP.HCM|TP HCM|HCM|Sài Gòn|Bà Rịa - Vũng Tàu|Bình Dương"],["Hải Phòng","Hải Dương"],["Đà Nẵng","Quảng Nam"],["Cần Thơ","Sóc Trăng|Hậu Giang"],["Huế"],
["Tuyên Quang","Hà Giang"],["Lào Cai","Yên Bái"],["Thái Nguyên","Bắc Kạn"],["Phú Thọ","Vĩnh Phúc|Hòa Bình"],["Bắc Ninh","Bắc Giang"],["Hưng Yên","Thái Bình"],["Ninh Bình","Hà Nam|Nam Định"],["Quảng Trị","Quảng Bình"],["Quảng Ngãi","Kon Tum"],["Gia Lai","Bình Định"],["Khánh Hòa","Ninh Thuận"],["Lâm Đồng","Đắk Nông|Bình Thuận"],["Đắk Lắk","Phú Yên"],["Đồng Nai","Bình Phước"],["Tây Ninh","Long An"],["Vĩnh Long","Bến Tre|Trà Vinh"],["Đồng Tháp","Tiền Giang"],["Cà Mau","Bạc Liêu"],["An Giang","Kiên Giang"],
["Cao Bằng"],["Lạng Sơn"],["Quảng Ninh"],["Điện Biên"],["Lai Châu"],["Sơn La"],["Thanh Hóa"],["Nghệ An"],["Hà Tĩnh"]];
const cityKey=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/đ/g,"d").replace(/^(tinh|thanh pho|province of|province|city of|city)\s+/i,"").replace(/[.,]/g," ").replace(/\s+/g," ").trim();
const normCity=v=>{const k=cityKey(v),p=PROV.find(([n,o])=>[n,...String(o||"").split("|")].some(x=>cityKey(x)===k));return p?p[0]:v},cityOk=v=>PROV.some(p=>p[0]===v);
const cityInp=(id,val)=>`<div class="city-picker"><input id="${id}" autocomplete="off" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-options" placeholder="Chọn hoặc gõ để tìm tỉnh/thành" value="${esc(normCity(val||""))}"><div class="cbl city-options" id="${id}-options" role="listbox" hidden></div></div>`;
function cityPickerInit(id){const input=document.getElementById(id),list=document.getElementById(id+"-options");if(!input||!list)return;const draw=()=>{if(input.readOnly)return;const query=input.value.trim(),rows=PROV.filter(([name,aliases])=>!query||kwMatch(name+" "+String(aliases||"").replace(/\|/g," "),query));list.innerHTML=rows.map(([name,aliases])=>`<button type="button" class="cbi" role="option" aria-selected="${normCity(input.value)===name}" data-city="${esc(name)}"><b>${esc(name)}</b>${aliases?`<small>Gồm ${esc(aliases.split("|").join(", "))}</small>`:""}</button>`).join("")||'<div class="cbi city-empty">Không tìm thấy tỉnh/thành</div>';list.hidden=false;input.setAttribute("aria-expanded","true")};const close=()=>{list.hidden=true;input.setAttribute("aria-expanded","false")};input.addEventListener("focus",draw);input.addEventListener("input",draw);input.addEventListener("keydown",e=>{if(e.key==="Escape"){close();return}if(e.key==="Enter"&&!list.hidden){const first=list.querySelector("[data-city]");if(first){e.preventDefault();input.value=first.dataset.city;close()}}});input.addEventListener("blur",()=>setTimeout(close,140));list.addEventListener("mousedown",e=>e.preventDefault());list.addEventListener("click",e=>{const option=e.target.closest("[data-city]");if(!option)return;input.value=option.dataset.city;input.dispatchEvent(new Event("change",{bubbles:true}));close()})}
async function cityFromCoordinates(lat,lng){
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return "";
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8000);
  try{
    const url=new URL("https://api.bigdatacloud.net/data/reverse-geocode-client");
    url.searchParams.set("latitude",lat);url.searchParams.set("longitude",lng);url.searchParams.set("localityLanguage","vi");
    const response=await fetch(url,{mode:"cors",signal:controller.signal});
    if(!response.ok)return "";
    const d=await response.json();
    if(d.countryCode&&d.countryCode.toUpperCase()!=="VN")return "";
    const areas=(d.localityInfo?.administrative||[]).filter(x=>x&&Number(x.adminLevel)===4).map(x=>x.name);
    for(const value of [d.principalSubdivision,...areas,d.city]){
      const city=normCity(value);if(cityOk(city))return city;
    }
  }catch{}finally{clearTimeout(timer)}
  return "";
}
const provSel=()=>'<option value="">Tất cả tỉnh/thành</option>'+PROV.map(p=>`<option>${p[0]}</option>`).join("");
const dots=s=>String(s).replace(/\D/g,"").replace(/\B(?=(\d{3})+(?!\d))/g,".");
const moneyInp=(id,val,ph)=>`<div class="mi"><input id="${id}" inputmode="numeric" autocomplete="off" placeholder="${ph||"VD: 600.000"}" value="${dots(val||"")}" oninput="this.value=dots(this.value)"><span>đ/công</span></div>`;
const moneyVal=id=>{const d=dots((document.getElementById(id)||{}).value||"");return d?d+"đ/công":""};
const fld=(l,h)=>`<label class="fl"><span>${l}</span>${h}</label>`;

/* ---------- DANH SÁCH KỸ NĂNG THEO NGÀNH ---------- */
const SKILLS={
"Thợ cơ khí":["Hàn TIG","Hàn MIG/MAG","Hàn que","Hàn nhôm","Hàn ống/đường ống","Tiện","Phay","Bào","Mài","Gia công CNC","Gia công inox","Gia công sắt thép","Cắt laser/plasma","Chấn gấp tôn","Làm khung thép/mái che","Cửa sắt/cổng/hàng rào","Lan can/cầu thang sắt","Đọc bản vẽ cơ khí","Bảo trì máy","Sửa chữa máy công nghiệp","Sửa động cơ/hộp số","Thủy lực – khí nén","Lắp đặt dây chuyền","Sửa chữa ô tô","Sửa chữa xe máy","Lắp đặt cân/băng tải"],
"Thợ điện":["Điện dân dụng","Điện công nghiệp","Đi dây âm tường","Điện 3 pha","Tủ điện","Lắp tủ phân phối","Điện chiếu sáng","Điện mặt trời","Camera","Mạng LAN/Wifi","Điện nhẹ","Chống sét – tiếp địa","Báo cháy – PCCC","Điều hòa – điện lạnh","Máy phát điện","Bơm nước – động cơ điện","PLC/tự động hóa","Sửa thiết bị điện","Lắp thang máy","Đọc bản vẽ điện","Đấu nối trạm biến áp","Đo kiểm – nghiệm thu điện"],
"Kỹ sư công trình":["Giám sát","Bóc tách KL","Kết cấu","Thiết kế kiến trúc","Dự toán","Quản lý dự án","An toàn lao động","Nghiệm thu – hoàn công","Khảo sát địa chất","Thi công móng/cọc","Bê tông cốt thép","Xây dựng dân dụng","Nhà xưởng – kết cấu thép","Cầu đường","Cấp thoát nước","Hệ thống MEP","AutoCAD","Revit","SAP2000/ETABS","Xin phép xây dựng","Cải tạo – sửa chữa nhà","Chống thấm"],
"May mặc":["May công nghiệp","May thời trang","May mẫu","Thiết kế rập","Ra rập – nhảy size","Cắt vải","Trải vải – giác sơ đồ","Vận hành máy 1 kim","Máy 2 kim","Máy vắt sổ","Máy kansai/viền","Thùa khuy – đính nút","Thêu vi tính","In áo","KCS – kiểm hàng","Ủi – hoàn thiện","Đóng gói sản phẩm","Sửa máy may công nghiệp","Kỹ thuật chuyền may","Chuyền trưởng","Quản lý chuyền/xưởng may"]};
const skillTags=(a,n)=>a.length?a.slice(0,n).map(s=>`<span class="tag">${esc(s)}</span>`).join("")+(a.length>n?`<span class="tag">+${a.length-n}</span>`:""):'<span class="tag">Chưa cập nhật kỹ năng</span>';

/* ---------- HỒ SƠ NĂNG LỰC KIỂU CV (kinh nghiệm, học vấn, chứng chỉ, giải thưởng, người tham chiếu) ---------- */
const SEC=[
{k:"work",t:"Kinh nghiệm làm việc",add:"+ Thêm kinh nghiệm",f:[["co","Công ty / Công trình / Nơi làm việc"],["role","Vị trí / Công việc đảm nhận"],["from","Từ (VD: 03/2020)","h"],["to","Đến (bỏ trống nếu đang làm)","h"],["desc","Mô tả công việc, thành tích","a"]]},
{k:"edu",t:"Học vấn & đào tạo",add:"+ Thêm trường/khoá học",f:[["school","Trường / Trung tâm đào tạo"],["major","Ngành / Chuyên môn"],["from","Từ năm","h"],["to","Đến năm","h"]]},
{k:"cert",t:"Chứng chỉ & bằng cấp",add:"+ Thêm chứng chỉ",f:[["name","Tên chứng chỉ (VD: Chứng chỉ an toàn điện, Hàn 3G)"],["year","Năm cấp","h"],["by","Nơi cấp","h"]]},
{k:"award",t:"Danh hiệu & giải thưởng",add:"+ Thêm giải thưởng",f:[["year","Năm","h"],["text","Danh hiệu / giải thưởng"]]},
{k:"ref",t:"Người tham chiếu",add:"+ Thêm người tham chiếu",f:[["name","Họ tên"],["role","Chức vụ / Công ty"],["phone","Số điện thoại"]]}];
const fh=(l,h)=>`<label class="fl h"><span>${l}</span>${h}</label>`;
const avh=(w,st)=>w.photo?`<div class="av" style="${st||""};background:url(${w.photo}) center top/cover;color:transparent">${ini(w.name)}</div>`:`<div class="av" style="${st||""}">${ini(w.name)}</div>`;
const shrinkSq=(src,n,cb)=>{const i=new Image();i.onload=()=>{const s=Math.min(i.width,i.height),c=document.createElement("canvas");c.width=c.height=n;c.getContext("2d").drawImage(i,(i.width-s)/2,(i.height-s)/2,s,s,0,0,n,n);cb(c.toDataURL("image/jpeg",.85))};i.src=src};
function itemHtml(k,it,ph){const e=x=>esc(it[x]||""),per=it.from||it.to?`<div class="mu">${e("from")} – ${it.to?e("to"):"Hiện tại"}</div>`:"";
if(k==="work")return`<div class="it"><b>${e("co")}</b>${it.role?" – "+e("role"):""}${per}${it.desc?`<div class="pre">${e("desc")}</div>`:""}</div>`;
if(k==="edu")return`<div class="it"><b>${e("school")}</b>${it.major?`<div>${e("major")}</div>`:""}${per}</div>`;
if(k==="cert")return`<div class="it"><b>${e("name")}</b><div class="mu">${[e("year"),e("by")].filter(Boolean).join(" · ")}</div></div>`;
if(k==="award")return`<div class="it"><b>${e("year")}</b> ${e("text")}</div>`;
return`<div class="it"><b>${e("name")}</b>${it.role?" · "+e("role"):""}${ph&&it.phone?`<div class="mu">📞 ${e("phone")}</div>`:""}</div>`}
function cvView(w,own){const has=SEC.some(s=>(w[s.k]||[]).length),ph=own||w.pub,
ct=[w.gender,w.byear?"Sinh năm "+w.byear:"",w.pub&&w.cmail?"✉️ "+w.cmail:""].filter(Boolean).map(esc).join(" · ");
if(!has&&!ct)return own?'<div class="card mu" style="margin-top:12px">Hồ sơ chi tiết còn trống. Bấm "Sửa thông tin" để thêm kinh nghiệm, học vấn, chứng chỉ… giúp chủ dự án tin tưởng bạn hơn.</div>':"";
return`<div class="cv" style="margin-top:12px"><div class="cvh"><b style="font-size:17px">Hồ sơ năng lực</b></div><div class="cvb" style="padding-bottom:18px">${ct||!w.pub?`<div>${ct}${w.pub?"":` <span class="mu">${ct?"· ":""}🔒 Liên hệ qua tin nhắn trên Tìm thợ</span>`}</div>`:""}${SEC.map(s=>(w[s.k]||[]).length?`<div class="cvs"><h3>${s.t}</h3>${w[s.k].map(it=>itemHtml(s.k,it,ph)).join("")}</div>`:"").join("")}</div></div>`}

/* ---------- TRANG HỒ SƠ KHỔ DỌC (dùng cho Gian hàng của tôi và khi chủ xem hồ sơ thợ) ---------- */
function cvPage(w,o){o=o||{};const own=o.own,has=SEC.some(s=>(w[s.k]||[]).length),ph=own||w.pub,
ct=[(w.serviceModes||[]).includes("service_247")?"Thợ dịch vụ 24/7":"",w.gender,w.byear?"Sinh năm "+w.byear:"",w.pub&&w.cmail?"✉️ "+w.cmail:""].filter(Boolean).map(esc).join(" · "),lock=!w.pub&&!own,phoneNote=own?"":"📞 Số điện thoại được ẩn khỏi hồ sơ; bấm Gọi để mở trình gọi điện.";
return`<div class="cv"><div class="cvh cvp"><div class="pf" onclick="zoomImg(this)" title="Bấm để xem ảnh lớn">${w.photo?`<img src="${w.photo}" alt="">`:ini(w.name)}</div><div style="flex:1;min-width:0"><div style="font-size:22px;font-weight:800;line-height:1.25">${esc(w.name)}</div><div>${ICON[w.cat]} ${w.cat}</div><div>📍 ${esc(normCity(w.city))} · ${w.exp} năm kinh nghiệm</div><div style="margin-top:2px">★ <b>${avg(w).toFixed(1)}</b> (${w.reviews.length} đánh giá)</div></div></div>
<div class="cvb"><div class="bd"><div><b style="font-size:19px">${rateTxt(w)}</b> ${badge(w)}</div><span>${o.act||""}</span></div>${o.top||""}${own&&!w.photo?'<div class="mu">📷 Hãy thêm ảnh chân dung rõ mặt (bấm Sửa thông tin) để chủ dự án tin tưởng hơn.</div>':""}${ct||lock||phoneNote?`<div class="mu">${ct}${ct?" · ":""}${phoneNote}${lock?" · Liên hệ qua tin nhắn Tìm thợ":""}</div>`:""}
<div class="cvs"><h3>Kỹ năng &amp; việc có thể nhận</h3><div>${skillTags([...(w.skills||[]),...(w.serviceSkills||[]),...(w.serviceTasks||[])],99)}</div></div>${w.bio?`<div class="cvs"><h3>Giới thiệu</h3><div class="pre">${esc(w.bio)}</div></div>`:""}
${SEC.map(s=>(w[s.k]||[]).length?`<div class="cvs"><h3>${s.t}</h3>${w[s.k].map(it=>itemHtml(s.k,it,ph)).join("")}</div>`:"").join("")}${own&&!has?'<div class="mu">Hồ sơ chi tiết còn trống. Bấm "Sửa thông tin" để thêm kinh nghiệm, học vấn, chứng chỉ… giúp chủ dự án tin tưởng bạn hơn.</div>':""}
${albSec(w,own)}<div class="cvs" style="padding-bottom:12px"><h3>Đánh giá (${w.reviews.length})</h3>${o.rev||""}${revs(w)}</div></div></div>`}

/* ---------- ẢNH CHÂN DUNG LỚN ---------- */
const shrinkPortrait=(src,W,H,cb)=>{const i=new Image();i.onload=()=>{const r=W/H;let cw=i.width,ch=i.height;if(cw/ch>r)cw=ch*r;else ch=cw/r;const c=document.createElement("canvas");c.width=W;c.height=H;c.getContext("2d").drawImage(i,(i.width-cw)/2,(i.height-ch)*0.2,cw,ch,0,0,W,H);cb(c.toDataURL("image/jpeg",.85))};i.src=src};
const cph=w=>`<div class="cph">${w.photo?`<img src="${w.photo}" alt="">`:`<span>${ini(w.name)}</span>`}</div>`;
function zoomImg(el){const i=el.querySelector("img");if(!i)return;const d=document.createElement("div");d.className="zm";d.innerHTML=`<img src="${i.src}" alt="">`;d.onclick=()=>d.remove();document.body.appendChild(d)}

/* ---------- THƯ MỤC CÔNG TRÌNH (mỗi công trình nhiều ảnh, mỗi ảnh có ghi chú) ---------- */
const fmtMY=s=>/^\d{1,2}\/\d{4}$/.test(s)?"Tháng "+s:s;
const ROLES=["Tôi tự làm toàn bộ","Tôi làm một phần công việc","Tôi làm trong tổ đội / giám sát"];
const albumsOf=w=>(w.albums||[]).concat(w.gallery&&w.gallery.length?[{id:"legacy",title:"Ảnh công trình",desc:"",photos:w.gallery.map(g=>({src:g.src,e:g.e,note:g.t}))}]:[]);
const phTile=p=>p&&p.src?`<img src="${esc(p.src)}" alt="">`:`<span style="font-size:34px">${esc((p&&p.e)||"🖼️")}</span>`;
const shrinkMax=(src,n,cb)=>{const i=new Image();i.onload=()=>{const r=Math.min(1,n/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*r);c.height=Math.round(i.height*r);c.getContext("2d").drawImage(i,0,0,c.width,c.height);cb(c.toDataURL("image/jpeg",.78))};i.src=src};
function migrateGallery(w){if(w.gallery&&w.gallery.some(g=>g.src)){w.albums=w.albums||[];w.albums.push({id:"a"+Date.now(),title:"Ảnh công trình",place:"",year:"",role:ROLES[0],desc:"",photos:w.gallery.filter(g=>g.src).map(g=>({src:g.src,note:g.t==="Công trình mới"?"":g.t}))});w.gallery=w.gallery.filter(g=>!g.src);save()}}
function albumCard(w,a,own){const c=a.photos.find(p=>p.src)||a.photos[0]||{};
return`<div class="acd" data-open-album="${esc(a.id)}" data-worker-id="${Number(w.id)}" role="button" tabindex="0"><div class="pt" style="${c.src?"":"background:"+GR[0]}">${phTile(c)}</div><div class="atx"><b>📁 ${esc(a.title)}</b><div class="am-c">${[a.place&&"📍 "+esc(normCity(a.place)),a.year&&"🕒 "+esc(a.year)].filter(Boolean).join(" · ")}</div><div class="mu">📁 ${a.photos.length} ảnh</div>${own&&a.id!=="legacy"?`<div class="ab"><button class="btn g" data-album-edit="${esc(a.id)}">✏️ Sửa</button><button class="btn g" data-album-delete="${esc(a.id)}">🗑</button></div>`:""}</div></div>`}
document.addEventListener("click",e=>{const edit=e.target.closest("[data-album-edit]"),del=e.target.closest("[data-album-delete]"),photo=e.target.closest("[data-open-photo]"),card=e.target.closest("[data-open-album]");if(edit){e.stopPropagation();albumEdit(edit.dataset.albumEdit)}else if(del){e.stopPropagation();albumDel(del.dataset.albumDelete)}else if(photo){openPhoto(Number(photo.dataset.workerId),photo.dataset.openPhoto,Number(photo.dataset.photoIndex))}else if(card){openAlbum(Number(card.dataset.workerId),card.dataset.openAlbum)}});
document.addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const card=e.target.closest&&e.target.closest("[data-open-album]");if(card){e.preventDefault();openAlbum(Number(card.dataset.workerId),card.dataset.openAlbum)}});
function albSec(w,own){const al=albumsOf(w);return`<div class="cvs"><h3>Công trình đã làm (${al.length})</h3>${own?'<div class="mu" style="margin-bottom:8px">💡 Mỗi công trình là một thư mục chứa nhiều ảnh. Hãy ghi chú thật cho từng ảnh (bạn làm phần nào, bao lâu, làm cùng ai) để chủ dự án tin tưởng.</div>':""}${al.length?`<div class="agr2">${al.map(a=>albumCard(w,a,own)).join("")}</div>`:`<div class="mu">${own?"Chưa có công trình nào.":"Thợ chưa đăng ảnh công trình."}</div>`}${own?'<div style="margin-top:10px"><button class="btn g" onclick="albumEdit(null)">+ Tạo thư mục công trình mới</button></div>':""}</div>`}
const mclose=()=>{const d=document.getElementById("mdl");if(d)d.remove()};
function openAlbum(wId,aid){const w=wid(wId),a=albumsOf(w).find(x=>x.id===aid);if(!a)return;mclose();const d=document.createElement("div");d.className="am";d.id="mdl";d.onclick=e=>{if(e.target===d)mclose()};
d.innerHTML=`<div class="amp"><div class="bd"><b style="font-size:18px">📁 ${esc(a.title)}</b><span class="x2" onclick="mclose()">✕</span></div><div class="mt">${[normCity(a.place||""),a.addr].filter(Boolean).length?`<span>📍 ${esc([normCity(a.place||""),a.addr].filter(Boolean).join(" – "))}</span>`:""}${a.year?`<span>🕒 ${esc(fmtMY(a.year))}</span>`:""}</div>${a.role?`<span class="tag">🛠️ ${esc(a.role)}</span>`:""}${a.desc?`<div class="pre" style="margin:8px 0">${esc(a.desc)}</div>`:""}<div class="agr">${a.photos.map((p,i)=>`<div><div class="pt" style="${p.src?"":"background:"+GR[i%4]}" data-open-photo="${esc(aid)}" data-worker-id="${Number(wId)}" data-photo-index="${i}" role="button" tabindex="0">${phTile(p)}</div>${p.note?`<div class="pn">${esc(p.note)}</div>`:'<div class="pn mu">Không có ghi chú</div>'}</div>`).join("")}</div></div>`;document.body.appendChild(d)}
let LB=null;
function openPhoto(wId,aid,i){const a=albumsOf(wid(wId)).find(x=>x.id===aid);if(!a)return;LB={a,i};lbDraw()}
function lbDraw(){let d=document.getElementById("lbx");if(!d){d=document.createElement("div");d.id="lbx";d.className="zm";d.onclick=e=>{if(e.target===d)lbClose()};document.body.appendChild(d)}
const p=LB.a.photos[LB.i],n=LB.a.photos.length;
d.innerHTML=`<div class="lbw">${p.src?`<img src="${esc(p.src)}" alt="">`:`<div class="pt" style="font-size:80px;background:${GR[0]};width:60vw;max-width:420px">${esc(p.e||"🖼️")}</div>`}<div class="lbc"><b>${esc(LB.a.title)}</b> · ${LB.i+1}/${n}<div>${p.note?esc(p.note):'<span style="opacity:.7">Không có ghi chú</span>'}</div></div>${n>1?'<button class="lbn l" onclick="lbGo(-1)">‹</button><button class="lbn r" onclick="lbGo(1)">›</button>':""}<button class="lbn x" onclick="lbClose()">✕</button></div>`}
const lbGo=s=>{LB.i=(LB.i+s+LB.a.photos.length)%LB.a.photos.length;lbDraw()},lbClose=()=>{const d=document.getElementById("lbx");if(d)d.remove();LB=null};
addEventListener("keydown",e=>{if(!LB)return;if(e.key==="Escape")lbClose();if(e.key==="ArrowRight")lbGo(1);if(e.key==="ArrowLeft")lbGo(-1)});
/* --- soạn thư mục (chỉ thợ) --- */
let AE=null;
function albumEdit(id){const a=id&&(myShop().albums||[]).find(x=>x.id===id);AE=a?JSON.parse(JSON.stringify(a)):{id:null,title:"",place:"",year:"",role:ROLES[0],desc:"",photos:[]};aeDraw()}
function aeSync(){if(!$("#ae-t"))return;AE.title=$("#ae-t").value;AE.place=$("#ae-p").value;AE.addr=$("#ae-a").value;{const m=$("#ae-m").value,y=$("#ae-yy").value;AE.year=y?(m?m+"/"+y:y):""}AE.role=$("#ae-r").value;AE.desc=$("#ae-d").value;AE.photos.forEach((p,i)=>{const n=$("#ae-n"+i);if(n)p.note=n.value})}
function aeDraw(){let d=document.getElementById("mdl");const old=d&&d.querySelector(".amp"),sc=old?old.scrollTop:0;if(!d){d=document.createElement("div");d.id="mdl";d.className="am";document.body.appendChild(d)}
const pl=normCity(AE.place||""),ps=PROV.map(p=>`<option${p[0]===pl?" selected":""}>${p[0]}</option>`).join("")+(AE.place&&!cityOk(pl)?`<option selected>${esc(AE.place)}</option>`:""),tm=/^(\d{1,2})\/(\d{4})$/.exec(AE.year||"")||[],mm=tm[1]?tm[1].padStart(2,"0"):"",yy=tm[2]||(/^\d{4}$/.test(AE.year||"")?AE.year:""),Y=new Date().getFullYear(),mo=Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0")).map(m=>`<option value="${m}"${m===mm?" selected":""}>Tháng ${m}</option>`).join(""),ys=Array.from({length:Y-1989},(_,i)=>Y-i).map(y=>`<option${String(y)===yy?" selected":""}>${y}</option>`).join("");
d.innerHTML=`<div class="amp"><div class="bd"><b style="font-size:18px">${AE.id?"Sửa":"Tạo"} thư mục công trình</b><span class="x2" onclick="aeClose()">✕</span></div><div class="f">${fld("Tên công trình",`<input id="ae-t" placeholder="VD: Nhà xưởng An Phát – Bình Dương" value="${esc(AE.title)}">`)}${fld("Tỉnh/thành phố làm công trình",`<select id="ae-p"><option value="">— Chọn tỉnh/thành —</option>${ps}</select>`)}${fld("Địa chỉ cụ thể (tuỳ chọn)",`<input id="ae-a" placeholder="VD: KCN Long Thành, xã/phường…" value="${esc(AE.addr||"")}">`)}<div class="fl"><span>Thời gian thực hiện</span><div class="g2"><select id="ae-m"><option value="">Tháng</option>${mo}</select><select id="ae-yy"><option value="">Năm</option>${ys}</select></div></div>${fld("Vai trò của bạn trong công trình",`<select id="ae-r">${ROLES.map(r=>`<option${r===AE.role?" selected":""}>${r}</option>`).join("")}</select>`)}${fld("Mô tả công việc bạn đã làm",`<textarea id="ae-d">${esc(AE.desc)}</textarea>`)}
<div class="fl"><span>Ảnh trong thư mục (${AE.photos.length}/12) – ghi chú thật cho từng ảnh</span></div>${AE.photos.map((p,i)=>`<div class="pe"><div class="pt">${phTile(p)}</div><div><textarea id="ae-n${i}" placeholder="Ghi chú thật: chụp khi nào, bạn làm phần nào, làm bao lâu, làm cùng ai…">${esc(p.note||"")}</textarea><button class="btn g" style="padding:3px 10px;font-size:13px" onclick="aeDel(${i})">🗑 Xoá ảnh</button></div></div>`).join("")}${AE.photos.length<12?'<label class="btn g" style="text-align:center">+ Thêm ảnh (chọn được nhiều ảnh)<input type="file" accept="image/*" multiple id="ae-f" hidden></label>':""}<div class="err" id="ae-e"></div><div style="display:flex;gap:8px"><button class="btn" onclick="aeSave()">Lưu thư mục</button><button class="btn g" onclick="aeClose()">Huỷ</button></div></div></div>`;
const nw=d.querySelector(".amp");if(nw)nw.scrollTop=sc;const f=$("#ae-f");
if(f)f.onchange=e=>{aeSync();const fs=[...e.target.files].slice(0,12-AE.photos.length);let n=fs.length;fs.forEach(x=>rd(x,u=>shrinkMax(u,900,p=>{AE.photos.push({src:p,note:""});if(--n===0)aeDraw()})))}}
const aeClose=()=>{AE=null;mclose()};
function aeDel(i){aeSync();AE.photos.splice(i,1);aeDraw()}
function aeSave(){aeSync();const err=t=>$("#ae-e").textContent=t;if(!AE.title.trim())return err("Hãy nhập tên công trình.");if(!AE.photos.length)return err("Hãy thêm ít nhất 1 ảnh.");
DB=load("tv_db")||DB;const me=myShop();me.albums=me.albums||[];const a={...AE,id:AE.id||"a"+nid(),title:AE.title.trim()},i=me.albums.findIndex(x=>x.id===a.id);if(i<0)me.albums.unshift(a);else me.albums[i]=a;save();aeClose();if(typeof vShop==="function")vShop()}
function albumDel(id){if(!confirm("Xoá thư mục công trình này và toàn bộ ảnh bên trong?"))return;DB=load("tv_db")||DB;const me=myShop();me.albums=(me.albums||[]).filter(x=>x.id!==id);save();if(typeof vShop==="function")vShop()}

/* ---------- HIỂN THỊ GIÁ: giá báo sẵn + lương thỏa thuận ---------- */
const rateTxt=w=>(w.rate?esc(w.rate):"")+(w.negot?(w.rate?' <span class="tag" style="border-color:var(--ac);color:var(--ac)">🤝 Thỏa thuận</span>':"Lương thỏa thuận"):"");

/* ---------- TÌM KIẾM KHÔNG PHÂN BIỆT HOA/THƯỜNG, KHÔNG CẦN DẤU + Ô CHỌN GÕ ĐỂ LỌC ---------- */
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/\s+/g," ").trim();
const kwMatch=(text,q)=>{const t=norm(text);return norm(q).split(" ").filter(Boolean).every(k=>t.includes(k))};
const provAlias=n=>{const o=(PROV.find(p=>p[0]===n)||[])[1];return o?"gồm "+o.split("|").join(", "):""};
function comboInit(id,items,val,ph,onpick,alias){const box=document.querySelector("#"+id);if(!box)return;alias=alias||(()=>"");
box.innerHTML=`<input type="text" autocomplete="off" placeholder="${esc(ph)}" value="${esc(val||"")}"><span class="cbx"${val?"":" hidden"}>✕</span><div class="cbl" hidden></div>`;
const inp=box.querySelector("input"),lst=box.querySelector(".cbl"),x=box.querySelector(".cbx");let cur=val||"";
const match=q=>items.filter(s=>kwMatch(s+" "+alias(s),q));
const show=()=>{const q=inp.value===cur?"":inp.value,m=match(q);lst.innerHTML=m.map(s=>`<div class="cbi${s===cur?" on":""}" data-v="${esc(s)}">${esc(s)}${alias(s)?`<small>${esc(alias(s))}</small>`:""}</div>`).join("")||'<div class="cbi" style="color:var(--mu)">Không có kết quả</div>';lst.hidden=false};
const pick=v=>{cur=v;inp.value=v;lst.hidden=true;x.hidden=!v;onpick(v)};
inp.onfocus=()=>{inp.select();show()};inp.oninput=()=>{show();x.hidden=!inp.value};
lst.onmousedown=e=>e.preventDefault();
lst.onclick=e=>{const it=e.target.closest(".cbi");if(it&&it.dataset.v!==undefined)pick(it.dataset.v)};
x.onmousedown=e=>e.preventDefault();x.onclick=()=>pick("");
inp.onblur=()=>{lst.hidden=true;const t=inp.value.trim();if(!t){if(cur)pick("");return}if(t===cur)return;const m=match(t),ex=items.find(s=>norm(s)===norm(t))||(m.length===1?m[0]:null);if(ex)pick(ex);else inp.value=cur};
inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();const f=lst.querySelector(".cbi[data-v]");if(f)pick(f.dataset.v);inp.blur()}if(e.key==="Escape")inp.blur()}}

/* ---------- PWA: cài lên màn hình chính, dùng được khi mất mạng (không chạy trong app Capacitor) ---------- */
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol)&&!window.Capacitor)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
/* ---------- ẢNH DỰ ÁN ---------- */
const jobPh=j=>(j.photos&&j.photos.length)?`<div class="gal" style="margin:8px 0;grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">${j.photos.map(p=>`<div class="ph" style="cursor:zoom-in" onclick="zoomImg(this)"><img src="${esc(p)}" alt="" loading="lazy"></div>`).join("")}</div>`:"";
/* ---------- ĐỊA CHỈ DỰ ÁN + GOOGLE MAPS ---------- */
const jAddr=j=>{const c=normCity(j.city||""),a=String(j.addr||"").trim();return a?(c&&!norm(a).includes(norm(c))?a+", "+c:a):c};
const mapUrl=j=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(jAddr(j));

/* ---------- CHỢ VẬT LIỆU XÂY DỰNG ---------- */
const SHOPCATS=["Sắt thép","Xi măng, gạch, cát đá","Sơn và chống thấm","Thiết bị vệ sinh","Điện, dây cáp","Ống nước, phụ kiện","Gỗ, nội thất","Kính, nhôm","Vật liệu khác"];
const SICON={"Sắt thép":"🔩","Xi măng, gạch, cát đá":"🧱","Sơn và chống thấm":"🎨","Thiết bị vệ sinh":"🚽","Điện, dây cáp":"🔌","Ống nước, phụ kiện":"🚰","Gỗ, nội thất":"🪵","Kính, nhôm":"🪟","Vật liệu khác":"📦"};
const shopCatOpts=a=>(a?'<option value="">Tất cả loại vật liệu</option>':"")+SHOPCATS.map(c=>`<option>${c}</option>`).join("");
const shopPhotos=w=>(((w.albums||[])[0]||{}).photos||[]).map(p=>p.src).filter(Boolean);
const telHref=p=>"tel:"+String(p||"").replace(/[^\d+]/g,"");
const CALL_PHONES=Object.create(null);
async function callWorker(id,source="profile"){try{let phone=CALL_PHONES[id];if(!phone){const d=await api("worker_call",{worker:Number(id)});phone=String(d.phone||"");if(telHref(phone)==="tel:")throw new Error("Thợ chưa có số điện thoại hợp lệ.");CALL_PHONES[id]=phone}const box=document.getElementById(source==="chat"?"chat-worker-phone-"+id:"worker-phone-"+id),copy=document.getElementById(source==="chat"?"chat-worker-phone-copy-"+id:"worker-phone-copy-"+id);if(box)box.innerHTML=`Số liên hệ: <a href="${esc(telHref(phone))}">${esc(phone)}</a> · Có thể dùng số này để tìm thợ trên Zalo.`;if(copy)copy.hidden=false;location.href=telHref(phone)}catch(e){alert(e.message||"Không gọi được. Hãy thử lại.")}}
function callContact(id){const contact=wid(id);if(contact&&contact.kind==="shop"){const phone=String(contact.phone||"");if(telHref(phone)==="tel:"){alert("Nhà phân phối chưa cập nhật số điện thoại.");return}location.href=telHref(phone);return}callWorker(id,"chat")}
async function copyWorkerPhone(id){const phone=CALL_PHONES[id];if(!phone)return;try{await navigator.clipboard.writeText(phone);alert("Đã sao chép số điện thoại.")}catch{alert("Nhấn giữ số điện thoại để sao chép sang Zalo.")}}
const shopCard=(w,o={})=>{const ph=shopPhotos(w).slice(0,4),products=(w.skills||[]).slice(0,3);
return`<div class="card sc"><div class="shop-head" style="display:flex;flex-flow:row nowrap;align-items:flex-start;gap:12px;width:100%"><div class="jl big" style="flex:0 0 68px;width:68px;height:68px;${w.photo?`background-image:url('${esc(w.photo)}')`:""}">${w.photo?"":ini(w.name)}</div><div class="jm" style="flex:1 1 0%;min-width:0;width:calc(100% - 80px);overflow:hidden"><div class="jt shop-title" title="${esc(w.name)}">${esc(w.name)}</div><div class="jo" style="white-space:normal;margin-top:4px">${SICON[w.cat]||"📦"} ${esc(w.cat)}</div>${o.near?'<div style="margin-top:6px"><span class="tag" style="color:#2a9d4a;border-color:#2a9d4a">📍 Gần dự án của bạn</span></div>':""}</div></div>
<div class="shop-products"><b>🛍️ Sản phẩm chính</b><div>${products.length?products.map(x=>`<span class="tag">${esc(x)}</span>`).join(""):'<span class="mu">Chưa cập nhật</span>'}${(w.skills||[]).length>3?`<span class="tag">+${w.skills.length-3} mặt hàng</span>`:""}</div></div>
${w.bio?`<p class="sb">${esc(w.bio)}</p>`:""}${ph.length?`<div class="gal" style="margin-top:8px;grid-template-columns:repeat(auto-fill,minmax(88px,1fr))">${ph.map(s=>`<div class="ph" style="cursor:zoom-in" onclick="zoomImg(this)"><img src="${esc(s)}" alt="" loading="lazy"></div>`).join("")}</div>`:""}
<div class="sl shop-contact"><div><b>Địa chỉ:</b> ${esc(jAddr(w))}${w.addr?` <a href="${esc(mapUrl(w))}" target="_blank" rel="noopener">(Xem bản đồ)</a>`:""}</div><div><b>Điện thoại:</b> ${w.phone?`<a href="${esc(telHref(w.phone))}">${esc(w.phone)}</a>`:"—"}</div></div>${o.act||""}</div>`};

/* ---------- TRANG CÁ NHÂN / TÀI KHOẢN (bấm vào ảnh ở góc phải trên cùng) ---------- */
function vAccount(){const biz=S.role==="biz",a=myAvatar(),rl={biz:"Chủ doanh nghiệp / Người thuê",tho:"Thợ dịch vụ 24/7",sup:"Nhà phân phối"}[S.role]||"",me=myShop(),convs=myConvs().length,workCount=biz?DB.workers.filter(w=>(w.serviceModes||[]).includes("service_247")).length:(S.role==="tho"||S.role==="sup")?(me?.active||[]).length:DB.jobs.filter(j=>!j.chosen).length,profileHref=biz?"#tho":"#gianhang",profileLabel=biz?"Tìm thợ dịch vụ 24/7":S.role==="sup"?"Quản lý gian hàng":"Cập nhật hồ sơ và vị trí",activityHref=biz||S.role==="sup"?"#tho":"#gianhang",activityLabel=biz?"Tìm thợ gần bạn":S.role==="sup"?"Tìm thợ dịch vụ":"Hồ sơ và vị trí",workLabel=biz?"Hồ sơ thợ dịch vụ":S.role==="sup"?"Đơn thuê thợ":"Đơn đang nhận";
$("#app").innerHTML=`<div class="acc account-app"><h1>Cá nhân</h1>
<section class="account-hero"><div class="acch">${biz?'<label class="avu" title="Đổi logo công ty">':'<div class="avu">'}<span id="acav" style="display:contents">${a?`<img src="${esc(a)}" alt="">`:ini(S.name)}</span>${biz?'<input type="file" accept="image/*" id="lgo" hidden></label>':"</div>"}<div class="account-identity"><h2>${esc(S.name)}</h2><span class="account-role">${rl}</span><p>${biz?"Tìm thợ dịch vụ 24/7 gần bạn và trao đổi trực tiếp.":S.role==="tho"?"Cập nhật vị trí hoạt động và hồ sơ; chờ tin nhắn, thông báo từ khách thuê.":"Quản lý gian hàng, tìm thợ và mua vật liệu như một khách hàng."}</p>${biz?'<small>Chạm vào logo để cập nhật hình doanh nghiệp.</small>':S.role==="sup"?'<a href="#gianhang">Cập nhật thông tin gian hàng →</a>':'<a href="#gianhang">Cập nhật ảnh, công việc và vị trí hồ sơ →</a>'}<div id="lgm" aria-live="polite"></div></div></div>
<div class="account-metrics"><div><b>${convs}</b><span>Cuộc trò chuyện</span></div><div><b>${workCount}</b><span>${workLabel}</span></div></div></section>
<h2 class="account-heading">Thông tin người dùng</h2><div class="acl account-list"><div class="arow"><span>👤 Tên hiển thị</span><b>${esc(S.name)}</b></div><div class="arow"><span>🧭 Loại tài khoản</span><b>${rl}</b></div><a class="arow" href="${profileHref}"><span>🪪 ${profileLabel}</span><span>›</span></a></div>
<h2 class="account-heading">Hoạt động</h2><div class="acl account-list"><a class="arow" href="${activityHref}"><span>${biz?"🔍":"📍"} ${activityLabel}</span><span>›</span></a><button class="arow account-row-button" type="button" onclick="chatToggle()"><span>💬 Tin nhắn</span><span>${convs} cuộc trò chuyện　›</span></button><div class="arow"><span>🔔 Thông báo tin nhắn và yêu cầu thuê</span><span class="tag">Mở chuông phía trên</span></div></div>
<h2 class="account-heading">Tài khoản và bảo mật</h2><div class="acl account-list"><button class="arow account-row-button" id="pwr" type="button"><span>🔒 Đổi mật khẩu</span><span>›</span></button><div class="f account-password" id="pwf" hidden><input id="pw0" type="password" placeholder="Mật khẩu hiện tại" autocomplete="current-password"><input id="pw1" type="password" placeholder="Mật khẩu mới (từ 6 ký tự)" autocomplete="new-password"><input id="pw2" type="password" placeholder="Nhập lại mật khẩu mới" autocomplete="new-password"><div><button class="btn" id="pws">Lưu mật khẩu</button></div><div id="pwm" aria-live="polite"></div></div><button class="arow account-row-button red" id="lgt" type="button"><span>🚪 Đăng xuất</span><span>›</span></button><button class="arow account-row-button red" id="delacct" type="button"><span>🗑️ Xóa tài khoản</span><span>›</span></button></div></div>`;
$("#lgt").onclick=()=>logout();$("#pwr").onclick=()=>{$("#pwf").hidden=!$("#pwf").hidden};
$("#delacct").onclick=async()=>{if(!confirm("Xóa vĩnh viễn tài khoản này và dữ liệu gắn với tài khoản (hồ sơ, tin nhắn, vị trí và thông báo)? Bạn sẽ được đăng xuất và không thể hoàn tác."))return;const b=$("#delacct");b.disabled=true;try{await api("delete_account");S=null;location.replace("/index.html?account_deleted=1#login")}catch(e){b.disabled=false;alert("Không xóa được tài khoản: "+viErr(e))}};
const lg=$("#lgo");if(lg)lg.onchange=e=>rd(e.target.files[0],d=>shrinkMax(d,480,s=>{const m=$("#lgm");m.style.color="var(--mu)";m.textContent="Đang lưu logo…";
enqueue(async()=>{const u=(await api("upload",{data:s})).url;await api("profile_save",{logo:u});S.logo=u;DB.jobs.forEach(j=>{if(j.by===S.email)j.byLogo=u})},true).then(()=>{$("#acav").innerHTML=`<img src="${esc(S.logo)}" alt="">`;$("#nav").innerHTML=navHtml(S.role,"taikhoan");m.style.color="#2a9d4a";m.textContent="✅ Đã lưu logo."}).catch(er=>{m.style.color="#d33";m.textContent=viErr(er)})}));
$("#pws").onclick=async()=>{const m=$("#pwm"),o=$("#pw0").value,p=$("#pw1").value,p2=$("#pw2").value;m.style.color="#d33";
if(!o){m.textContent="Nhập mật khẩu hiện tại.";return}if(p.length<6){m.textContent="Mật khẩu mới cần từ 6 ký tự.";return}if(p!==p2){m.textContent="Hai mật khẩu mới chưa giống nhau.";return}
$("#pws").disabled=true;m.style.color="var(--mu)";m.textContent="Đang lưu…";
try{await api("password_change",{old:o,pw:p});m.style.color="#2a9d4a";m.textContent="✅ Đã đổi mật khẩu. Các thiết bị khác sẽ cần đăng nhập lại.";["#pw0","#pw1","#pw2"].forEach(i=>$(i).value="")}catch(er){m.style.color="#d33";m.textContent=viErr(er)}$("#pws").disabled=false}}


// Android can show the system location-settings confirmation only through the APK.
function showLocationSettingsHelp(retry,denied=false){
  const dialog=document.createElement("dialog");
  dialog.style.cssText="width:min(420px,calc(100% - 28px));box-sizing:border-box;border:1px solid #e2d8bf;border-radius:18px;padding:22px;background:var(--card,#fff);color:var(--tx,#29271f);box-shadow:0 12px 45px #0004";
  dialog.setAttribute("aria-label","Bật vị trí");
  dialog.innerHTML='<h2 style="margin:0 0 10px">Bật vị trí</h2><p>Điện thoại có thể đang tắt vị trí hoặc trang chưa được cấp quyền. Hãy bật Vị trí và cho phép truy cập khi được hỏi.</p><div data-location-action></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button type="button" class="btn" data-retry>Thử lại</button><button type="button" class="btn g" data-close>Đóng</button></div>';
  const action=dialog.querySelector("[data-location-action]");
  const android=/Android/i.test(navigator.userAgent);
  const installed=android&&(window.matchMedia("(display-mode: standalone)").matches||window.matchMedia("(display-mode: fullscreen)").matches||document.referrer.startsWith("android-app://vn.timtho.app"));
  if(installed){
    const link=document.createElement("a");link.className="btn";link.textContent="Mở hộp bật vị trí";
    const fallback=encodeURIComponent(location.origin+"/location-help.html");
    link.href="intent://location-settings#Intent;scheme=timtho;package=vn.timtho.app;S.browser_fallback_url="+fallback+";end";
    action.append(link);
  }else{
    action.textContent="Mở cài đặt nhanh của điện thoại để bật Vị trí, rồi kiểm tra quyền vị trí của trang trong trình duyệt.";
  }
  dialog.querySelector("[data-close]").onclick=()=>dialog.close();
  dialog.querySelector("[data-retry]").onclick=()=>{dialog.close();if(typeof retry==="function")retry()};
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  document.body.append(dialog);dialog.showModal();
}


// Called from a user tap. Keep the page and its unsaved form alive while Android
// shows the system settings resolution.
let androidLocationPending=false;
function locationSettingsPending(){return androidLocationPending}
function launchAndroidLocationSettings(onReturn){
  const android=/Android/i.test(navigator.userAgent);
  const app=android&&(window.matchMedia("(display-mode: standalone)").matches||
    window.matchMedia("(display-mode: fullscreen)").matches||document.referrer.startsWith("android-app://vn.timtho.app"));
  if(!app||androidLocationPending)return false;
  androidLocationPending=true;
  let timer=0,departed=false,finished=false;
  const cleanup=()=>{
    clearTimeout(timer);window.removeEventListener("blur",leave);window.removeEventListener("focus",schedule);
    document.removeEventListener("visibilitychange",visibility);
  };
  const resume=()=>{
    if(finished||document.visibilityState==="hidden"||!document.hasFocus())return;
    finished=true;cleanup();androidLocationPending=false;
    if(typeof onReturn==="function")onReturn();
  };
  function schedule(){clearTimeout(timer);timer=setTimeout(resume,700)}
  function leave(){departed=true;clearTimeout(timer)}
  function visibility(){if(document.visibilityState==="hidden")leave();else schedule()}
  window.addEventListener("blur",leave);window.addEventListener("focus",schedule);
  document.addEventListener("visibilitychange",visibility);
  // Settings can already be enabled, in which case the native activity exits
  // without showing a dialog or changing page visibility.
  timer=setTimeout(()=>{if(!departed)resume()},2500);
  const fallback=encodeURIComponent(location.origin+"/location-help.html");
  try{location.href="intent://location-settings#Intent;scheme=timtho;package=vn.timtho.app;S.browser_fallback_url="+fallback+";end"}
  catch(e){cleanup();androidLocationPending=false;return false}
  return true;
}
