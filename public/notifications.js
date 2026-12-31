(() => {
  const rpc = async (op, args={}) => {
    const r = await fetch('/api/rpc', { method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'}, body:JSON.stringify({op,args}) });
    const d = await r.json().catch(()=>({})); if(!r.ok) throw new Error(d.error || 'Lỗi kết nối'); return d;
  };
  const b64 = s => { const p='='.repeat((4-s.length%4)%4); return Uint8Array.from(atob((s+p).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)); };
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let panel=false, filterUnread=false, root, busy=false, polling=false, noticeTimer, incoming=null, noticeUser="";
  function showIncoming(){
    if(!incoming||document.hidden)return;
    if(document.querySelector('dialog[open], .tv-notice-shade')){clearTimeout(noticeTimer);noticeTimer=setTimeout(showIncoming,2000);return;}
    const item=incoming;incoming=null;
    const d=document.createElement('dialog');d.id='tv-incoming';d.setAttribute('aria-label','Thông báo mới');
    d.innerHTML='<div class="tv-in-icon" aria-hidden="true">🔔</div><h2></h2><p></p><footer><button type="button" data-close>Đóng</button><button type="button" class="primary" data-open>Xem chi tiết</button></footer>';
    d.querySelector('h2').textContent=item.title||'Thông báo mới';
    d.querySelector('p').textContent=item.body||'Bạn có thông báo mới.';
    d.querySelector('[data-close]').onclick=()=>d.close();
    d.querySelector('[data-open]').onclick=async()=>{
      try{await rpc('notification_read',{id:item.id})}catch{}
      d.close();const url=new URL(item.url||'/',location.origin);
      if(url.origin===location.origin)location.href=url.href;
    };
    d.onclose=()=>{d.remove();loadItems();showIncoming()};document.body.append(d);d.showModal();
  }
  async function pollNotices(){
    if(document.hidden||polling||!noticeUser)return;
    polling=true;
    try{
      const key='tv_notice_cursor_'+noticeUser;let saved=null;
      try{const v=sessionStorage.getItem(key);if(v!==null&&Number.isSafeInteger(Number(v)))saved=Number(v)}catch{}
      const r=await rpc('notifications_poll',saved===null?{}:{after:saved});
      try{sessionStorage.setItem(key,String(r.lastId||0))}catch{}
      const items=(r.items||[]).filter(x=>!(x.type==='new_message'&&x.data?.conversationId&&
        ((typeof CH!=='undefined'&&CH.open&&CH.cur===x.data.conversationId)||location.hash==='#chat-'+x.data.conversationId)));
      if(items.length){incoming=items[0];showIncoming();loadItems();}
    }catch{}finally{polling=false}
  }
  const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const isIOS=()=>/iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isMobile=()=>navigator.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  function shell(){
    if(document.getElementById('tv-notify-root')) return;
    root=document.createElement('div'); root.id='tv-notify-root';
    root.innerHTML=`<style>
      #tv-notify-root{position:relative;z-index:80;display:inline-flex;align-items:center;font:14px system-ui;color:#172033}
      #tv-nbtn{position:relative;width:42px;height:42px;border:0;border-radius:50%;background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer}
      #tv-nbtn:hover,#tv-nbtn[aria-expanded="true"]{background:#f0f2f5}
      #tv-nbtn svg{width:23px;height:23px;fill:currentColor}
      #tv-nbadge{position:absolute;top:0;right:-2px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border:2px solid white;border-radius:20px;background:#e53935;color:white;font-size:10px;font-weight:700;line-height:14px;text-align:center}
      #tv-npanel{display:none;position:fixed;right:8px;top:72px;width:min(380px,calc(100vw - 16px));max-height:min(72vh,620px);max-height:min(72dvh,620px);overflow:hidden;box-sizing:border-box;background:white;color:#172033;border:1px solid #d9deea;border-radius:14px;box-shadow:0 8px 30px #0003;z-index:9999}
      #tv-npanel.open{display:flex;flex-direction:column}#tv-nhead{padding:14px 16px 8px;display:flex;align-items:center;justify-content:space-between;gap:10px}#tv-nhead h3{margin:0;font-size:19px}
      #tv-ncontrols{display:flex;align-items:center;gap:6px;padding:0 12px 10px;flex-wrap:wrap;min-width:0}
      #tv-npanel button{cursor:pointer}#tv-npanel .tv-naction{border:0;border-radius:16px;background:#f0f2f5;color:#172033;padding:7px 10px;font:600 12px system-ui}
      #tv-npanel .tv-naction.active{background:#e7f0ff;color:#155eef}#tv-nitems{overflow-y:auto;overflow-x:hidden;padding:2px 10px 10px;min-height:60px;box-sizing:border-box;overscroll-behavior:contain}
      .tv-nitem{position:relative;display:block;width:100%;box-sizing:border-box;margin:0 0 8px;padding:11px 12px;border:1px solid #e5e7eb;border-radius:12px;text-align:left;background:white;color:inherit;font:inherit;min-width:0}
      .tv-nitem.unread{background:#eef5ff;border-color:#d8e7ff}.tv-ncontent{display:block;min-width:0;cursor:pointer}.tv-nitem b{display:block;font-size:14px;line-height:1.35;overflow-wrap:anywhere}.tv-nbody{margin-top:4px;font-size:13px;line-height:1.45;color:#4b5563;white-space:normal;overflow-wrap:anywhere;word-break:break-word}.tv-ndate{display:block;margin-top:5px;font-size:11px;color:#6b7280}.tv-nactions{display:flex;justify-content:flex-end;gap:6px;margin-top:8px}.tv-nactions button{border:0;border-radius:14px;background:#f0f2f5;color:#374151;padding:6px 9px;font:600 11px system-ui}.tv-nactions button.tv-ndel{background:#fff0f0;color:#b42318}.tv-nmuted{padding:10px;color:#6b7280;font-size:12px}
      #tv-push-prompt{position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:10000;box-sizing:border-box;width:min(500px,calc(100vw - 24px));margin:0 auto;padding:13px 14px;border:1px solid #ead6c9;border-radius:14px;background:#fff;color:#172033;box-shadow:0 8px 28px #0003;font:14px system-ui}#tv-push-prompt p{margin:0 0 10px;line-height:1.4}#tv-push-prompt .tv-push-actions{display:flex;justify-content:flex-end;gap:8px}#tv-push-prompt button{border:0;border-radius:18px;padding:8px 12px;font:600 13px system-ui;cursor:pointer}#tv-push-on{background:#e8590c;color:white}#tv-push-later{background:#f0f2f5;color:#172033}#tv-push-msg{margin:8px 0 0;color:#9b2c1f;font-size:12px}
      /* One unified notification box with a connected list, rather than loose popups. */
      #tv-npanel{border-color:#eee2bd;border-radius:18px;box-shadow:0 18px 48px #47350f24;background:#fffdf7}
      #tv-nhead{padding:16px 17px 10px;background:linear-gradient(110deg,#fff4cf,#fffdf7);border-bottom:1px solid #f0e5c4}
      #tv-nhead h3{font-size:20px;letter-spacing:-.02em;color:#29271f}
      #tv-ncontrols{padding:10px 12px;background:#fffdf7;border-bottom:1px solid #f0e5c4}
      #tv-npanel .tv-naction{background:#f7f1e2;color:#62583f;border:1px solid transparent}
      #tv-npanel .tv-naction.active{background:#a9790c;color:white}
      #tv-nitems{margin:0 12px 12px;padding:0;border:1px solid #eee5ce;border-radius:14px;background:#fff;min-height:78px}
      .tv-nitem{margin:0;padding:12px 14px;border:0;border-bottom:1px solid #f0eee8;border-radius:0;background:#fff}
      .tv-nitem:last-child{border-bottom:0}
      .tv-nitem.unread{background:#fff8e3}
      .tv-nitem b{font-size:14px;color:#29271f}
      .tv-nbody{color:#625f57;line-height:1.5}
      .tv-nitem .tv-nactions button{background:#f7f1e2;color:#66552e}
      .tv-nitem .tv-nactions button.tv-ndel{background:#fff0ed;color:#a33225}
      #tv-npanel{inset:0;margin:auto;width:min(440px,calc(100vw - 32px));max-height:min(78vh,620px);max-height:min(78dvh,620px);padding:0;color:#29271f}
      #tv-npanel::backdrop,#tv-incoming::backdrop{background:#17140e80;backdrop-filter:blur(2px)}
      #tv-npanel .tv-nclose,#tv-incoming button{border:0;border-radius:20px;background:#f7f1e2;color:#66552e;padding:9px 14px;font:600 14px system-ui;cursor:pointer}
      #tv-incoming{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(400px,calc(100vw - 32px));max-height:80dvh;overflow:auto;border:1px solid #eee2bd;border-radius:20px;padding:24px;background:#fffdf7;color:#29271f;text-align:center;box-shadow:0 16px 50px #0003;font:16px system-ui}
      #tv-incoming h2{font-size:21px;margin:10px 0}#tv-incoming p{white-space:pre-wrap;overflow-wrap:anywhere;color:#625f57;line-height:1.5}
      #tv-incoming .primary{background:#a9790c;color:white}#tv-incoming footer{display:flex;justify-content:center;gap:8px;margin-top:18px}
      #tv-incoming .tv-in-icon{font-size:30px}
      @media(max-width:700px){#tv-notify-root{margin-left:auto;margin-right:2px}#tv-nbtn{width:38px;height:38px}#tv-nitems{margin:0 10px 10px}}
    </style><button id="tv-nbtn" type="button" aria-label="Thông báo" aria-expanded="false" title="Thông báo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6-1.7-1.8V10a5.3 5.3 0 0 0-4.3-5.2V4a1 1 0 1 0-2 0v.8A5.3 5.3 0 0 0 6.7 10v4.2L5 16v1h14v-1Z"/></svg><span id="tv-nbadge" hidden>0</span></button><section id="tv-npanel" aria-label="Thông báo"><div id="tv-nhead"><h3>Thông báo</h3></div><div id="tv-ncontrols"></div><div id="tv-nitems" class="tv-nmuted">Đang tải…</div></section>`;
    const dialog=root.querySelector('#tv-npanel'),bell=root.querySelector('#tv-nbtn');
    const modal=document.createElement('dialog');modal.id='tv-npanel';modal.setAttribute('aria-label','Thông báo');modal.innerHTML=dialog.innerHTML;dialog.remove();document.body.append(modal);
    const close=document.createElement('button');close.type='button';close.className='tv-nclose';close.textContent='Đóng';
    modal.querySelector('#tv-nhead').append(close);close.onclick=()=>modal.close();
    modal.onclose=()=>{panel=false;modal.classList.remove('open');bell.setAttribute('aria-expanded','false');showIncoming()};
    modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}};
    bell.onclick=()=>{panel=true;modal.classList.add('open');modal.showModal();bell.setAttribute('aria-expanded','true');loadItems()};
    mount();
    new MutationObserver(mount).observe(document.querySelector('header')||document.body,{childList:true,subtree:true});
  }
  function mount(){if(!root||!root.isConnected||root.parentElement?.id!=='nav'){const nav=document.querySelector('#nav');if(nav){nav.insertBefore(root,nav.querySelector('.me')||null)}else if(!root.isConnected)document.body.append(root)}}
  function setUnread(n){const b=document.querySelector('#tv-nbadge');if(!b)return;b.hidden=!n;b.textContent=n>99?'99+':String(n);}
  async function loadItems(){
    const box=document.querySelector('#tv-nitems');if(!box||busy)return;busy=true;
    try{const d=await rpc('notifications_list');setUnread(d.unread||0);const items=(d.items||[]).filter(x=>!filterUnread||!x.read_at);
      box.className='';box.innerHTML=items.map(x=>{const body=String(x.body||'').replace(/https?:\/\/meet\.jit\.si\/[^\s<]+/gi,'(liên kết gọi cũ đã ngừng)');return `<article class="tv-nitem ${x.read_at?'':'unread'}" data-id="${Number(x.id)}"><div class="tv-ncontent" role="link" tabindex="0" data-url="${esc(x.url||'/')}"><b>${esc(x.title)}</b><div class="tv-nbody">${esc(body)}</div><time class="tv-ndate">${new Date(Number(x.created_at)).toLocaleString('vi-VN')}</time></div><div class="tv-nactions">${x.read_at?'<span class="tv-ndate">Đã đọc</span>':`<button type="button" data-mark="${Number(x.id)}">Đánh dấu đã đọc</button>`}<button type="button" class="tv-ndel" data-delete="${Number(x.id)}">Xóa</button></div></article>`}).join('')||`<p class="tv-nmuted">${filterUnread?'Bạn đã đọc hết thông báo.':'Chưa có thông báo.'}</p>`;
      box.querySelectorAll('.tv-ncontent').forEach(el=>{const open=async()=>{try{await rpc('notification_read',{id:Number(el.closest('.tv-nitem').dataset.id)})}finally{location.href=el.dataset.url||'/'}};el.onclick=open;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}}});
      box.querySelectorAll('[data-mark]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await rpc('notification_read',{id:Number(b.dataset.mark)});await loadItems()}catch(e){alert(e.message);b.disabled=false}});
      box.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(!await TimDialog.confirm('Xóa thông báo này?'))return;b.disabled=true;try{await rpc('notification_delete',{id:Number(b.dataset.delete)});await loadItems()}catch(e){alert(e.message);b.disabled=false}});
    }catch(e){box.className='tv-nmuted';box.textContent=e.message}finally{busy=false}
  }
  function dismissPushPrompt(uid){try{localStorage.setItem(`tv_push_prompt_after_${uid}`,String(Date.now()+7*86400000))}catch{}document.querySelector('#tv-push-prompt')?.remove()}
  async function enablePush(reg,uid,button=null,message=null){
    const btn=button||document.querySelector('#tv-push-on'),msg=message||document.querySelector('#tv-push-msg');if(btn)btn.disabled=true;if(msg)msg.textContent='Đang bật thông báo…';
    try{
      if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))throw new Error('Thiết bị hoặc trình duyệt này chưa hỗ trợ thông báo đẩy.');
      if(!window.isSecureContext)throw new Error('Thông báo đẩy cần HTTPS.');
      const perm=Notification.permission==='granted'?'granted':await Notification.requestPermission();if(perm!=='granted')throw new Error('Bạn chưa cấp quyền thông báo cho Tìm thợ.');
      reg=reg||await navigator.serviceWorker.register('/sw.js');
      const key=await rpc('push_key');if(!key.publicKey)throw new Error('Máy chủ chưa cấu hình thông báo đẩy.');
      let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(key.publicKey)});
      await rpc('push_subscribe',{subscription:sub.toJSON()});try{localStorage.removeItem(`tv_push_prompt_after_${uid}`)}catch{}document.querySelector('#tv-push-prompt')?.remove();if(btn){btn.hidden=true;btn.disabled=false}if(msg)msg.textContent='Đã bật thông báo cho tin nhắn và yêu cầu thuê.';
    }catch(e){if(msg)msg.textContent=e.message||'Không bật được thông báo.';if(btn)btn.disabled=false}
  }
  async function offerPushAtLogin(user,reg){
    const standalone=isStandalone(),mobile=isMobile();if(!standalone&&!mobile)return;
    if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)||!window.isSecureContext)return;
    if(isIOS()&&!standalone)return;if(Notification.permission==='denied')return;
    const uid=String(user?.id||'');if(!uid)return;try{if(Number(localStorage.getItem(`tv_push_prompt_after_${uid}`)||0)>Date.now())return}catch{}
    if(reg&&await reg.pushManager.getSubscription())return;
    if(document.getElementById('tv-push-prompt'))return;
    const prompt=document.createElement('aside');prompt.id='tv-push-prompt';prompt.setAttribute('role','region');prompt.setAttribute('aria-label','Bật thông báo Tìm thợ');
    prompt.innerHTML='<p><b>Bật thông báo Tìm thợ?</b><br>Nhận tin nhắn và thông báo về yêu cầu thuê ngay trên điện thoại.</p><div class="tv-push-actions"><button id="tv-push-later" type="button">Để sau</button><button id="tv-push-on" type="button">Bật thông báo</button></div><div id="tv-push-msg" aria-live="polite"></div>';
    document.body.append(prompt);prompt.querySelector('#tv-push-later').onclick=()=>dismissPushPrompt(uid);prompt.querySelector('#tv-push-on').onclick=()=>enablePush(reg,uid);
  }
  async function init(){
    try{const d=await rpc('load');if(!d.me)return;shell();
      const ctl=document.querySelector('#tv-ncontrols');ctl.innerHTML=`<button class="tv-naction active" id="tv-nall">Tất cả</button><button class="tv-naction" id="tv-nunread">Chưa đọc</button><button class="tv-naction" id="tv-npush">🔔 Bật thông báo</button><span style="flex:1"></span><button class="tv-naction" id="tv-nreadall">Đọc hết</button><span id="tv-npush-msg" aria-live="polite" style="flex-basis:100%;font-size:12px;color:#716d60"></span>`;
      const chooseFilter=unread=>{filterUnread=unread;document.querySelector('#tv-nall').classList.toggle('active',!unread);document.querySelector('#tv-nunread').classList.toggle('active',unread);loadItems()};
      document.querySelector('#tv-nall').onclick=()=>chooseFilter(false);document.querySelector('#tv-nunread').onclick=()=>chooseFilter(true);
      document.querySelector('#tv-nreadall').onclick=async()=>{try{await rpc('notification_read_all');loadItems()}catch(e){alert(e.message)}};
      const reg=await navigator.serviceWorker?.register('/sw.js').catch(()=>null),pushBtn=document.querySelector('#tv-npush'),pushMsg=document.querySelector('#tv-npush-msg');
      if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)||!window.isSecureContext){pushBtn.disabled=true;pushMsg.textContent=/iPhone|iPad|iPod/i.test(navigator.userAgent)&&!isStandalone()?'Trên iPhone/iPad, hãy cài Tìm thợ ra màn hình chính rồi mở ứng dụng để bật thông báo.':'Trình duyệt này chưa hỗ trợ thông báo đẩy.'}
      else if(Notification.permission==='denied'){pushBtn.hidden=true;pushMsg.textContent='Thông báo đang bị chặn trong cài đặt trình duyệt. Hãy cho phép trang Tìm thợ gửi thông báo.'}
      else if(reg&&await reg.pushManager.getSubscription()){pushBtn.hidden=true;pushMsg.textContent='Thông báo tin nhắn và yêu cầu thuê đã được bật trên thiết bị này.'}
      pushBtn.onclick=()=>enablePush(reg,d.me.id,pushBtn,pushMsg);
      noticeUser=String(d.me.id);await loadItems();await pollNotices();
      setInterval(()=>{if(!document.hidden)loadItems()},30000);
      setInterval(pollNotices,15000);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden){pollNotices();showIncoming()}});
    }catch{}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
