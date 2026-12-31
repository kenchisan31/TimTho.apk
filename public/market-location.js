// Reuse the area previously chosen for finding workers or the worker's service base.
let marketRanking = null, marketRankPending = null, marketRankTime = 0, marketSave = Promise.resolve();
function loadMarketRanking(draw) {
  if (marketRanking && Date.now()-marketRankTime < 30000) { draw(); return; }
  if (!marketRankPending) marketRankPending = marketSave.then(()=>api("market_rank")).then(r => {
    marketRanking = { ...r, byId:new Map((r.items||[]).map((x,i)=>[Number(x.id),{...x,order:i}])) };
    marketRankTime = Date.now();
  }).catch(()=>{}).finally(()=>{marketRankPending=null});
  marketRankPending.then(draw);
}
function rankedShops(shops) {
  if (!marketRanking?.hasLocation) return shops;
  const ranks=marketRanking.byId;
  return shops.sort((a,b)=>(ranks.get(Number(a.id))?.order??Infinity)-(ranks.get(Number(b.id))?.order??Infinity)||b.id-a.id);
}
function marketShopOptions(w) {
  const r=marketRanking?.byId.get(Number(w.id));
  return { distanceKm:r?.distanceKm??null, sameCity:!!r?.sameCity };
}
function marketLocationBar() {
  return '<div class="mu" style="margin:8px 0"><span id="market-location-status">Ưu tiên gian hàng theo vị trí đã chọn khi tìm thợ.</span> <button type="button" class="btn g" id="market-location-change">Cập nhật vị trí</button></div>';
}
function bindMarketLocation(draw) {
  const button=document.getElementById("market-location-change"), status=document.getElementById("market-location-status");
  if(!button||!status)return;
  if(marketRanking?.hasLocation)status.textContent=marketRanking.hasCoordinates?"Đang ưu tiên gian hàng gần vị trí đã lưu.":"Đang ưu tiên gian hàng cùng tỉnh/thành.";
  button.onclick=async()=>{
    if(!navigator.geolocation){status.textContent="Thiết bị không hỗ trợ định vị.";return;}
    button.disabled=true;status.textContent="Đang lấy vị trí…";
    try {
      const p=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:true,timeout:15000,maximumAge:30000}));
      await saveMarketArea({lat:p.coords.latitude,lng:p.coords.longitude});
      marketRankTime=0;loadMarketRanking(draw);
    } catch { status.textContent="Chưa lấy được vị trí. Kiểm tra quyền vị trí rồi thử lại."; }
    finally {button.disabled=false;}
  };
}
function saveMarketArea(area) {
  marketSave=marketSave.then(async()=>{
    const a={...area};
    await api("market_location_save",a);marketRankTime=0;marketRanking=null;
    if(a.lat!=null&&!a.city && typeof cityFromCoordinates==="function"){
      const lat=Math.round(a.lat*100)/100,lng=Math.round(a.lng*100)/100;
      cityFromCoordinates(lat,lng).then(city=>city&&api("market_location_save",{lat,lng,city,enrich:true})).catch(()=>{});
    }
  }).catch(()=>{});
  return marketSave;
}
