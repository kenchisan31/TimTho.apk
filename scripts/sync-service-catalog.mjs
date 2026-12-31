// Đồng bộ danh mục web sang Android và tạo biểu tượng cho các mục mới.
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const write = (name, text) => fs.writeFileSync(path.join(root, name), text, "utf8");
const catalog = vm.runInNewContext(read("public/service-catalog.js") + "\nSERVICE_CATALOG");
const picker = read("public/service-picker.js");
const drawings = new Map([...picker.matchAll(/^\s*"([^"\n]+)": '((?:<path[^\n]+))',?\s*$/gm)]
  .map(([, name, svg]) => [name, svg]));
const sections = catalog.flatMap(group => group.sections);
for (let index = 12; index < sections.length; index++) {
  const svg = drawings.get(sections[index].name);
  if (!svg) throw new Error(`Thiếu biểu tượng cho ${sections[index].name}`);
  const paths = [...svg.matchAll(/<path d="([^"]+)" fill="([^"]+)"\/>/g)];
  if (!paths.length) throw new Error(`Biểu tượng không hợp lệ: ${sections[index].name}`);
  const shapes = paths.map(([, d, fill]) => `  <path android:pathData="${d}" android:fillColor="${fill === "none" ? "#00000000" : fill}" android:strokeColor="#347bb6" android:strokeWidth="2.5" android:strokeLineCap="round" android:strokeLineJoin="round" />`).join("\n");
  write(`native-android/app/src/main/res/drawable/service_icon_${index}.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="64dp" android:height="64dp" android:viewportWidth="64" android:viewportHeight="64">\n${shapes}\n</vector>\n`);
}
write("native-android/app/src/main/assets/services.json", JSON.stringify(catalog, null, 2) + "\n");
