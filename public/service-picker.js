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
    "Thi công, lắp đặt nước": '<rect x="12" y="10" width="32" height="36" rx="8" fill="#78b8ed"/><path d="M12 20h32m-32 15h32m-23 11v8h29V39h8" fill="none"/>'
  };
  function icon(name, action = "") {
    const drawing = drawings[name] || '<circle cx="30" cy="30" r="19" fill="#8ac5f3"/>';
    const mark = action ? '<circle cx="49" cy="48" r="12" fill="#ffbd55" stroke="#fff" stroke-width="2"/><path d="' +
      (/vệ sinh|bảo dưỡng/i.test(action) ? 'M43 48l4 4 8-9' : /lắp|thay/i.test(action) ? 'M49 42v12m-6-6h12' : 'M43 54l12-12m-12 0 3 3') +
      '" fill="none" stroke="#744907" stroke-width="3" stroke-linecap="round"/>' : '';
    return '<svg viewBox="0 0 64 64" aria-hidden="true" class="sp-svg"><g stroke="#347bb6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' + drawing + '</g>' + mark + '</svg>';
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
