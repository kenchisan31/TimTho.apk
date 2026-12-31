// Centered, accessible dialogs shared by all Tìm thợ web pages.
(() => {
  const queue=[];
  let active=false;
  const style=document.createElement('style');
  style.textContent=`
    .tt-dialog{position:fixed;inset:0;margin:auto;box-sizing:border-box;width:min(420px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);overflow:auto;border:1px solid #e9dfc7;border-radius:20px;padding:22px;background:#fffdf8;color:#29271f;box-shadow:0 18px 55px #30241035;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
    .tt-dialog::backdrop{background:#211b1280;backdrop-filter:blur(2px)}
    .tt-dialog h2{font-size:21px;line-height:1.3;margin:0 0 10px;color:#29271f}
    .tt-dialog p{margin:0 0 14px;color:#625e54;white-space:pre-wrap;overflow-wrap:anywhere}
    .tt-dialog .tt-dialog-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:50%;background:#ffedb8;color:#946600;font-weight:800;font-size:23px;margin-bottom:12px}
    .tt-dialog .tt-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;flex-wrap:wrap}
    .tt-dialog button{font:600 15px/1.3 system-ui;border:1px solid #e5d9bb;border-radius:12px;background:#fffdf8;color:#66552e;min-height:42px;padding:8px 15px;cursor:pointer}
    .tt-dialog button.tt-primary{background:#a77700;border-color:#a77700;color:white}
    .tt-dialog button.tt-danger{background:#a83226;border-color:#a83226;color:white}
    .tt-dialog input,.tt-dialog textarea{box-sizing:border-box;width:100%;padding:11px 12px;border:1px solid #d9cba8;border-radius:11px;background:white;color:#29271f;font:16px/1.4 system-ui}
    .tt-dialog .tt-city-list{display:grid;gap:4px;max-height:min(34vh,290px);overflow:auto;margin-top:8px;overscroll-behavior:contain}
    .tt-dialog .tt-city-list button{text-align:left;width:100%;min-height:38px;padding:8px 10px;background:white}
    .tt-dialog .tt-city-list button[aria-pressed=true]{background:#ffedb8;border-color:#b88a23}
    .tt-dialog :focus-visible{outline:2px solid #a77700;outline-offset:2px}
    @media(max-width:520px){.tt-dialog{padding:18px;border-radius:17px}.tt-dialog h2{font-size:20px}}
  `;
  (document.head||document.documentElement).append(style);
  const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
  function enqueue(options){return new Promise(resolve=>{queue.push({options,resolve});next()})}
  function next(){
    if(active||!queue.length||!document.body)return;
    active=true;
    const {options:o,resolve}=queue.shift(),d=document.createElement('dialog');d.className='tt-dialog';
    d.setAttribute('aria-labelledby','tt-dialog-title');
    const icon=document.createElement('div');icon.className='tt-dialog-icon';icon.setAttribute('aria-hidden','true');icon.textContent=o.kind==='city'?'⌖':o.kind==='alert'?'!':'?';
    const title=document.createElement('h2');title.id='tt-dialog-title';title.textContent=o.title;d.append(icon,title);
    if(o.message){const p=document.createElement('p');p.textContent=o.message;d.append(p)}
    let input,selected=o.value||'';
    if(o.kind==='prompt'){
      input=document.createElement('textarea');input.rows=3;input.maxLength=500;input.value=selected;input.placeholder=o.placeholder||'Nhập nội dung…';input.setAttribute('aria-label',o.title);d.append(input);
    }
    if(o.kind==='city'){
      input=document.createElement('input');input.type='search';input.placeholder='Tìm tỉnh/thành…';input.setAttribute('aria-label','Tìm tỉnh/thành');d.append(input);
      const list=document.createElement('div');list.className='tt-city-list';d.append(list);
      const provinces=typeof PROV!=='undefined'?PROV:[];
      const render=()=>{
        list.replaceChildren();const query=fold(input.value.trim());
        const rows=[['',''],...provinces].filter(([name,aliases])=>!query||fold(name+' '+(aliases||'')).includes(query));
        for(const [name] of rows){const b=document.createElement('button');b.type='button';b.textContent=name||'Tất cả khu vực';b.setAttribute('aria-pressed',String(selected===name));b.onclick=()=>{selected=name;render()};list.append(b)}
        if(!rows.length){const p=document.createElement('p');p.textContent='Không tìm thấy tỉnh/thành.';list.append(p)}
      };input.oninput=render;render();
    }
    const actions=document.createElement('div');actions.className='tt-dialog-actions';
    let result=o.kind==='alert'?true:null;
    function finish(value){result=value;d.close()}
    if(o.kind!=='alert'){
      const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Hủy';cancel.onclick=()=>finish(o.kind==='confirm'?false:null);actions.append(cancel);
    }
    const ok=document.createElement('button');ok.type='button';ok.className='tt-primary';
    if(o.kind==='confirm'&&/x[óo]a|hủy|huỷ/i.test(o.title))ok.classList.add('tt-danger');
    ok.textContent=o.kind==='city'?'Áp dụng':o.kind==='alert'?'Đóng':'Xác nhận';
    ok.onclick=()=>finish(o.kind==='city'?selected:o.kind==='prompt'?input.value:true);actions.append(ok);d.append(actions);
    d.oncancel=()=>{result=o.kind==='confirm'?false:null};
    d.onclose=()=>{d.remove();active=false;resolve(result);next()};
    d.onclick=e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){result=o.kind==='confirm'?false:null;d.close()}};
    document.body.append(d);d.showModal();
    // Keep the mobile keyboard closed until the user taps the field.
    ok.focus({preventScroll:true});
  }
  window.TimDialog={
    confirm:message=>enqueue({kind:'confirm',title:String(message)}),
    prompt:(title,value='',placeholder='')=>enqueue({kind:'prompt',title,value,placeholder}),
    city:(value='')=>enqueue({kind:'city',title:'Tỉnh/thành ưu tiên',message:'Chọn khu vực muốn xem bài viết trước.',value}),
    alert:(title,message='')=>enqueue({kind:'alert',title,message})
  };
  window.showNoticeBox=(title,message)=>{TimDialog.alert(title,message)};
  window.alert=message=>window.showNoticeBox('Thông báo',message);
  document.addEventListener('DOMContentLoaded',next);
})();
