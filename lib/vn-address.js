// Provincial names used before and after the 2025 reorganization.
export const CITY_GROUPS = [["Hồ Chí Minh", "TP.HCM", "TP HCM", "HCM", "Sài Gòn", "Bà Rịa - Vũng Tàu", "Bình Dương"], ["Hải Phòng", "Hải Dương"], ["Đà Nẵng", "Quảng Nam"], ["Cần Thơ", "Sóc Trăng", "Hậu Giang"], ["Tuyên Quang", "Hà Giang"], ["Lào Cai", "Yên Bái"], ["Thái Nguyên", "Bắc Kạn"], ["Phú Thọ", "Vĩnh Phúc", "Hòa Bình"], ["Bắc Ninh", "Bắc Giang"], ["Hưng Yên", "Thái Bình"], ["Ninh Bình", "Hà Nam", "Nam Định"], ["Quảng Trị", "Quảng Bình"], ["Quảng Ngãi", "Kon Tum"], ["Gia Lai", "Bình Định"], ["Khánh Hòa", "Ninh Thuận"], ["Lâm Đồng", "Đắk Nông", "Bình Thuận"], ["Đắk Lắk", "Phú Yên"], ["Đồng Nai", "Bình Phước"], ["Tây Ninh", "Long An"], ["Vĩnh Long", "Bến Tre", "Trà Vinh"], ["Đồng Tháp", "Tiền Giang"], ["Cà Mau", "Bạc Liêu"], ["An Giang", "Kiên Giang"]];
export const foldAddress = s => String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const provinceKey = s => foldAddress(s).replace(/^(tinh|thanh pho|tp)\s+/,"");
export function provinceGroup(name) {
  const key=provinceKey(name);
  return key ? CITY_GROUPS.find(g=>g.some(n=>provinceKey(n)===key)) : null;
}
export function addressQueries(address,city) {
  const group=provinceGroup(city), current=group?.[0]||String(city||"").trim();
  const parts=String(address||"").split(",").map(s=>s.trim()).filter(Boolean);
  const base=parts.filter((p,i)=>!(i>0 && group?.some(n=>provinceKey(n)===provinceKey(p))));
  const queries=[ [...base,current,"Việt Nam"].filter(Boolean).join(", ") ];
  // Old province names can still be present in geocoding indexes.
  const old=group?.slice(1).filter(n=>!["tp hcm","hcm","sai gon"].includes(provinceKey(n)))||[];
  if (old.length===1) queries.push([...base,old[0],"Việt Nam"].join(", "));
  // The former township and district are documented for this street in Đông Hưng.
  if (provinceKey(current)==="hung yen" && /\bbui sy tiem\b/.test(foldAddress(address)) &&
      /\bdong hung\b/.test(foldAddress(address))) {
    const street=String(address).split(/,|\s+(?:xã|thị trấn)\s+/i)[0].trim();
    queries.push([street,"thị trấn Đông Hưng","huyện Đông Hưng","Thái Bình","Việt Nam"].join(", "));
  }
  return [...new Set(queries)].slice(0,3);
}
export function matchesProvince(properties,city) {
  const names=provinceGroup(city)||[city], text=" "+foldAddress(properties.formatted)+" ";
  const fields=[properties.state,properties.city,properties.county].filter(Boolean).map(provinceKey);
  return names.some(n=>{const key=provinceKey(n);return key && (fields.includes(key)||text.includes(" "+key+" "));});
}
export function streetFromAddress(address) {
  return foldAddress(String(address||"").split(",")[0])
    .replace(/^\d+[a-z]?(?:\s+\d+)?\s+/,"").replace(/^(duong|pho)\s+/,"")
    .split(/\s+(?:xa|phuong|thi tran|huyen|tinh|thanh pho|to dan pho|to)\s+/)[0].trim();
}
export function matchesStreet(properties,address) {
  const street=streetFromAddress(address);
  if (!street) return false;
  const actual=foldAddress(properties.street).replace(/^(duong|pho)\s+/,"");
  return actual ? actual===street : (" "+foldAddress(properties.formatted)+" ").includes(" "+street+" ");
}
export function matchesLocality(properties,address) {
  const raw=String(address||"").match(/(?:^|[,\s])(?:xã|phường|thị trấn)\s+([^,]+)/i);
  if(!raw)return true;
  const key=foldAddress(raw[1]).split(/\s+(?:tinh|huyen|thanh pho)\s+/)[0];
  if(!key)return false;
  const text=[properties.formatted,properties.suburb,properties.village,properties.city,
    properties.municipality,properties.district,properties.county].map(foldAddress).join(" ");
  return (" "+text+" ").includes(" "+key+" ");
}
