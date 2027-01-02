// Reuse the area previously chosen for finding workers or the worker's service base.
let marketRanking = null, marketRankPending = null, marketRankTime = 0, marketSave = Promise.resolve(true);
let marketRevision=0, marketDraw=null;
async function loadMarketRanking(draw, force=false) {
  marketDraw=draw;
  await marketSave;
  if (!force && marketRanking && Date.now()-marketRankTime < 30000) { draw(); return; }
  const revision=marketRevision;
  if (!marketRankPending || marketRankPending.revision!==revision) {
    const promise=(async()=>{
      const r=await api("market_rank");
      if(revision!==marketRevision)return;
      const known=new Set(DB.workers.map(w=>Number(w.id)));
      if((r.items||[]).some(x=>!known.has(Number(x.id)))) await loadAll();
      if(revision!==marketRevision)return;
      marketRanking={...r,byId:new Map((r.items||[]).map((x,i)=>[Number(x.id),{...x,order:i}]))};
      marketRankTime=Date.now();
    })();
    marketRankPending={revision,promise};
  }
  const pending=marketRankPending;
  try { await pending.promise; }
  catch {
    const status=document.getElementById("market-location-status");
    if(status)status.textContent="Chưa tải được thứ tự gian hàng. Hãy thử làm mới.";
  } finally {
    if(marketRankPending===pending)marketRankPending=null;
  }
  if(revision===marketRevision&&marketRanking)draw();
}
function rankedShops(shops) {
  if (!marketRanking) return shops;
  const ranks=marketRanking.byId;
  return shops.sort((a,b)=>(ranks.get(Number(a.id))?.order??Infinity)-(ranks.get(Number(b.id))?.order??Infinity)||b.id-a.id);
}
function marketShopOptions(w) {
  const r=marketRanking?.byId.get(Number(w.id));
  return { distanceKm:r?.distanceKm??null, sameCity:!!r?.sameCity, isNew:!!r?.isNew };
}
function marketLocationBar() {
  return '<div class="mu" style="margin:8px 0"><span id="market-location-status">Đang kiểm tra khu vực ưu tiên…</span> <button type="button" class="btn g" id="market-location-change">Cập nhật vị trí</button> <button type="button" class="btn g" id="market-refresh">Làm mới</button></div>';
}
function bindMarketLocation(draw) {
  const button=document.getElementById("market-location-change"), status=document.getElementById("market-location-status");
  if(!button||!status)return;
  if(marketRanking)status.textContent=marketRanking.hasLocation
    ?(marketRanking.area?"Khu vực ưu tiên: "+marketRanking.area+". ":"")+(marketRanking.hasCoordinates?"Ưu tiên gần bạn và mới đăng.":"Ưu tiên cùng tỉnh/thành và mới đăng.")
    :"Chưa có vị trí ưu tiên. Đang hiển thị gian hàng mới nhất.";
  const refresh=document.getElementById("market-refresh");
  if(refresh)refresh.onclick=()=>loadMarketRanking(draw,true);
  button.onclick=async()=>{
    if(!navigator.geolocation){status.textContent="Thiết bị không hỗ trợ định vị.";return;}
    button.disabled=true;status.textContent="Đang lấy vị trí…";
    try {
      const p=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:true,timeout:15000,maximumAge:30000}));
      const saved=await saveMarketArea({lat:p.coords.latitude,lng:p.coords.longitude});
      if(!saved)throw Error("Không lưu được vị trí.");
      await loadMarketRanking(draw,true);
    } catch { status.textContent="Chưa lấy được vị trí. Kiểm tra quyền vị trí rồi thử lại."; }
    finally {button.disabled=false;}
  };
}
function saveMarketArea(area) {
  marketRevision++;marketRankTime=0;marketRanking=null;
  marketSave=marketSave.then(async()=>{
    const a={...area};
    await api("market_location_save",a);
    if(a.lat!=null&&!a.city && typeof cityFromCoordinates==="function"){
      const lat=Math.round(a.lat*100)/100,lng=Math.round(a.lng*100)/100;
      cityFromCoordinates(lat,lng).then(city=>city&&api("market_location_save",{lat,lng,city,enrich:true})).catch(()=>{});
    }
    return true;
  }).catch(()=>false);
  return marketSave;
}
// Refresh while the market is open, including after returning to the tab.
function refreshOpenMarket() {
  if(!document.hidden&&document.getElementById("market-location-status")&&marketDraw)
    loadMarketRanking(marketDraw,true);
}
setInterval(refreshOpenMarket,60000);
document.addEventListener("visibilitychange",refreshOpenMarket);
