(() => {
  const rpc=async(op,args={})=>{
    const r=await fetch('/api/rpc',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,args})});
    const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Lỗi kết nối');return d;
  };
  const page=document.body.hasAttribute('data-notifications-page');
  const icons={new_message:'💬',work_invite:'📨',feed_like:'👍',feed_comment:'💬',feed_reply:'↩',feed_comment_reaction:'❤️',matching_job:'🛠',worker_call:'📞'};
  const iconFor=type=>icons[type]||'🔔';
  const b64=s=>Uint8Array.from(atob((s+'='.repeat((4-s.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const ios=()=>/iPhone|iPad|iPod/i.test(navigator.userAgent);
  const mobile=()=>navigator.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const desktop=()=>matchMedia('(min-width: 1024px)').matches&&!mobile()&&!standalone();
  const safeUrl=value=>{try{const u=new URL(value||'/',location.origin);return u.origin===location.origin?u.href:location.origin+'/'}catch{return location.origin+'/'}};
  let uid='',polling=false,incoming=null,noticeTimer,items=[],unread=false,loading=false,reg=null;
  let panel=null,panelUnread=false,panelSignature='',panelRequest=0;
  function showIncoming(){
    if(!incoming||document.hidden||page)return;
    if(desktop()){incoming=null;return}
    if(document.querySelector('dialog[open], .tv-notice-shade')){clearTimeout(noticeTimer);noticeTimer=setTimeout(showIncoming,2000);return}
    const item=incoming;incoming=null;
    const d=document.createElement('dialog');d.id='tv-incoming';d.setAttribute('aria-label','Thông báo mới');
    d.innerHTML='<style>#tv-incoming{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(400px,calc(100vw - 32px));max-height:80dvh;overflow:auto;border:1px solid #eee2bd;border-radius:20px;padding:24px;background:#fffdf7;color:#29271f;text-align:center;box-shadow:0 16px 50px #0003;font:16px system-ui}#tv-incoming::backdrop{background:#17140e80;backdrop-filter:blur(2px)}#tv-incoming p{white-space:pre-wrap;overflow-wrap:anywhere;color:#625f57}#tv-incoming footer{display:flex;justify-content:center;gap:8px;margin-top:18px}#tv-incoming button{border:0;border-radius:20px;padding:9px 14px;font:600 14px system-ui;cursor:pointer}#tv-incoming .primary{background:#a9790c;color:white}</style><div style="font-size:30px">🔔</div><h2></h2><p></p><footer><button type="button" data-close>Đóng</button><button type="button" class="primary" data-open>Xem chi tiết</button></footer>';
    d.querySelector('h2').textContent=item.title||'Thông báo mới';d.querySelector('p').textContent=item.body||'Bạn có thông báo mới.';
    d.querySelector('[data-close]').onclick=()=>d.close();
    d.querySelector('[data-open]').onclick=async()=>{try{await rpc('notification_read',{id:item.id})}catch{}d.close();location.href=safeUrl(item.url)};
    d.onclose=()=>{d.remove();refreshBadge();showIncoming()};document.body.append(d);d.showModal();
  }
  async function poll(){
    if(document.hidden||polling||!uid)return;polling=true;
    try{
      const key='tv_notice_cursor_'+uid;let saved=null;
      try{const v=sessionStorage.getItem(key);if(v!==null&&Number.isSafeInteger(Number(v)))saved=Number(v)}catch{}
      const r=await rpc('notifications_poll',saved===null?{}:{after:saved});
      try{sessionStorage.setItem(key,String(r.lastId||0))}catch{}
      const fresh=(r.items||[]).filter(x=>!(x.type==='new_message'&&x.data?.conversationId&&
        ((typeof CH!=='undefined'&&CH.open&&CH.cur===x.data.conversationId)||location.hash==='#chat-'+x.data.conversationId)));
      if(fresh.length&&!page&&!desktop()){incoming=fresh[0];showIncoming()}
      if(page)await loadList();else await refreshBadge();
    }catch{}finally{polling=false}
  }
  function shell(){
    if(document.getElementById('tv-notify-root'))return;
    const root=document.createElement('div');root.id='tv-notify-root';
    root.innerHTML='<style>#tv-notify-root{position:relative;display:inline-flex;align-items:center;margin-left:auto}#tv-nbtn{position:relative;width:40px;height:40px;border:0;border-radius:50%;background:transparent;color:#172033;display:grid;place-items:center;cursor:pointer}#tv-nbtn svg{width:23px;height:23px;fill:currentColor}#tv-nbadge{position:absolute;top:0;right:0;min-width:18px;height:18px;padding:0 3px;box-sizing:border-box;border-radius:20px;background:#b42318;color:white;font:700 11px/18px system-ui;text-align:center}#tv-nbadge[hidden]{display:none}</style><button id="tv-nbtn" type="button" aria-label="Thông báo" title="Thông báo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6-1.7-1.8V10a5.3 5.3 0 0 0-4.3-5.2V4a1 1 0 1 0-2 0v.8A5.3 5.3 0 0 0 6.7 10v4.2L5 16v1h14v-1Z"/></svg><span id="tv-nbadge" hidden>0</span></button>';
    root.querySelector('button').onclick=()=>{
      if(desktop()){togglePanel();return}
      const from=location.pathname+location.search+location.hash;
      location.href='/notifications.html?from='+encodeURIComponent(from);
    };
    const mount=()=>{const nav=document.querySelector('#nav');if(nav){if(root.parentElement!==nav)nav.insertBefore(root,nav.querySelector('.me')||null)}else if(!root.isConnected)document.body.append(root)};
    mount();new MutationObserver(mount).observe(document.querySelector('header')||document.body,{childList:true,subtree:true});
    const syncLayout=()=>{
      const enabled=desktop();document.body.classList.toggle('tv-desktop-notifications',enabled);
      const b=root.querySelector('button');
      if(enabled){
        if(!document.querySelector('#tv-notify-css')){const link=document.createElement('link');link.id='tv-notify-css';link.rel='stylesheet';link.href='/notifications-dropdown.css';document.head.append(link)}
        b.setAttribute('aria-controls','tv-notify-panel');b.setAttribute('aria-expanded',String(!!panel&&!panel.hidden));
      }else{closePanel();b.removeAttribute('aria-controls');b.removeAttribute('aria-expanded')}
      if(enabled)positionPanel();
    };
    syncLayout();window.addEventListener('resize',syncLayout);
    window.addEventListener('scroll',positionPanel,{passive:true,capture:true});
    document.addEventListener('pointerdown',e=>{if(panel&&!panel.hidden&&!panel.contains(e.target)&&!root.contains(e.target))closePanel()});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!panel.hidden){closePanel();root.querySelector('button').focus()}});
  }
  function positionPanel(){
    if(!panel||panel.hidden)return;
    const b=document.querySelector('#tv-nbtn');if(!b)return;
    const r=b.getBoundingClientRect(),top=Math.max(8,Math.round(r.bottom+8));
    panel.style.top=top+'px';panel.style.right=Math.max(12,Math.round(window.innerWidth-r.right))+'px';
    panel.style.maxHeight=Math.max(120,window.innerHeight-top-12)+'px';
  }
  function closePanel(){
    if(panel)panel.hidden=true;
    document.querySelector('#tv-nbtn')?.setAttribute('aria-expanded','false');
  }
  function togglePanel(){
    if(panel&&!panel.hidden){closePanel();return}
    if(!panel){
      panel=document.createElement('section');panel.id='tv-notify-panel';panel.hidden=true;
      panel.setAttribute('aria-label','Thông báo');
      panel.innerHTML='<div class="tv-np-head"><h2>Thông báo</h2><button type="button" data-read-all>Đọc hết</button></div><div class="tv-np-tabs"><button type="button" data-all>Tất cả</button><button type="button" data-unread>Chưa đọc</button></div><div class="tv-np-list" aria-live="polite"></div><a class="tv-np-footer">Xem tất cả thông báo</a>';
      document.body.append(panel);
      panel.querySelector('[data-all]').onclick=()=>{panelUnread=false;panelSignature='';renderPanel()};
      panel.querySelector('[data-unread]').onclick=()=>{panelUnread=true;panelSignature='';renderPanel()};
      panel.querySelector('[data-read-all]').onclick=async()=>{
        try{await rpc('notification_read_all');await refreshBadge(true)}catch(e){panel.querySelector('.tv-np-list').textContent=e.message}
      };
    }
    panel.querySelector('.tv-np-footer').href='/notifications.html?from='+encodeURIComponent(location.pathname+location.search+location.hash);
    panel.hidden=false;document.querySelector('#tv-nbtn')?.setAttribute('aria-expanded','true');
    positionPanel();panelSignature='';renderPanel();refreshBadge(true);
  }
  function renderPanel(){
    if(!panel||panel.hidden)return;
    const visible=items.filter(x=>!panelUnread||!x.read_at),sig=JSON.stringify([panelUnread,visible]);
    if(sig===panelSignature)return;panelSignature=sig;
    panel.querySelector('[data-all]').setAttribute('aria-pressed',String(!panelUnread));
    panel.querySelector('[data-unread]').setAttribute('aria-pressed',String(panelUnread));
    const list=panel.querySelector('.tv-np-list'),scroll=list.scrollTop;list.replaceChildren();
    if(!visible.length){const p=document.createElement('p');p.className='tv-np-empty';p.textContent=panelUnread?'Bạn đã đọc hết thông báo.':'Chưa có thông báo.';list.append(p);return}
    let previous='';
    for(const x of visible){
      const group=groupName(x.created_at);
      if(group!==previous){const h=document.createElement('h3');h.textContent=group;list.append(h);previous=group}
      const row=document.createElement('button');row.type='button';row.className='tv-np-row'+(x.read_at?'':' is-unread');
      const avatar=document.createElement('span');avatar.className='tv-np-avatar';avatar.textContent=iconFor(x.type);
      if(/^\/api\/img\?id=[a-f0-9]{24}$/.test(x.actor?.photo||'')){
        const img=document.createElement('img');img.src=x.actor.photo;img.alt='';img.onerror=()=>img.remove();avatar.textContent='';avatar.append(img);
      }
      const copy=document.createElement('span');copy.className='tv-np-copy';
      const title=document.createElement('strong'),body=document.createElement('span'),time=document.createElement('small');
      title.textContent=x.title||'Thông báo';body.textContent=x.body||'';time.textContent=age(x.created_at);
      copy.append(title,body,time);row.append(avatar,copy);
      if(!x.read_at){const dot=document.createElement('span');dot.className='tv-np-dot';dot.setAttribute('aria-label','Chưa đọc');row.append(dot)}
      row.onclick=async()=>{
        row.disabled=true;
        try{await rpc('notification_read',{id:x.id});closePanel();location.href=safeUrl(x.url)}
        catch(e){row.disabled=false;const message=document.createElement('p');message.className='tv-np-empty';message.textContent=e.message;list.prepend(message)}
      };
      list.append(row);
    }
    list.scrollTop=scroll;
  }
  async function refreshBadge(reportError=false){
    const b=document.querySelector('#tv-nbadge');if(!b)return;
    try{const r=await rpc('notifications_list');b.hidden=!r.unread;b.textContent=r.unread>99?'99+':String(r.unread||0);
      if(!page){items=r.items||[];renderPanel()}
    }catch(e){if(reportError&&panel&&!panel.hidden)panel.querySelector('.tv-np-list').textContent='Không tải được thông báo. Hãy thử mở lại.'}
  }
  const status=message=>{const el=document.querySelector('#notice-status');if(el)el.textContent=message};
  function dayKey(ts){const d=new Date(Number(ts));return Number.isNaN(d.getTime())?'':d.toLocaleDateString('sv-SE')}
  function groupName(ts){
    const now=new Date(),yesterday=new Date();yesterday.setDate(now.getDate()-1);
    const key=dayKey(ts);return key===dayKey(now)?'Hôm nay':key===dayKey(yesterday)?'Hôm qua':'Trước đó';
  }
  function age(ts){
    const n=Math.max(0,Date.now()-Number(ts));return n<60000?'Vừa xong':n<3600000?Math.floor(n/60000)+' phút trước':n<86400000?Math.floor(n/3600000)+' giờ trước':new Date(Number(ts)).toLocaleDateString('vi-VN');
  }
  async function change(op,id){
    try{await rpc(op,id==null?{}:{id});await loadList()}catch(e){status(e.message)}
  }
  function render(){
    const list=document.querySelector('#notice-list'),query=document.querySelector('#notice-search').value.trim().toLocaleLowerCase('vi');
    const visible=items.filter(x=>(!unread||!x.read_at)&&(!query||((x.title||'')+' '+(x.body||'')).toLocaleLowerCase('vi').includes(query)));
    list.replaceChildren();if(!visible.length){const p=document.createElement('p');p.className='notice-empty';p.textContent=query?'Không tìm thấy thông báo.':unread?'Bạn đã đọc hết thông báo.':'Chưa có thông báo.';list.append(p);return}
    const groups=new Map();
    for(const x of visible){
      const name=groupName(x.created_at);let group=groups.get(name);
      if(!group){group=document.createElement('section');group.className='notice-group';const h=document.createElement('h2');h.textContent=name;group.append(h);list.append(group);groups.set(name,group)}
      const row=document.createElement('article');row.className='notice-item'+(x.read_at?'':' unread');
      const avatar=document.createElement('span');avatar.className='notice-avatar';avatar.textContent=iconFor(x.type);
      if(/^\/api\/img\?id=[a-f0-9]{24}$/.test(x.actor?.photo||'')){
        avatar.textContent='';const img=document.createElement('img');img.src=x.actor.photo;img.alt='';img.onerror=()=>{img.remove();avatar.textContent=iconFor(x.type)};avatar.append(img);
        const badge=document.createElement('span');badge.className='notice-badge';badge.textContent=iconFor(x.type);avatar.append(badge);
      }
      const content=document.createElement('button');content.type='button';content.className='notice-content';
      const title=document.createElement('strong'),body=document.createElement('span'),time=document.createElement('time');
      title.textContent=x.title||'Thông báo';body.textContent=x.body||'';time.textContent=age(x.created_at);
      content.append(title,body,time);content.onclick=async()=>{try{await rpc('notification_read',{id:x.id})}catch(e){status(e.message);return}location.href=safeUrl(x.url)};
      const menu=document.createElement('details');menu.className='notice-menu-wrap';const summary=document.createElement('summary');summary.textContent='•••';summary.setAttribute('aria-label','Tùy chọn thông báo');
      const actions=document.createElement('div');actions.className='notice-menu';
      if(!x.read_at){const b=document.createElement('button');b.type='button';b.textContent='Đánh dấu đã đọc';b.onclick=()=>change('notification_read',x.id);actions.append(b)}
      const del=document.createElement('button');del.type='button';del.textContent='Xóa thông báo';del.onclick=()=>{if(confirm('Xóa thông báo này?'))change('notification_delete',x.id)};actions.append(del);menu.append(summary,actions);
      row.append(avatar,content,menu);group.append(row);
    }
  }
  async function loadList(){
    if(!page||loading)return;loading=true;
    try{const r=await rpc('notifications_list');items=r.items||[];render()}catch(e){status(e.message)}finally{loading=false}
  }
  async function enablePush(button,message){
    button.disabled=true;message.textContent='Đang bật thông báo…';
    try{
      if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)||!window.isSecureContext)throw Error(ios()&&!standalone()?'Trên iPhone/iPad, hãy thêm Tìm thợ vào màn hình chính.':'Thiết bị này chưa hỗ trợ thông báo đẩy.');
      const perm=Notification.permission==='granted'?'granted':await Notification.requestPermission();if(perm!=='granted')throw Error('Bạn chưa cấp quyền thông báo.');
      reg=reg||await navigator.serviceWorker.register('/sw.js');
      const key=await rpc('push_key');if(!key.publicKey)throw Error('Máy chủ chưa cấu hình thông báo đẩy.');
      let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(key.publicKey)});
      await rpc('push_subscribe',{subscription:sub.toJSON()});message.textContent='Đã bật thông báo đẩy.';button.hidden=true;
    }catch(e){message.textContent=e.message}finally{button.disabled=false}
  }
  async function offerPush(){
    if(!uid||(!standalone()&&!mobile())||(ios()&&!standalone())||!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)||!window.isSecureContext||Notification.permission==='denied')return;
    try{if(Number(localStorage.getItem('tv_push_prompt_after_'+uid)||0)>Date.now())return}catch{}
    try{reg=reg||await navigator.serviceWorker.register('/sw.js');if(await reg.pushManager.getSubscription())return}catch{return}
    if(document.querySelector('#tv-push-prompt'))return;
    const p=document.createElement('aside');p.id='tv-push-prompt';p.style.cssText='position:fixed;left:12px;right:12px;bottom:80px;z-index:10000;background:white;color:#29271f;border:1px solid #e4d9bc;border-radius:14px;padding:14px;box-shadow:0 6px 24px #0003;font:14px system-ui';
    p.innerHTML='<p><b>Bật thông báo Tìm thợ?</b><br>Nhận tin nhắn và yêu cầu thuê trên điện thoại.</p><button type="button" data-later>Để sau</button> <button type="button" data-on>Bật thông báo</button><p data-message role="status"></p>';
    p.querySelector('[data-later]').onclick=()=>{try{localStorage.setItem('tv_push_prompt_after_'+uid,String(Date.now()+7*86400000))}catch{}p.remove()};
    p.querySelector('[data-on]').onclick=async e=>{const button=e.currentTarget;await enablePush(button,p.querySelector('[data-message]'));if(button.hidden)p.remove()};document.body.append(p);
  }
  function setupPage(me){
    const $=s=>document.querySelector(s);
    const fallback=me.role==='tho'?'/worker.html':me.role==='sup'?'/supplier.html':'/owner.html';
    let from=new URLSearchParams(location.search).get('from')||fallback;
    try{const u=new URL(from,location.origin);from=u.origin===location.origin&&u.pathname!=='/notifications.html'?u.pathname+u.search+u.hash:fallback}catch{from=fallback}
    $('#notice-back').onclick=()=>{location.href=from};
    $('#notice-search-toggle').onclick=()=>{const s=$('#notice-search'),b=$('#notice-search-toggle');s.hidden=!s.hidden;b.setAttribute('aria-expanded',String(!s.hidden));if(!s.hidden)s.focus();else{s.value='';render()}};
    $('#notice-search').oninput=render;
    const filter=value=>{unread=value;$('#notice-all').classList.toggle('active',!value);$('#notice-unread').classList.toggle('active',value);$('#notice-all').setAttribute('aria-pressed',String(!value));$('#notice-unread').setAttribute('aria-pressed',String(value));render()};
    $('#notice-all').onclick=()=>filter(false);$('#notice-unread').onclick=()=>filter(true);
    $('#notice-read-all').onclick=()=>change('notification_read_all');
    $('#notice-push').onclick=()=>enablePush($('#notice-push'),$('#notice-status'));
    if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').then(async r=>{
      reg=r;if(await r.pushManager?.getSubscription()){$('#notice-push').hidden=true;status('Đã bật thông báo đẩy trên thiết bị này.')}
    }).catch(()=>{});
  }
  async function init(){
    try{
      const d=await rpc('load');if(!d.me){if(page)location.replace('/');return}
      uid=String(d.me.id);if(page){setupPage(d.me);await loadList()}else{shell();await refreshBadge();offerPush()}
      await poll();setInterval(poll,15000);setInterval(()=>{if(!document.hidden){if(page)loadList();else refreshBadge()}},30000);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden){poll();showIncoming()}});
    }catch(e){if(page)status(e.message||'Không tải được thông báo.')}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
