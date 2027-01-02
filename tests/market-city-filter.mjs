import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const calls=[];
let ranking={hasLocation:false,hasCoordinates:false,area:"",items:[]};
const context=vm.createContext({
  document:{addEventListener(){},getElementById(){return null}},navigator:{},DB:{workers:[]},
  setInterval(){},Date,Map,Set,Promise,
  async api(op,args){
    calls.push([op,args]);
    if(op==="market_location_save"){ranking={...ranking,hasLocation:true,area:args.city};return {ok:true};}
    if(op==="market_rank")return ranking;
    throw Error(op);
  }
});
vm.runInContext(fs.readFileSync("public/market-location.js","utf8"),context);
const run=s=>vm.runInContext(s,context);
const bar=run("marketLocationBar()");
assert.ok(!bar.includes("market-pick-city"));
await run('selectMarketCity("Hà Nội",()=>{})');
assert.ok(calls.some(([op,args])=>op==="market_location_save"&&args.city==="Hà Nội"));
ranking={hasLocation:true,hasCoordinates:true,area:"Hà Nội",items:[]};
run("marketRanking={hasLocation:true,hasCoordinates:true}");
const before=calls.length;
await run('selectMarketCity("Hưng Yên",()=>{})');
await run('selectMarketCity("",()=>{})');
assert.equal(calls.length,before);
for(const file of ["owner.html","worker.html"]){
  const html=fs.readFileSync("public/"+file,"utf8");
  assert.ok(!html.includes("market-pick-city"));
}
console.log("OK một bộ chọn tỉnh/thành và giữ vị trí GPS");
