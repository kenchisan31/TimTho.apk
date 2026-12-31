function workActions(c) {
  return (c.work||[]).map(w=>{
    const buyer=isBuyer(), buttons=[];
    const add=(label,action)=>buttons.push(`<button type="button" class="btn g" data-work-action="${action}" data-work-id="${esc(w.id)}">${label}</button>`);
    if(w.type==="job"&&buyer){add("Hoàn thành","job-done");add("Hủy việc","job-cancel");}
    if(w.type==="contract"){
      if(buyer&&w.status==="accepted")add("Bắt đầu","in_progress");
      if(!buyer&&w.status==="in_progress")add("Báo hoàn thành","completion_requested");
      if(buyer&&["completion_requested","disputed"].includes(w.status))add("Hoàn thành","completed");
      if((buyer&&["proposed","accepted","in_progress","completion_requested","disputed"].includes(w.status))||
        (!buyer&&w.status==="proposed"))add("Hủy hợp đồng","cancelled");
      if(!buyer&&w.status==="proposed")add("Chấp nhận","accepted");
    }
    return `<div class="card" style="margin:8px 0"><b>${esc(w.title)}</b><div class="mu">${w.type==="job"?"Công việc":"Hợp đồng"} · ${esc(w.status)}</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${buttons.join("")}</div></div>`;
  }).join("");
}
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-work-action]");if(!b)return;
  const action=b.dataset.workAction,id=b.dataset.workId;
  if(!await TimDialog.confirm(action.includes("cancel")?"Xác nhận hủy công việc?":"Xác nhận cập nhật trạng thái công việc?"))return;
  b.disabled=true;
  try{
    if(action==="job-done")await api("job_done_confirm",{job:Number(id)});
    else if(action==="job-cancel")await api("job_cancel",{job:Number(id)});
    else await api("contract_status",{id,status:action});
    await loadAll();chatDraw();
  }catch(err){b.disabled=false;alert(viErr(err))}
});
async function requestAccountDeletion() {
  const b=$("#delacct");if(b)b.disabled=true;
  try{
    const r=await api("account_work_pending");
    if(r.items?.length){
      const shade=document.createElement("div");shade.className="tv-notice-shade";
      const box=document.createElement("section");box.className="tv-notice-box";
      box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");
      const title=document.createElement("h2");title.textContent="Còn công việc chưa kết thúc";box.append(title);
      const text=document.createElement("p");text.textContent="Mở cuộc trò chuyện và chọn Hoàn thành hoặc Hủy đơn trước khi xóa tài khoản.";box.append(text);
      for(const item of r.items){
        const row=document.createElement("div");row.style.cssText="margin:8px 0;display:flex;align-items:center;gap:8px;justify-content:space-between";
        const name=document.createElement("span");name.textContent=item.title;row.append(name);
        const open=document.createElement("button");open.className="btn g";open.textContent="Mở tin nhắn";
        open.onclick=async()=>{open.disabled=true;try{
          const x=await api("account_work_open",{type:item.type,id:item.id});
          await refreshChats();shade.remove();CH={open:true,cur:x.conv};setChatActivity();
          if(location.hash!=="#chat-"+x.conv)location.hash="chat-"+x.conv;else chatDraw();
        }catch(err){open.disabled=false;alert(viErr(err))}};
        row.append(open);box.append(row);
      }
      const close=document.createElement("button");close.className="btn";close.textContent="Quay lại";close.onclick=()=>shade.remove();box.append(close);
      shade.append(box);document.body.append(shade);close.focus();return;
    }
    if(!await TimDialog.confirm("Xóa vĩnh viễn tài khoản và dữ liệu liên quan? Bạn sẽ được đăng xuất và không thể hoàn tác."))return;
    await api("delete_account");S=null;location.replace("/index.html?account_deleted=1#login");
  }catch(err){alert("Không xóa được tài khoản: "+viErr(err))}
  finally{if(b)b.disabled=false}
}
