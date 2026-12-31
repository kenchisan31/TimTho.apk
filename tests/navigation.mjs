import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../public/shared.js", import.meta.url), "utf8");
const declarations = source.split(/\r?\n/).filter(line =>
  line.startsWith("const NAV=") || line.startsWith("const BN=") || line.startsWith("const navOn=")
).join("\n");
const bottomNav = source.slice(source.indexOf("function bnav("), source.indexOf("function navHtml("));
const nav = { innerHTML: "" };
const document = {
  getElementById: () => nav,
  body: { classList: { add() {}, remove() {} } }
};
const context = vm.createContext({ document, DB: { convs: [] } });
vm.runInContext(declarations + "\n" + bottomNav, context);
for (const role of ["biz", "tho", "sup"]) {
  context.bnav(role, "bangtin", false);
  assert.equal((nav.innerHTML.match(/<a /g) || []).length, 5, role);
  assert.match(nav.innerHTML, /href="#taikhoan"/);
}
context.bnav("sup", "gianhang", false);
assert.doesNotMatch(nav.innerHTML, /href="#gianhang"/);
assert.match(nav.innerHTML, /class="on" href="#taikhoan"/);
assert.match(source, /Quản lý gian hàng/);
console.log("Navigation checks passed for all three roles.");
