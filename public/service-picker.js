// Bộ chọn dịch vụ dành cho khách thuê.
(() => {
  const drawings = {
    "Cửa nhôm kính": '<path d="M10 6h44v51H10z" fill="#79b6eb"/><path d="M15 11h15v41H15zM34 11h15v41H34z" fill="#d8efff"/><path d="M26 29v8m12-8v8" fill="none"/>',
    "Cửa kính cường lực": '<path d="M12 5h39v51H12z" fill="#79b6eb"/><path d="M17 10h29v41H17z" fill="#d8efff"/><path d="M37 26v12m-3-9h6M16 49h8v4h-8z" fill="#ffbf55"/>',
    "Bản lề & phụ kiện": '<path d="M8 16h20v33H8zM36 16h20v33H36z" fill="#79b6eb"/><path d="M28 12h8v41h-8z" fill="#ffbf55"/><path d="M14 23h4v4h-4zM14 38h4v4h-4zM46 23h4v4h-4zM46 38h4v4h-4z" fill="#d8efff"/>',
    "Gia công cơ khí": '<path d="M26 5h12l2 7 6 3 7-3 6 10-5 5v7l5 5-6 10-7-3-6 3-2 8H26l-2-8-6-3-7 3-6-10 5-5v-7l-5-5 6-10 7 3 6-3z" fill="#79b6eb"/><path d="M22 31a10 10 0 1 0 20 0a10 10 0 1 0 -20 0z" fill="#d8efff"/>',
    "Lan can & mái kính": '<path d="M5 24 29 9l30 15v5H5z" fill="#79b6eb"/><path d="M11 30v24m14-24v24m14-24v24m14-24v24M7 42h49M7 54h49" fill="none"/>',
    "Thiết kế quảng cáo": '<path d="M7 8h50v37H7z" fill="#79b6eb"/><path d="M12 13h40v26H12z" fill="#d8efff"/><path d="m19 34 9-15 8 15m-13-6h9m7-8h8m-8 6h8" fill="none"/><path d="M26 45v8h-9v4h30v-4H36v-8z" fill="#ffbf55"/>',
    "Biển bảng quảng cáo": '<path d="M5 10h54v30H5z" fill="#79b6eb"/><path d="M10 15h44v20H10z" fill="#d8efff"/><path d="M16 20h22m-22 9h32M15 40v14m34-14v14" fill="none"/>',
    "Chữ nổi & LED": '<path d="M7 48 23 9h9l16 39H36l-3-9H21l-3 9z" fill="#79b6eb"/><path d="m24 30 4-12 4 12z" fill="#d8efff"/><path d="M49 9v9m-5-5h10m-5 13v8m-4-4h8" fill="none"/>',
    "In ấn quảng cáo": '<path d="M17 5h30v19H17zM12 40h40v18H12z" fill="#d8efff"/><path d="M7 20h50v24H7z" fill="#79b6eb"/><path d="M14 37h36v7H14z" fill="#d8efff"/><path d="M44 26h6" fill="none"/>',
    "Thi công quảng cáo": '<path d="M6 7h43v27H6z" fill="#79b6eb"/><path d="M11 12h33v17H11z" fill="#d8efff"/><path d="M15 34v22m25-22v22M10 56h36" fill="none"/><path d="m43 42 12-12 5 5-12 12z" fill="#ffbf55"/>',
    "Máy nước nóng": '<rect x="19" y="5" width="26" height="43" rx="8" fill="#77b8ef"/><rect x="23" y="9" width="18" height="29" rx="5" fill="#d8efff"/><circle cx="32" cy="42" r="3" fill="#ffb64b"/><path d="M25 48v8m14-8v8" />',
    "Máy giặt": '<rect x="10" y="7" width="44" height="49" rx="6" fill="#73b4eb"/><path d="M10 18h44"/><circle cx="32" cy="36" r="14" fill="#d9efff"/><circle cx="32" cy="36" r="9" fill="#69a9e2"/><path d="M17 12h10m17 0h3"/>',
    "Máy lạnh (Điều hòa)": '<rect x="5" y="12" width="54" height="25" rx="5" fill="#8ac5f3"/><path d="M9 26h46m-41 6h36m-30 9-3 8m15-8-3 12m15-12-3 8" fill="none"/>',
    "Tủ lạnh": '<rect x="16" y="5" width="32" height="51" rx="5" fill="#80b9ed"/><path d="M16 24h32m-25-12v7m0 12v12m-2 13v3m22-3v3"/>',
    "Máy sấy": '<rect x="10" y="7" width="44" height="49" rx="6" fill="#84b9ef"/><path d="M10 18h44"/><circle cx="32" cy="36" r="14" fill="#e0f2ff"/><path d="M24 36q4-7 8 0t8 0m-16 6q4-7 8 0t8 0m-23-30h10m17 0h3"/>',
    "Máy lọc nước": '<rect x="11" y="9" width="42" height="16" rx="4" fill="#72b3eb"/><path d="M17 25v21q0 6 6 6t6-6V25m6 0v21q0 6 6 6t6-6V25" fill="#cce9ff"/><path d="M18 17h27"/>',
    "Sửa chữa, bảo trì điện": '<rect x="10" y="10" width="38" height="40" rx="6" fill="#79b6eb"/><path d="m30 16-10 17h10l-4 12 15-21H30l5-8" fill="#ffbf55"/>',
    "Thi công, lắp đặt điện": '<rect x="14" y="6" width="35" height="49" rx="5" fill="#79b6eb"/><path d="M20 15h23v14H20z" fill="#dcefff"/><path d="M22 37h6v10h-6zm13 0h6v10h-6z" fill="#ffbf55"/>',
    "Xử lý sự cố nước": '<path d="M9 25h29v-7h9v7h7v13H39v-5H9z" fill="#7bb9ed"/><path d="M24 18h15m-8 0v-6m16 31q-8 10 0 13 8-3 0-13" fill="#72baf2"/>',
    "Thiết bị vệ sinh": '<path d="M12 10h20v21H12z" fill="#9acbf2"/><path d="M15 31h39q0 13-15 15l3 9H22l4-10Q15 41 15 31z" fill="#d5edff"/>',
    "Thi công, lắp đặt nước": '<rect x="12" y="10" width="32" height="36" rx="8" fill="#78b8ed"/><path d="M12 20h32m-32 15h32m-23 11v8h29V39h8" fill="none"/>',
    "Chống thấm trần – tường": '<path d="M7 13h35v39H7z" fill="#79b6eb"/><path d="M7 24h35M7 37h35m-24-24v11m13 0v13m-13 0v15" fill="none"/><path d="m49 19 10 6v12q0 10-10 15-10-5-10-15V25z" fill="#d8efff"/><path d="M49 28q-8 10 0 14 8-4 0-14" fill="#79b6eb"/><path d="M10 8h29" stroke="#ffbf55" stroke-width="4"/>'
  };
  // Illustrations for individual jobs that have a recognizable tool or fitting.
  const taskArt = [
    [/ổ cắm/, '<rect x="10" y="9" width="42" height="45" rx="7" fill="#79b6eb"/><rect x="16" y="15" width="30" height="33" rx="5" fill="#d8efff"/><path d="M23 25v8m16-8v8m-8 4v5" fill="none" stroke-width="3.5"/>'],
    [/công tắc/, '<rect x="11" y="8" width="41" height="46" rx="7" fill="#79b6eb"/><path d="m20 18 23-3v28l-23 4z" fill="#d8efff"/><path d="M31 21v9" stroke="#ffbf55" stroke-width="4"/>'],
    [/quạt/, '<path d="M30 35v17m-13 3h27" fill="none" stroke-width="4"/><circle cx="30" cy="24" r="19" fill="#d8efff"/><path d="M30 24q-16-1-13-10 8-8 13 10m0 0q5-17 14-10 7 9-14 10m0 0q13 12 3 16-10 1-3-16" fill="#79b6eb"/><circle cx="30" cy="24" r="4" fill="#ffbf55"/>'],
    [/đèn(?!g)|bóng đèn/, '<path d="M18 24a14 14 0 1 1 25 9q-6 6-7 12H24q-1-6-6-12a14 14 0 0 1 0-9" fill="#ffbf55"/><path d="M24 45h12v7H24zM26 55h8M30 17v15m-6-6 6 6 6-6" fill="#79b6eb"/>'],
    [/tủ điện|hệ thống điện|an toàn điện/, '<rect x="12" y="6" width="38" height="49" rx="5" fill="#79b6eb"/><path d="M18 13h26v15H18z" fill="#d8efff"/><path d="M20 35h8v13h-8zm14 0h8v13h-8z" fill="#ffbf55"/><path d="M20 40h8m6 0h8"/>'],
    [/thông tắc/, '<path d="M20 9h24v20q0 12-12 12H19q-8 0-8-8V20h9v13h12q5 0 5-6V9z" fill="#79b6eb"/><path d="M20 14h24M12 25h8" fill="none"/><path d="M22 48h26" stroke="#ffbf55" stroke-width="4"/>'],
    [/bồn cầu/, '<path d="M12 8h19v23H12z" fill="#79b6eb"/><path d="M13 29h42q0 15-16 18l4 8H23l5-10q-14-4-15-16" fill="#d8efff"/><path d="M12 29h43"/>'],
    [/vòi|van nước|ống nước/, '<path d="M6 25h29v-8h10v8h10v13H39v-5H6z" fill="#79b6eb"/><path d="M24 17h19m-9 0V9m-8 0h16" fill="none"/><path d="M48 42q-9 11 0 14 9-3 0-14" fill="#d8efff"/>'],
    [/bơm nước/, '<rect x="7" y="19" width="35" height="28" rx="6" fill="#79b6eb"/><path d="M13 24v18m7-18v18m7-18v18M42 25h11v-9h6v17H42" fill="#d8efff"/><path d="M12 49h35" stroke-width="4"/>'],
    [/khóa|tay nắm/, '<rect x="12" y="21" width="36" height="32" rx="6" fill="#79b6eb"/><path d="M20 21V15a10 10 0 0 1 20 0v6" fill="none" stroke-width="5"/><circle cx="30" cy="35" r="4" fill="#ffbf55"/><path d="M30 39v6"/>'],
    [/ray cửa|bản lề|tay co/, '<path d="M7 14h21v35H7zM36 14h21v35H36z" fill="#79b6eb"/><rect x="26" y="9" width="12" height="45" rx="4" fill="#ffbf55"/><path d="M13 22h7m-7 18h7m23-18h7m-7 18h7"/>'],
    [/logo|nhận diện|banner|poster|menu|catalogue/, '<rect x="6" y="8" width="50" height="36" rx="4" fill="#79b6eb"/><path d="M11 13h40v25H11z" fill="#d8efff"/><path d="m16 32 10-14 10 14m-15-5h10m7-8h9m-9 7h9" fill="none"/><path d="M25 44v8h-9v4h31v-4H36v-8" fill="#ffbf55"/>'],
    [/in bạt|in decal|in uv|in tờ|in poster/, '<path d="M16 5h31v17H16zM12 40h40v16H12z" fill="#d8efff"/><rect x="6" y="19" width="51" height="25" rx="5" fill="#79b6eb"/><path d="M14 36h36v8H14z" fill="#d8efff"/><circle cx="47" cy="26" r="3" fill="#ffbf55"/>'],
    [/hàn|cắt, chấn|gia công/, '<path d="m8 41 24-25 8 8-24 25z" fill="#79b6eb"/><path d="m31 16 7-7 10 9-8 7z" fill="#d8efff"/><path d="m45 26 11 8m-8-15 12 1m-16 11 3 12" stroke="#ffbf55" stroke-width="3"/>']
  ];
  let serial=0;
  function icon(name, action = "") {
    const id="sp-art-"+(++serial);
    const drawing = (action&&taskArt.find(([re])=>re.test(action.toLocaleLowerCase("vi")))?.[1]) || drawings[name] ||
      '<path d="M13 46 39 20a13 13 0 0 1 14-15l-9 10 7 7 9-10a13 13 0 0 1-17 15L19 53z" fill="#79b6eb"/>';
    const art=drawing.replace(/fill="(?:#79b6eb|#77b8ef|#73b4eb|#8ac5f3|#80b9ed|#84b9ef|#72b3eb|#7bb9ed|#78b8ed)"/g,'fill="url(#'+id+'-body)"')
      .replace(/fill="(?:#d8efff|#d9efff|#e0f2ff|#cce9ff|#dcefff|#d5edff|#9acbf2)"/g,'fill="url(#'+id+'-light)"');
    const mark = action ? '<circle cx="54" cy="51" r="11" fill="#ffc45f" stroke="#fff" stroke-width="2"/><path d="' +
      (/vệ sinh|bảo dưỡng|kiểm tra/i.test(action) ? 'M54 44v14m-7-7h14m-12-5 10 10m0-10-10 10' : /lắp|thay/i.test(action) ? 'M54 45v12m-6-6h12' : 'M49 56l8-8m-8-3 3 3') +
      '" fill="none" stroke="#754707" stroke-width="2.4" stroke-linecap="round"/>' : '';
    const tone=/nước|vệ sinh|vòi/i.test(name)?"water":/nhôm|kính|bản lề|cơ khí|lan can/i.test(name)?"metal":/quảng cáo|in ấn|thiết kế|LED/i.test(name)?"design":/điện/i.test(name)?"electric":"appliance";
    const palette={water:["#b7f0f3","#56becb","#25869d","#246d82"],metal:["#cce2ef","#82a9c3","#497c9f","#365f7a"],design:["#dfd5ff","#a495e4","#7560bd","#58468e"],electric:["#ffe8ae","#edb64e","#cc8526","#96631f"],appliance:["#bce3ff","#75b8ef","#428dce","#286a9f"]}[tone];
    return '<svg viewBox="0 0 70 66" aria-hidden="true" class="sp-svg sp-tone-'+tone+'"><defs><linearGradient id="'+id+'-body" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+palette[0]+'"/><stop offset=".55" stop-color="'+palette[1]+'"/><stop offset="1" stop-color="'+palette[2]+'"/></linearGradient><linearGradient id="'+id+'-light" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f4fbff"/><stop offset="1" stop-color="'+palette[0]+'"/></linearGradient></defs><ellipse cx="32" cy="59" rx="24" ry="3" fill="#274c70" opacity=".12"/><g stroke="'+palette[3]+'" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + art + '</g>' + mark + '</svg>';
  }
  window.serviceIcon = icon;
  const fold = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();
  function element(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function tile(name, section, task, click) {
    const button = element("button", "sp-tile");
    button.type = "button";
    const picture = element("span", "sp-picture");
    picture.innerHTML = icon(section, task ? task[0] : "");
    button.append(picture, element("span", "sp-label", name));
    if (task && task[2]) button.append(element("span", "sp-quick", "Nhanh"));
    button.addEventListener("click", click);
    return button;
  }
  function openSection(group, section, onSelect, matches) {
    const dialog = element("dialog", "sp-dialog");
    const header = element("div", "sp-dialog-header");
    const title = element("h2", "", section.name);
    title.id = "sp-dialog-title";
    dialog.setAttribute("aria-labelledby", title.id);
    const close = element("button", "sp-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Đóng");
    close.onclick = () => dialog.close();
    header.append(title, close);
    const grid = element("div", "sp-dialog-grid");
    section.tasks.filter(t => matches(t)).forEach(t => {
      grid.append(tile(t[0], section.name, t, () => {
        dialog.close();
        onSelect(group.name, t[0]);
      }));
    });
    dialog.append(header, grid);
    document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove(), {once:true});
    dialog.addEventListener("click", e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
    dialog.showModal();
  }
  window.renderServicePicker = function({root, catalog, query = "", onQuery, onSelect}) {
    root.innerHTML = '<section class="service-task-page sp-page"><div class="service-brand"><span class="eyebrow">TÌM THỢ · DỊCH VỤ 24/7</span><h1>Dịch vụ phổ biến</h1><p>Chọn nhóm hoặc thiết bị, sau đó chọn công việc cần làm.</p></div><label class="service-search">⌕ <input id="service-task-search" type="search" placeholder="Nhập tên dịch vụ cần tìm"></label><div class="sp-groups"></div></section>';
    const input = root.querySelector("input");
    const groups = root.querySelector(".sp-groups");
    input.value = query;
    function draw() {
      const q = fold(input.value);
      groups.replaceChildren();
      catalog.forEach(group => {
        const sectionMatches = section => {
          const parent = fold(group.name + " " + section.name);
          return t => !q || parent.includes(q) || fold(t[0]).includes(q);
        };
        const sections = group.sections.filter(s => s.tasks.some(sectionMatches(s)));
        if (!sections.length) return;
        const card = element("section", "sp-group");
        card.append(element("h2", "sp-heading", group.name));
        const grid = element("div", "sp-grid");
        sections.forEach(section => {
          if (group.name === "Chống thấm dột") {
            section.tasks.filter(sectionMatches(section)).forEach(t =>
              grid.append(tile(t[0], section.name, t, () => onSelect(group.name, t[0]))));
          } else {
            grid.append(tile(section.name, section.name, null, () =>
              openSection(group, section, onSelect, sectionMatches(section))));
          }
        });
        card.append(grid);
        groups.append(card);
      });
      if (!groups.children.length) groups.append(element("p", "sp-empty", "Không tìm thấy dịch vụ phù hợp."));
    }
    input.addEventListener("input", () => { onQuery(input.value); draw(); });
    draw();
  };
})();
