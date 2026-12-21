// Chạy toàn bộ bộ kiểm thử:  node tests/run-all.mjs   (từ thư mục gốc dự án)
// Cần: npm i --no-save jsdom @electric-sql/pglite
import { spawnSync } from "node:child_process";
const files=["fuzz","spam","seo-public-pages","platform-features","hardening","ui-smoke"]; let bad=0, total=0;
for(const f of files){
  const r=spawnSync("node",[`tests/${f}.mjs`],{encoding:"utf8",timeout:290000,maxBuffer:50e6}); const out=(r.stdout||"")+(r.stderr||"");
  const ok=(out.match(/^OK /gm)||[]).length, fail=(out.match(/^FAIL /gm)||[]).length, m=/Lỗi 500\/ném lỗi: (\d+)/.exec(out), n500=m?+m[1]:0, sent=/Đã gửi (\d+) yêu cầu rác/.exec(out);
  total+=ok+fail; bad+=fail+n500+(r.status?1:0);
  console.log(`${f.padEnd(20)} ${sent?`${sent[1]} yêu cầu rác, ${n500} lỗi 500`:`${ok} đạt, ${fail} lỗi`}${r.status?`  (thoát mã ${r.status}${r.signal?", "+r.signal:""})`:""}`);
  for(const l of out.split("\n")) if(/^FAIL /.test(l)||/^\s+(LỖI|TRỐNG)/.test(l)) console.log("   ✗",l.trim());
  if(r.status&&!ok&&!fail) console.log(out.slice(0,600));
}
console.log(bad?`\nCÓ ${bad} VẤN ĐỀ`:`\nTất cả đạt (${total} kiểm tra có tên + thử dữ liệu rác).`); process.exit(bad?1:0);
