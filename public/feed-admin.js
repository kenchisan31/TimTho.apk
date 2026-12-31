// Chỉ hiển thị khi máy chủ xác nhận quyền quản trị.
(async()=>{
  const rpc=async(op,args={})=>{
    const r=await fetch("/api/rpc",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({op,args})});
    const d=await r.json();if(!r.ok)throw Error(d.error||"Có lỗi xảy ra.");return d;
  };
  let data;try{data=await rpc("feed_moderation");}catch{return;}
  const section=document.createElement("section");section.className="in";document.body.append(section);
  function draw(items){
    section.replaceChildren();const h=document.createElement("h2");h.textContent="Báo cáo bảng tin";section.append(h);
    if(!items.length){const p=document.createElement("p");p.textContent="Chưa có báo cáo.";section.append(p);}
    for(const item of items){
      const card=document.createElement("article");card.className="card";section.append(card);
      for(const [tag,value] of [["h3",item.title],["p",item.author+" · "+item.city],["p",item.body],["p","Lý do: "+item.reason]]){
        const el=document.createElement(tag);el.textContent=value;card.append(el);
      }
      const button=document.createElement("button");button.className="btn g";button.textContent=item.hidden?"Hiện lại bài":"Ẩn bài";card.append(button);
      button.onclick=async()=>{button.disabled=true;try{await rpc("feed_moderation",{id:item.id,hidden:!item.hidden});draw((await rpc("feed_moderation")).items);}catch(e){button.textContent=e.message;button.disabled=false;}};
    }
  }
  draw(data.items);
})();
