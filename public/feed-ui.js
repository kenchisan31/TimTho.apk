// Bảng tin dùng chung cho khách thuê, thợ và nhà phân phối.
(() => {
  const kinds = {hire:"Tìm thợ",work:"Tìm việc",share:"Chia sẻ nghề"};
  let city = "", filter = "", items = [], next = null, generation = 0;
  try { city = localStorage.getItem("timtho_feed_city") || ""; } catch {}
  const safe = v => esc(String(v ?? ""));
  const time = t => { const n = Math.max(0, Date.now()-Number(t)); return n<60000?"Vừa xong":n<3600000?Math.floor(n/60000)+" phút trước":n<86400000?Math.floor(n/3600000)+" giờ trước":new Date(Number(t)).toLocaleDateString("vi-VN"); };
  const status = (root, message) => { const el=root.querySelector(".feed-status"); if(el)el.textContent=message; };
  function card(p) {
    const photo=p.photo&&/^\/api\/img\?id=[a-f0-9]{24}$/.test(p.photo)?`<img src="${safe(p.photo)}" alt="">`:safe(p.author.slice(0,1).toUpperCase());
    return `<article class="feed-card" data-id="${safe(p.id)}"><div class="feed-author"><span class="feed-avatar">${photo}</span><div><b>${safe(p.author)}</b><small>${safe(p.city)} · ${safe(time(p.createdAt))}</small></div></div>
      <div class="feed-tags"><span>${safe(kinds[p.kind])}</span>${p.boosted?"<span>Được quảng bá</span>":""}${p.distanceKm!=null?`<span>Khoảng ${p.distanceKm} km</span>`:""}</div>
      <h2>${safe(p.title)}</h2><p class="feed-body">${safe(p.body)}</p><div class="feed-photos">${(p.photos||[]).filter(x=>/^\/api\/img\?id=[a-f0-9]{24}$/.test(x)).map(x=>`<a href="${safe(x)}" target="_blank" rel="noopener"><img src="${safe(x)}" alt="Ảnh bài viết"></a>`).join("")}</div>
      <div class="feed-actions"><button data-act="like" aria-pressed="${!!p.liked}">${p.liked?"♥":"♡"} Thích (${p.likes})</button><button data-act="comments">Bình luận (${p.comments})</button><button data-act="${p.mine?"delete":"report"}">${p.mine?"Xóa":"Báo cáo"}</button></div><div class="feed-comments" hidden></div></article>`;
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
      <label>Tỉnh/thành<input name="city" required maxlength="60" placeholder="VD: Hà Nội"></label><label>Ảnh (tối đa 3)<input name="photos" type="file" accept="image/*" multiple></label>
<p class="feed-form-status" role="status"></p><div class="feed-actions"><button type="button" data-close>Hủy</button><button class="btn g" type="submit">Đăng bài</button></div></form>`;
    document.body.append(dialog);const form=dialog.querySelector("form");form.elements.city.value=city;
    dialog.querySelector("[data-close]").onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
    form.onsubmit=async e=>{
      e.preventDefault();const msg=form.querySelector(".feed-form-status"), submit=form.querySelector('[type="submit"]');
      const files=[...form.elements.photos.files];if(files.length>3){msg.textContent="Chọn tối đa 3 ảnh.";return;}
      submit.disabled=true;msg.textContent="Đang đăng…";
      try {
        const photos=[];for(const file of files)photos.push((await api("upload",{data:await imageData(file)})).url);
        const a={kind:form.elements.kind.value,title:form.elements.title.value,body:form.elements.body.value,city:form.elements.city.value,photos};
        await api("feed_publish",a);city="";try{localStorage.removeItem("timtho_feed_city");}catch{}
        filter="";dialog.close();await load(root);
      } catch(err){msg.textContent=err.message||"Không đăng được bài.";} finally{submit.disabled=false;}
    };
    dialog.showModal();
  }
  async function load(root, more=false) {
    const g=++generation;status(root,"Đang tải…");
    try {
      const r=await api("feed_list",{city,kind:filter,...(more?{cursor:next}:{})});if(g!==generation||!root.isConnected)return;
      if(!more){items=[];root.dataset.head=r.items[0]?.id||"";root.querySelector('[data-act="new"]').hidden=true;}
      items.push(...r.items);next=r.next;
      const list=root.querySelector(".feed-list");list.innerHTML=items.map(card).join("")||'<p>Chưa có bài phù hợp. Hãy đăng bài đầu tiên.</p>';
      root.querySelector('[data-act="more"]').hidden=next==null;status(root,"");
      root.querySelector(".feed-location").textContent=city?"Khu vực "+city:"Bài mới nhất";
    } catch(e){status(root,e.message||"Không tải được bảng tin.");}
  }
  async function comments(article,id) {
    const box=article.querySelector(".feed-comments");box.hidden=false;box.textContent="Đang tải…";
    let all=[],next=null,parent=null;
    try {
      const r=await api("feed_comments",{id});all=r.items;next=r.next;
      box.innerHTML='<div class="feed-thread"></div><button type="button" class="feed-more-comments" hidden>Xem thêm bình luận</button><form class="feed-comment-form"><div class="feed-reply-target" hidden></div><div class="feed-comment-input"><input required maxlength="1000" placeholder="Viết bình luận…" aria-label="Viết bình luận"><button type="submit">Gửi</button></div></form><p class="feed-comment-error" role="status"></p>';
      const thread=box.querySelector(".feed-thread"),form=box.querySelector("form"),input=form.querySelector("input"),target=form.querySelector(".feed-reply-target"),more=box.querySelector(".feed-more-comments"),error=box.querySelector(".feed-comment-error");
      function reply(c){parent=c;target.hidden=!c;target.replaceChildren();input.placeholder=c?"Trả lời "+c.author+"…":"Viết bình luận…";
        if(c){const text=document.createElement("span");text.textContent="Đang trả lời "+c.author;const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Hủy";cancel.onclick=()=>reply(null);target.append(text,cancel);input.focus();}}
      function draw(){
        const byId=new Map(all.map(c=>[c.id,c]));
        const depth=c=>{let n=0,p=c.parentId;while(p&&byId.has(p)&&n<2){n++;p=byId.get(p).parentId;}return n};
        const children=new Map(),ordered=[];
        for(const c of all){const key=c.parentId&&byId.has(c.parentId)?c.parentId:null;if(!children.has(key))children.set(key,[]);children.get(key).push(c);}
        const stack=[...(children.get(null)||[])].reverse();
        while(stack.length){const c=stack.pop();ordered.push(c);stack.push(...[...(children.get(c.id)||[])].reverse());}
        thread.innerHTML=ordered.map(c=>{
          const photo=/^\/api\/img\?id=[a-f0-9]{24}$/.test(c.photo||"")?`<img src="${safe(c.photo)}" alt="">`:safe(c.author.slice(0,1).toUpperCase());
          return `<div class="feed-comment" style="--depth:${depth(c)}"><span class="feed-comment-avatar">${photo}</span><div class="feed-comment-main"><div class="feed-comment-bubble"><b>${safe(c.author)}</b>${c.parentId?`<small>Trả lời ${safe(c.parentName||"bình luận")}</small>`:""}<p>${safe(c.body)}</p></div><div class="feed-comment-meta"><time>${safe(time(c.createdAt))}</time><button type="button" data-reply="${safe(c.id)}">Trả lời</button></div></div></div>`;
        }).join("")||'<p class="feed-no-comments">Chưa có bình luận. Hãy là người đầu tiên.</p>';
        thread.querySelectorAll("[data-reply]").forEach(b=>b.onclick=()=>reply(byId.get(b.dataset.reply)));
        more.hidden=!next;
      }
      more.onclick=async()=>{if(!next)return;more.disabled=true;try{const x=await api("feed_comments",{id,cursor:next});const known=new Set(all.map(c=>c.id));all.push(...x.items.filter(c=>!known.has(c.id)));next=x.next;draw();}catch(e){error.textContent=e.message}finally{more.disabled=false}};
      form.onsubmit=async e=>{e.preventDefault();const body=input.value.trim();if(!body)return;const send=form.querySelector('[type="submit"]');send.disabled=true;error.textContent="";
        try{const sent=await api("feed_comment",{id,body,...(parent?{parentId:parent.id}:{})});input.value="";reply(null);
          const b=article.querySelector('[data-act="comments"]');b.textContent="Bình luận ("+(Number(b.textContent.match(/\d+/)?.[0]||0)+1)+")";
          if(sent.item){all.push(sent.item);draw();}input.focus();
        }catch(err){error.textContent=err.message}finally{send.disabled=false}};
      draw();
    }catch(e){box.textContent=e.message;}
  }
  window.renderFeed = function(host) {
    host.innerHTML=`<section class="feed-page"><div class="feed-top"><div><h1>Bảng tin việc làm</h1><p class="feed-location">Bài mới nhất</p></div><button class="btn g" data-act="compose">＋ Đăng bài</button></div>
      <div class="feed-tools"><button data-act="city">📍 Chọn khu vực</button><button data-act="refresh">Làm mới</button></div>
      <div class="feed-filters">${[["","Tất cả"],...Object.entries(kinds)].map(([k,v])=>`<button data-filter="${k}" class="${filter===k?"active":""}">${v}</button>`).join("")}</div>
      <p class="feed-status" role="status"></p><button data-act="new" hidden>Có bài viết mới · Xem</button><div class="feed-list"></div><button data-act="more" hidden>Xem thêm</button></section>`;
    const root=host.querySelector(".feed-page");
    root.onclick=async e=>{
      const b=e.target.closest("button");if(!b||!root.contains(b))return;
      if(b.dataset.filter!==undefined){filter=b.dataset.filter;root.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));return load(root);}
      const act=b.dataset.act,article=b.closest(".feed-card"),id=article?.dataset.id;
      try {
        if(act==="compose")return compose(root);
        if(act==="new"){await load(root);root.scrollIntoView({block:"start",behavior:"smooth"});return;}
        if(act==="refresh")return load(root);
        if(act==="more"&&next!=null)return load(root,true);
        if(act==="city"){const c=await TimDialog.city(city);if(c===null)return;city=c.trim().slice(0,60);try{localStorage.setItem("timtho_feed_city",city);}catch{}return load(root);}
        if(act==="like"){const liked=b.getAttribute("aria-pressed")!=="true";await api("feed_like",{id,liked});const p=items.find(x=>x.id===id);if(p){p.likes+=liked?1:-1;p.liked=liked;b.setAttribute("aria-pressed",liked);b.textContent=`${liked?"♥":"♡"} Thích (${p.likes})`;}return;}
        if(act==="comments"){const box=article.querySelector(".feed-comments");if(!box.hidden){box.hidden=true;return;}return comments(article,id);}
        if(act==="delete"&&await TimDialog.confirm("Xóa bài viết này?") ){await api("feed_delete",{id});return load(root);}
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
          const list=root.querySelector(".feed-list");items.push(r.items[0]);list.insertAdjacentHTML("afterbegin",card(r.items[0]));article=list.firstElementChild;}
        article.scrollIntoView({block:"start"});await comments(article,post);
      }catch(e){status(root,e.message)}
    });
    const timer=setInterval(async()=>{
      if(!root.isConnected){clearInterval(timer);return;}
      if(document.hidden||root.dataset.head===undefined)return;
      try{const r=await api("feed_list",{city,kind:filter,headOnly:true});
        if(r.items[0]?.id&&r.items[0].id!==root.dataset.head)root.querySelector('[data-act="new"]').hidden=false;
      }catch{}
    },60000);
  };
})();
