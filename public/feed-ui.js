// Bảng tin dùng chung cho khách thuê, thợ và nhà phân phối.
(() => {
  const kinds = {hire:"Tìm thợ",work:"Tìm việc",share:"Chia sẻ nghề"};
  let city = "", filter = "", items = [], next = null, generation = 0;
  try { city = localStorage.getItem("timtho_feed_city") || ""; } catch {}
  const safe = v => esc(String(v ?? ""));
  const time = t => { const n = Math.max(0, Date.now()-Number(t)); return n<60000?"Vừa xong":n<3600000?Math.floor(n/60000)+" phút trước":n<86400000?Math.floor(n/3600000)+" giờ trước":new Date(Number(t)).toLocaleDateString("vi-VN"); };
  const status = (root, message) => { const el=root.querySelector(".feed-status"); if(el)el.textContent=message; };
  const emotions={like:["👍","Thích"],love:["❤️","Yêu thích"],care:["🥰","Quan tâm"],haha:["😂","Haha"],wow:["😮","Ngạc nhiên"],sad:["😢","Buồn"],angry:["😡","Phẫn nộ"]};
  const emoji=kind=>emotions[kind]?.[0]||"👍";
  const summary=rows=>(rows||[]).filter(x=>emotions[x.kind]&&x.count>0).map(x=>emoji(x.kind)).join("");
  function updatedReaction(item,kind){
    const counts=new Map((item.reactions||[]).map(x=>[x.kind,x.count]));
    if(item.myReaction)counts.set(item.myReaction,Math.max(0,(counts.get(item.myReaction)||0)-1));
    if(kind)counts.set(kind,(counts.get(kind)||0)+1);
    item.myReaction=kind;item.reactions=[...counts].filter(([,n])=>n>0).map(([kind,count])=>({kind,count})).sort((a,b)=>b.count-a.count);
  }
  function reactionPicker(anchor,selected,choose){
    const d=document.createElement("dialog");d.className="feed-reaction-picker";d.setAttribute("aria-label","Chọn cảm xúc");
    for(const [kind,[icon,name]] of Object.entries(emotions)){const b=document.createElement("button");b.type="button";b.textContent=icon;b.title=name;b.setAttribute("aria-label",name);b.setAttribute("aria-pressed",String(kind===selected));b.onclick=()=>{d.close();choose(kind===selected?null:kind)};d.append(b)}
    document.body.append(d);const r=anchor.getBoundingClientRect();d.showModal();
    const w=d.getBoundingClientRect().width,h=d.getBoundingClientRect().height;
    d.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left))+"px";d.style.top=Math.max(8,r.top-h-7)+"px";
    d.onclose=()=>d.remove();d.onclick=e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}};
  }
  function holdReaction(button,open){
    let timer=null,held=false;
    button.addEventListener("pointerdown",()=>{held=false;timer=setTimeout(()=>{held=true;open()},500)});
    for(const name of ["pointerup","pointercancel","pointerleave"])button.addEventListener(name,()=>clearTimeout(timer));
    button.addEventListener("click",e=>{if(held){e.preventDefault();e.stopImmediatePropagation();held=false}},true);
    button.addEventListener("contextmenu",e=>{e.preventDefault();clearTimeout(timer);if(!held){held=true;open()}});
  }
  function photoViewer(photos,index){
    const d=document.createElement("dialog");d.className="feed-photo-viewer";d.setAttribute("aria-label","Ảnh bài viết");
    d.innerHTML='<div><button type="button" data-close aria-label="Đóng">×</button><img alt="Ảnh bài viết"><div><button type="button" data-prev>‹</button><span></span><button type="button" data-next>›</button></div></div>';
    const draw=()=>{d.querySelector("img").src=photos[index];d.querySelector("span").textContent=(index+1)+" / "+photos.length;d.querySelector("[data-prev]").disabled=index===0;d.querySelector("[data-next]").disabled=index===photos.length-1};
    d.querySelector("[data-close]").onclick=()=>d.close();d.querySelector("[data-prev]").onclick=()=>{index--;draw()};d.querySelector("[data-next]").onclick=()=>{index++;draw()};
    d.onkeydown=e=>{if(e.key==="ArrowLeft"&&index>0){index--;draw()}if(e.key==="ArrowRight"&&index<photos.length-1){index++;draw()}};
    d.onclose=()=>d.remove();document.body.append(d);draw();d.showModal();
  }
  function card(p) {
    const photo=p.photo&&/^\/api\/img\?id=[a-f0-9]{24}$/.test(p.photo)?`<img src="${safe(p.photo)}" alt="">`:safe(p.author.slice(0,1).toUpperCase());
    return `<article class="feed-card" data-id="${safe(p.id)}"><div class="feed-author"><span class="feed-avatar">${photo}</span><div><b>${safe(p.author)}</b><small>${safe(p.city)} · ${safe(time(p.createdAt))}</small></div></div>
      <div class="feed-tags"><span class="feed-kind">${safe(kinds[p.kind]||"Bài viết")}</span>${p.boosted?"<span>Được quảng bá</span>":""}${p.distanceKm!=null?`<span>Khoảng ${p.distanceKm} km</span>`:""}</div>
      <h2>${safe(p.title)}</h2><p class="feed-body ${p.body.length>180||p.body.split("\n").length>3?"clamped":""}">${safe(p.body)}</p><button type="button" class="feed-expand" data-act="expand" ${p.body.length>180||p.body.split("\n").length>3?"":"hidden"}>Xem thêm</button>
      <div class="feed-photos">${(p.photos||[]).filter(x=>/^\/api\/img\?id=[a-f0-9]{24}$/.test(x)).slice(0,4).map((x,i)=>`<button type="button" data-act="photo" data-index="${i}" aria-label="Xem ảnh ${i+1}"><img src="${safe(x)}" alt="" loading="lazy">${i===3&&p.photos.length>4?`<span>+${p.photos.length-3}</span>`:""}</button>`).join("")}</div>
      <div class="feed-stats"><span data-reactions>${summary(p.reactions)} ${p.likes||""}</span><button type="button" data-act="comments">${p.comments? p.comments+" bình luận":"Bình luận"}</button></div>
      <div class="feed-actions"><button type="button" data-act="like" aria-pressed="${!!p.myReaction}">${p.myReaction?emoji(p.myReaction):"👍"} ${p.myReaction?emotions[p.myReaction][1]:"Thích"}</button><button type="button" data-act="reaction" aria-label="Chọn cảm xúc" title="Chọn cảm xúc">⌄</button><button type="button" data-act="comments">💬 Bình luận</button><button type="button" data-act="${p.mine?"delete":"report"}">${p.mine?"Xóa":"Báo cáo"}</button></div></article>`;
  }
  async function imageData(file) {
    if(!file.type.startsWith("image/")) throw Error("Chỉ chọn tệp ảnh.");
    const url=URL.createObjectURL(file);
    try {
      const img=new Image(); img.src=url; await img.decode();
      const scale=Math.min(1,1280/Math.max(img.width,img.height)), canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL("image/jpeg",0.78);
    } finally { URL.revokeObjectURL(url); }
  }
  function compose(root) {
    const dialog=document.createElement("dialog");dialog.className="feed-dialog";
    dialog.innerHTML=`<form><h2>Đăng bài viết</h2><label>Loại bài<select name="kind">${Object.entries(kinds).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></label>
      <label>Tiêu đề<input name="title" required maxlength="120" placeholder="VD: Cần thợ lắp cửa kính"></label><label>Nội dung<textarea name="body" required maxlength="4000" rows="5" placeholder="Mô tả công việc, thời gian, mức giá…"></textarea></label>
      <label>Tỉnh/thành<input name="city" required maxlength="60" placeholder="VD: Hà Nội"></label><label>Ảnh (tối đa 6)<input name="photos" type="file" accept="image/*" multiple></label>
<p class="feed-form-status" role="status"></p><div class="feed-actions"><button type="button" data-close>Hủy</button><button class="btn g" type="submit">Đăng bài</button></div></form>`;
    document.body.append(dialog);const form=dialog.querySelector("form");form.elements.city.value=city;
    dialog.querySelector("[data-close]").onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
    form.onsubmit=async e=>{
      e.preventDefault();const msg=form.querySelector(".feed-form-status"), submit=form.querySelector('[type="submit"]');
      const files=[...form.elements.photos.files];if(files.length>6){msg.textContent="Chọn tối đa 6 ảnh.";return;}
      submit.disabled=true;msg.textContent="Đang đăng…";
      try {
        const photos=[];for(const file of files)photos.push((await api("upload",{data:await imageData(file)})).url);
        const a={kind:form.elements.kind.value,title:form.elements.title.value,body:form.elements.body.value,city:form.elements.city.value,photos};
        await api("feed_publish",a);dispatchEvent(new Event("timtho:feed-changed"));city="";try{localStorage.removeItem("timtho_feed_city");}catch{}
        filter="";dialog.close();await load(root);
      } catch(err){msg.textContent=err.message||"Không đăng được bài.";} finally{submit.disabled=false;}
    };
    dialog.showModal();
  }
  async function load(root, more=false) {
    const g=++generation;status(root,"Đang tải…");
    try {
      const mineOnly=root.dataset.mineOnly==="1";
      const r=await api("feed_list",{city:mineOnly?"":city,kind:filter,mineOnly,...(more?{cursor:next}:{})});if(g!==generation||!root.isConnected)return;
      if(!more){items=[];root.dataset.head=r.items[0]?.id||"";root.querySelector('[data-act="new"]').hidden=true;}
      items.push(...r.items);next=r.next;
      const list=root.querySelector(".feed-list");list.innerHTML=items.map(card).join("")||'<p>Chưa có bài phù hợp. Hãy đăng bài đầu tiên.</p>';
      bindPostReactions(list);
      root.querySelector('[data-act="more"]').hidden=next==null;status(root,"");
      root.querySelector(".feed-location").textContent=mineOnly?"Bài viết của bạn, mới nhất trước":city?"Khu vực "+city:"Bài mới nhất";
    } catch(e){status(root,e.message||"Không tải được bảng tin.");}
  }
  function bindPostReactions(root){
    root.querySelectorAll('[data-act="like"]').forEach(b=>holdReaction(b,()=>{
      const article=b.closest(".feed-card"),p=items.find(x=>x.id===article.dataset.id);
      if(p)reactionPicker(b,p.myReaction,k=>postReaction(article,p,k));
    }));
  }
  async function postReaction(article,p,kind){
    const b=article.querySelector('[data-act="like"]');if(b.disabled)return;b.disabled=true;
    try{
      await api("feed_like",{id:p.id,liked:!!kind,...(kind?{reaction:kind}:{})});
      updatedReaction(p,kind);p.likes=p.reactions.reduce((n,x)=>n+x.count,0);p.liked=!!kind;
      b.setAttribute("aria-pressed",String(!!kind));b.textContent=kind?emoji(kind)+" "+emotions[kind][1]:"👍 Thích";
      article.querySelector("[data-reactions]").textContent=summary(p.reactions)+(p.likes?" "+p.likes:"");
    }catch(e){status(article.closest(".feed-page"),e.message)}finally{b.disabled=false}
  }
  async function comments(article,id) {
    if(document.querySelector(".feed-comment-sheet[open]"))return;
    const d=document.createElement("dialog");d.className="feed-comment-sheet";d.setAttribute("aria-label","Bình luận bài viết");
    d.innerHTML='<div class="feed-sheet-handle"></div><header><h2>Bình luận</h2><button type="button" data-close aria-label="Đóng">×</button></header><div class="feed-sheet-scroll"><div class="feed-thread">Đang tải…</div><button type="button" class="feed-more-comments" hidden>Xem thêm bình luận</button></div><footer><div class="feed-emoji-input"></div><form class="feed-comment-form"><div class="feed-reply-target" hidden></div><div class="feed-comment-input"><input required maxlength="1000" placeholder="Viết bình luận…" aria-label="Viết bình luận"><button type="submit">Gửi</button></div></form><p class="feed-comment-error" role="status"></p></footer>';
    document.body.append(d);d.onclose=()=>d.remove();d.querySelector("[data-close]").onclick=()=>d.close();d.showModal();
    const thread=d.querySelector(".feed-thread"),form=d.querySelector("form"),input=form.querySelector("input"),target=form.querySelector(".feed-reply-target"),more=d.querySelector(".feed-more-comments"),error=d.querySelector(".feed-comment-error"),icons=d.querySelector(".feed-emoji-input");
    let all=[],next=null,parent=null;const expanded=new Set();
    for(const [symbol] of Object.values(emotions)){const b=document.createElement("button");b.type="button";b.textContent=symbol;b.setAttribute("aria-label","Thêm "+symbol);b.onclick=()=>{if(input.value.length+symbol.length<=1000)input.setRangeText(symbol,input.selectionStart,input.selectionEnd,"end");input.focus()};icons.append(b)}
    function reply(c){parent=c;target.hidden=!c;target.replaceChildren();input.placeholder=c?"Trả lời "+c.author+"…":"Viết bình luận…";
      if(c){const t=document.createElement("span");t.textContent="Đang trả lời "+c.author;const b=document.createElement("button");b.type="button";b.textContent="Hủy";b.onclick=()=>reply(null);target.append(t,b);input.focus()}}
    async function react(c,kind){try{await api("feed_comment_react",{id,commentId:c.id,reaction:kind});updatedReaction(c,kind);draw()}catch(e){error.textContent=e.message}}
    function draw(){
      const byId=new Map(all.map(c=>[c.id,c])),children=new Map();
      for(const c of all){const key=c.parentId&&byId.has(c.parentId)?c.parentId:null;if(!children.has(key))children.set(key,[]);children.get(key).push(c)}
      thread.replaceChildren();
      function row(c,depth){
        const el=document.createElement("div");el.className="feed-comment";el.style.setProperty("--depth",Math.min(depth,2));
        const photo=/^\/api\/img\?id=[a-f0-9]{24}$/.test(c.photo||"")?'<img src="'+safe(c.photo)+'" alt="">':safe(c.author.slice(0,1).toUpperCase());
        el.innerHTML='<span class="feed-comment-avatar">'+photo+'</span><div class="feed-comment-main"><div class="feed-comment-bubble"><b>'+safe(c.author)+'</b>'+(c.parentId?'<small>Trả lời '+safe(c.parentName||"bình luận")+'</small>':"")+'<p>'+safe(c.body)+'</p></div><div class="feed-comment-meta"><time>'+safe(time(c.createdAt))+'</time><button type="button" data-reply>Trả lời</button><button type="button" data-react aria-label="Chọn cảm xúc">'+(c.myReaction?emoji(c.myReaction):(summary(c.reactions)||"👍"))+' '+((c.reactions||[]).reduce((n,x)=>n+x.count,0)||"")+'</button></div></div>';
        el.querySelector("[data-reply]").onclick=()=>reply(c);
        const rb=el.querySelector("[data-react]");rb.onclick=()=>react(c,c.myReaction?null:"like");holdReaction(rb,()=>reactionPicker(rb,c.myReaction,k=>react(c,k)));
        const main=el.querySelector(".feed-comment-main"),kids=children.get(c.id)||[];
        if(kids.length&&depth===0){
          const descendants=[],stack=[...kids].reverse();while(stack.length){const x=stack.pop();descendants.push(x);stack.push(...[...(children.get(x.id)||[])].reverse())}
          const toggle=document.createElement("button");toggle.type="button";toggle.className="feed-show-replies";toggle.textContent=(expanded.has(c.id)?"⌃ Ẩn câu trả lời":"⌄ Xem "+descendants.length+" câu trả lời");toggle.onclick=()=>{if(expanded.has(c.id))expanded.delete(c.id);else expanded.add(c.id);draw()};main.append(toggle);
          if(expanded.has(c.id))for(const child of descendants)main.append(row(child,1));
        }
        return el;
      }
      for(const c of children.get(null)||[])thread.append(row(c,0));
      if(!all.length)thread.textContent="Chưa có bình luận. Hãy là người đầu tiên.";
      more.hidden=!next;
    }
    more.onclick=async()=>{if(!next)return;more.disabled=true;try{const r=await api("feed_comments",{id,cursor:next});const known=new Set(all.map(c=>c.id));all.push(...r.items.filter(c=>!known.has(c.id)));next=r.next;draw()}catch(e){error.textContent=e.message}finally{more.disabled=false}};
    form.onsubmit=async e=>{e.preventDefault();const body=input.value.trim();if(!body)return;const send=form.querySelector('[type="submit"]');send.disabled=true;error.textContent="";
      try{const sent=await api("feed_comment",{id,body,...(parent?{parentId:parent.id}:{})});
        if(parent){let root=parent;const map=new Map(all.map(c=>[c.id,c]));while(root.parentId&&map.has(root.parentId))root=map.get(root.parentId);expanded.add(root.id)}
        input.value="";reply(null);if(sent.item)all.push(sent.item);draw();
        const count=article.querySelector(".feed-stats [data-act=comments]");if(count){count.textContent=(Number(count.textContent.match(/\d+/)?.[0]||0)+1)+" bình luận"}
      }catch(e){error.textContent=e.message}finally{send.disabled=false}};
    try{const r=await api("feed_comments",{id});all=r.items;next=r.next;draw()}catch(e){thread.textContent=e.message}
  }
  window.renderFeed = function(host, options={}) {
    const mineOnly=options.mineOnly===true;
    if(mineOnly)filter="";
    host.innerHTML=`<section class="feed-page" data-mine-only="${mineOnly?"1":"0"}"><div class="feed-top"><div><h1>${mineOnly?"Bài đăng của tôi":"Bảng tin việc làm"}</h1><p class="feed-location">Bài mới nhất</p></div><button class="btn g" data-act="compose">＋ Đăng bài</button></div>
      ${mineOnly||!["biz","sup"].includes(document.body.dataset.role)?"":`<button type="button" class="dw-feed-compose" data-act="compose"><span class="dw-feed-initial">${safe((typeof S!=="undefined"&&S?.name?S.name:"T").trim().slice(0,1).toUpperCase())}</span><span><strong>Bạn muốn đăng gì?</strong><small>Tìm thợ, tìm việc hoặc chia sẻ nghề</small></span><b>＋</b></button>`}
      <div class="feed-tools">${mineOnly?"":'<button data-act="city">📍 Chọn khu vực</button>'}<button data-act="refresh">Làm mới</button></div>
      <div class="feed-filters" aria-label="Lọc theo mục đích">${[["","Tất cả"],...Object.entries(kinds)].map(([k,v])=>`<button data-filter="${k}" aria-pressed="${filter===k}" class="${filter===k?"active":""}">${v}</button>`).join("")}</div>
      <p class="feed-status" role="status"></p><button data-act="new" hidden>Có bài viết mới · Xem</button><div class="feed-list"></div><button data-act="more" hidden>Xem thêm</button></section>`;
    const root=host.querySelector(".feed-page");
    root.onclick=async e=>{
      const b=e.target.closest("button");if(!b||!root.contains(b))return;
      if(b.dataset.filter!==undefined){filter=b.dataset.filter;root.querySelectorAll("[data-filter]").forEach(x=>{x.classList.toggle("active",x===b);x.setAttribute("aria-pressed",String(x===b))});return load(root);}
      const act=b.dataset.act,article=b.closest(".feed-card"),id=article?.dataset.id;
      try {
        if(act==="compose")return compose(root);
        if(act==="new"){await load(root);root.scrollIntoView({block:"start",behavior:"smooth"});return;}
        if(act==="refresh")return load(root);
        if(act==="more"&&next!=null)return load(root,true);
        if(act==="city"){const c=await TimDialog.city(city);if(c===null)return;city=c.trim().slice(0,60);try{localStorage.setItem("timtho_feed_city",city);}catch{}return load(root);}
        if(act==="like"){const p=items.find(x=>x.id===id);if(p)await postReaction(article,p,p.myReaction?null:"like");return;}
        if(act==="reaction"){const p=items.find(x=>x.id===id);if(p)reactionPicker(b,p.myReaction,k=>postReaction(article,p,k));return;}
        if(act==="comments")return comments(article,id);
        if(act==="expand"){const body=article.querySelector(".feed-body");body.classList.toggle("clamped");b.textContent=body.classList.contains("clamped")?"Xem thêm":"Thu gọn";return;}
        if(act==="photo"){const p=items.find(x=>x.id===id);if(p)photoViewer(p.photos.filter(x=>/^\/api\/img\?id=[a-f0-9]{24}$/.test(x)),Number(b.dataset.index));return;}
        if(act==="delete"&&await TimDialog.confirm("Xóa bài viết này?") ){await api("feed_delete",{id});dispatchEvent(new Event("timtho:feed-changed"));return load(root);}
        if(act==="report"){const reason=await TimDialog.prompt("Lý do báo cáo bài viết","", "Nhập lý do báo cáo…");if(reason?.trim()){await api("feed_report",{id,reason});status(root,"Đã gửi báo cáo.");}}
      } catch(err){status(root,err.message||"Có lỗi xảy ra.");}
    };
    load(root).then(async()=>{
      const post=new URLSearchParams(location.search).get("post");
      if(!post||!/^[-a-f0-9]{36}$/.test(post)||!root.isConnected||root.dataset.opened)return;
      root.dataset.opened="1";
      try{
        let article=[...root.querySelectorAll(".feed-card")].find(x=>x.dataset.id===post);
        if(!article){const r=await api("feed_list",{postId:post});if(!r.items.length){status(root,"Bài viết không còn hiển thị.");return;}
          const list=root.querySelector(".feed-list");items.push(r.items[0]);list.insertAdjacentHTML("afterbegin",card(r.items[0]));article=list.firstElementChild;bindPostReactions(article.parentElement);}
        article.scrollIntoView({block:"start"});await comments(article,post);
      }catch(e){status(root,e.message)}
    });
    const timer=setInterval(async()=>{
      if(!root.isConnected){clearInterval(timer);return;}
      if(document.hidden||root.dataset.head===undefined)return;
      try{const r=await api("feed_list",{city:mineOnly?"":city,kind:filter,mineOnly,headOnly:true});
        if(r.items[0]?.id&&r.items[0].id!==root.dataset.head)root.querySelector('[data-act="new"]').hidden=false;
      }catch{}
    },60000);
  };
})();
