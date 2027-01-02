// Reuse the area previously chosen for finding workers or the worker's service base.
let marketRanking = null, marketRankPending = null, marketRankTime = 0, marketSave = Promise.resolve(true);
let marketRevision=0, marketDraw=null, marketRadius="", marketAutoAttempted=false;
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
  return shops.filter(w=>!marketRadius || (ranks.get(Number(w.id))?.distanceKm!=null && ranks.get(Number(w.id)).distanceKm<=Number(marketRadius)))
    .sort((a,b)=>(ranks.get(Number(a.id))?.order??Infinity)-(ranks.get(Number(b.id))?.order??Infinity)||a.id-b.id);
}
const marketFold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const marketAliases={
  "Sắt thép":["sắt","thép","thép hình","thép ống","sắt hộp"],
  "Xi măng, gạch, cát đá":["xi măng","gạch","cát","đá xây dựng","đá dăm","vữa"],
  "Sơn và chống thấm":["sơn","chống thấm","bột bả"],
  "Thiết bị vệ sinh":["thiết bị vệ sinh","bồn cầu","lavabo","chậu rửa","vòi sen"],
  "Điện, dây cáp":["dây điện","dây cáp","thiết bị điện","đèn","pin năng lượng","tấm pin","biến tần"],
  "Ống nước, phụ kiện":["ống nước","ống nhựa","phụ kiện nước","van nước"],
  "Gỗ, nội thất":["gỗ","nội thất","ván gỗ"],
  "Kính, nhôm":["kính","nhôm","kính cường lực"],
  "Phụ kiện nhôm kính, bản lề":["phụ kiện nhôm kính","bản lề","tay nắm","khóa cửa","ray trượt"],
  "Vật tư quảng cáo":["vật tư quảng cáo","mica","decal","bạt quảng cáo","chữ nổi","led quảng cáo"]
};
function marketMatchesCategory(w,category) {
  if(!category||w.cat===category)return true;
  const tags=(w.skills||[]).map(s=>" "+marketFold(s)+" ");
  return (marketAliases[category]||[]).some(term=>tags.some(tag=>tag.includes(" "+marketFold(term)+" ")));
}
function marketShopOptions(w) {
  const r=marketRanking?.byId.get(Number(w.id));
  return { locationEstimated:!!r?.locationEstimated, distanceKm:r?.distanceKm??null, sameCity:!!r?.sameCity, isNew:!!r?.isNew,
    locationUnknown:!!marketRanking?.hasCoordinates && !!r && r.distanceKm==null };
}
function marketLocationBar() {
  return '<div class="mu" style="margin:8px 0"><span id="market-location-status">Đang kiểm tra vị trí…</span> <button type="button" class="btn g" id="market-location-change">Lấy vị trí hiện tại</button> <button type="button" class="btn g" id="market-pick-city">Chọn tỉnh/thành</button> <label>Trong bán kính <select id="market-radius"><option value="">Tất cả</option><option value="5">5 km</option><option value="10">10 km</option><option value="25">25 km</option><option value="50">50 km</option><option value="100">100 km</option></select></label> <button type="button" class="btn g" id="market-refresh">Làm mới</button></div>';
}
function bindMarketLocation(draw) {
  const button=document.getElementById("market-location-change"), status=document.getElementById("market-location-status");
  if(!button||!status)return;
  if(marketRanking)status.textContent=marketRanking.hasLocation
    ?(marketRanking.area?"Khu vực: "+marketRanking.area+". ":"")+(marketRanking.hasCoordinates
      ? "Sắp xếp từ gần đến xa."+(marketRanking.precise?"":" Vị trí đã lưu còn gần đúng, hãy cập nhật để tính chính xác hơn.")
      : "Ưu tiên cùng tỉnh/thành. Lấy vị trí để tính khoảng cách.")
    :"Chưa có vị trí. Hãy lấy vị trí để xem cửa hàng gần nhất.";
  const radius=document.getElementById("market-radius");
  if(radius){
    radius.disabled=!marketRanking?.hasCoordinates;
    if(radius.disabled)marketRadius="";
    radius.value=marketRadius;
    radius.onchange=()=>{marketRadius=radius.value;draw()};
  }
  const city=document.getElementById("market-pick-city");
  if(city)city.onclick=async()=>{
    const value=await chooseMarketCity(marketRanking?.area||"");
    if(!value)return;
    if(await saveMarketArea({city:value}))await loadMarketRanking(draw,true);
    else status.textContent="Chưa lưu được tỉnh/thành. Hãy thử lại.";
  };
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
  if(marketRanking&&!marketRanking.hasLocation&&!marketAutoAttempted&&navigator.permissions&&navigator.geolocation){
    marketAutoAttempted=true;
    navigator.permissions.query({name:"geolocation"}).then(p=>{
      if(p.state==="granted"&&button.isConnected&&!marketRanking?.hasLocation)button.click();
    }).catch(()=>{});
  }
}
function chooseMarketCity(value) {
  return new Promise(resolve=>{
    const d=document.createElement("dialog");d.className="market-city-dialog";
    d.innerHTML='<form method="dialog"><h2>Chọn tỉnh/thành tìm mua</h2><label>Tỉnh/thành <select required></select></label><div class="feed-actions"><button value="cancel" formnovalidate>Hủy</button><button value="save">Lưu</button></div></form>';
    const select=d.querySelector("select");
    select.add(new Option("Chọn tỉnh/thành",""));
    for(const [name] of PROV)select.add(new Option(name,name));
    select.value=normCity(value);
    d.onclose=()=>{const result=d.returnValue==="save"?select.value:null;d.remove();resolve(result)};
    document.body.append(d);d.showModal();
  });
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
