// Thợ chủ động cập nhật vị trí hoạt động khi sẵn sàng nhận việc.
async function workerRefreshLocation(button){
  if(!navigator.geolocation){showNoticeBox("Thiết bị không hỗ trợ vị trí","Bạn vẫn có thể dùng tìm theo tỉnh/thành.");return;}
  button.disabled=true;const original=button.textContent;button.textContent="Đang lấy vị trí…";
  try{
    const p=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:true,timeout:15000,maximumAge:0}));
    const r=await api("worker_location_save",{lat:p.coords.latitude,lng:p.coords.longitude});
    const w=myShop();if(w){w.serviceLat=p.coords.latitude;w.serviceLng=p.coords.longitude;w.serviceLocationAt=r.locationAt;}
    showNoticeBox("Đã cập nhật vị trí","Khách có thể tìm bạn theo khoảng cách từ vị trí vừa lưu.");
  }catch{showNoticeBox("Chưa cập nhật được vị trí","Kiểm tra quyền vị trí và GPS rồi thử lại.");}
  finally{button.disabled=false;button.textContent=original;}
}
