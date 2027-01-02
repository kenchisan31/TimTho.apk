// Private search preferences are separate from public worker and shop profiles.
export function marketLocationOperations({ q, need, bad, canonCity }) {
  let ready;
  async function ensure() {
    if (!ready) ready = (async () => {
      const row = (await q("select to_regclass('public.market_locations') as name"))[0];
      if (!row?.name) await q(`create table if not exists market_locations (
        user_id text primary key references users(id) on delete cascade,
        lat_cell integer, lng_cell integer, city text not null default '',
        updated_at bigint not null
      )`);
      const columns=await q("select column_name from information_schema.columns where table_schema='public' and table_name='market_locations' and column_name in ('lat_milli','lng_milli')");
      if(columns.length<2)await q("alter table market_locations add column if not exists lat_milli integer, add column if not exists lng_milli integer");
    })().catch(e => { ready = null; throw e; });
    return ready;
  }
  const parse = v => { try { return JSON.parse(v) || {}; } catch { return {}; } };
  const valid = (lat, lng) => typeof lat === "number" && typeof lng === "number" &&
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const radians = x => x * Math.PI / 180;
  function distance(a,b,c,d) {
    const h = Math.sin(radians(c-a)/2)**2 + Math.cos(radians(a))*Math.cos(radians(c))*Math.sin(radians(d-b)/2)**2;
    return 12742 * Math.asin(Math.sqrt(Math.min(1, Math.max(0,h))));
  }
  return {
    async market_location_save(c) {
      const u = need(c); await ensure();
      if (c.a.clear === true) {
        await q("delete from market_locations where user_id=$1", [u.id]);
        return { ok: true };
      }
      const { lat, lng } = c.a, city = String(c.a.city || "").trim().slice(0,60);
      const geo = lat != null || lng != null;
      if (geo && !valid(lat,lng)) throw bad("Vị trí tìm kiếm không hợp lệ.");
      if (!geo && !city) throw bad("Hãy chọn vị trí hoặc tỉnh/thành.");
      if (c.a.enrich === true) {
        if (!geo || !city) throw bad("Thiếu khu vực vị trí.");
        await q("update market_locations set city=$4 where user_id=$1 and lat_cell=$2 and lng_cell=$3 and city=''",
          [u.id,Math.round(lat*100),Math.round(lng*100),city]);
        return { ok:true };
      }
      // Store an approximate 100 m cell without exposing coordinates to other users.
      await q(`insert into market_locations(user_id,lat_cell,lng_cell,city,updated_at,lat_milli,lng_milli)
        values ($1,$2,$3,$4,$5,$6,$7) on conflict(user_id) do update set
        lat_cell=excluded.lat_cell,lng_cell=excluded.lng_cell,city=excluded.city,updated_at=excluded.updated_at,
        lat_milli=excluded.lat_milli,lng_milli=excluded.lng_milli`,
        [u.id,geo?Math.round(lat*100):null,geo?Math.round(lng*100):null,city,Date.now(),
          geo?Math.round(lat*1000):null,geo?Math.round(lng*1000):null]);
      return { ok: true };
    },
    async market_rank(c) {
      const u = need(c); await ensure();
      const pref = (await q("select * from market_locations where user_id=$1",[u.id]))[0];
      let precise = pref?.lat_milli != null && pref?.lng_milli != null;
      let lat = precise ? Number(pref.lat_milli)/1000 : pref?.lat_cell == null ? null : Number(pref.lat_cell)/100;
      let lng = precise ? Number(pref.lng_milli)/1000 : pref?.lng_cell == null ? null : Number(pref.lng_cell)/100;
      let city = pref?.city || "";
      if (u.role === "tho") {
        const own = (await q("select cv,city from workers where user_id=$1 and kind='tho'",[u.id]))[0];
        const cv = parse(own?.cv);
        if (valid(cv.serviceLat,cv.serviceLng) && (!pref || Number(cv.serviceLocationAt||0) >= Number(pref.updated_at))) {
          lat = Math.round(cv.serviceLat*1000)/1000; lng = Math.round(cv.serviceLng*1000)/1000; city = own.city || ""; precise=true;
        } else if (!pref) city = own?.city || "";
      }
      const hasGeo = valid(lat,lng), rows = await q(`select w.id,w.name,w.city,w.cv,w.created_at from workers w
        join users u on u.id=w.user_id where w.kind='shop' and w.moderation_status='approved'
        and u.account_status='active' order by w.id desc`);
      const now=Date.now(), day=86400000;
      const items = rows.map(r => {
        const cv = parse(r.cv), sameCity = !!city && canonCity(city) === canonCity(r.city);
        const km = hasGeo && valid(cv.shopLat,cv.shopLng) ? distance(lat,lng,cv.shopLat,cv.shopLng) : null;
        const createdAt=Number(r.created_at)||0;
        const age=createdAt?Math.max(0,now-createdAt):Infinity;
        return { id:Number(r.id), name:r.name, locationEstimated:cv.shopLocationSource==="geoapify", distanceKm:km===null?null:Math.round(km*10)/10, sameCity,
          createdAt, isNew:age<=2*day, km };
      }).sort((a,b)=>
        Number(a.km===null)-Number(b.km===null) ||
        (a.km!==null&&b.km!==null?a.km-b.km:0) ||
        Number(b.sameCity)-Number(a.sameCity) ||
        String(a.name).localeCompare(String(b.name),"vi") || a.id-b.id)
        .map(({id,distanceKm,sameCity,createdAt,isNew,locationEstimated})=>({id,distanceKm,sameCity,createdAt,isNew,locationEstimated}));
      return { hasLocation:hasGeo || !!city, hasCoordinates:hasGeo, precise, area:city, items };
    }
  };
}
