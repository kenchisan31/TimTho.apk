/* Accessible shop photo viewer. Images are read from the existing shop albums. */
function shopGalleryPhotos(shop) {
  const photos = (shop?.albums || []).flatMap(album => (album.photos || []).map(photo => photo?.src));
  return [...new Set(photos.filter(src => typeof src === "string" && /^(https?:\/\/|data:image\/|\/)/i.test(src)))];
}

function shopGalleryPreview(shop) {
  const photos = shopGalleryPhotos(shop);
  if (!photos.length) return "";
  const id = Number(shop.id);
  if (!Number.isSafeInteger(id)) return "";
  const thumbs = photos.slice(0, 2).map((src, index) =>
    `<button type="button" class="shop-photo-thumb" data-shop-photo="${id}" data-photo-index="${index}" aria-label="Xem ảnh cửa hàng ${index + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`
  ).join("");
  const more = photos.length > 2
    ? `<button type="button" class="shop-photo-more" data-shop-photo="${id}" data-photo-index="2" aria-label="Xem thêm ${photos.length - 2} ảnh">+${photos.length - 2}<small>Xem thêm</small></button>`
    : "";
  return `<div class="shop-photo-preview" aria-label="Ảnh cửa hàng">${thumbs}${more}</div>`;
}

function openShopGallery(id, index = 0, trigger = null) {
  const shop = wid(Number(id));
  const photos = shopGalleryPhotos(shop);
  if (!shop || !photos.length) return;
  document.getElementById("shop-photo-dialog")?.remove();
  const dialog = document.createElement("dialog");
  dialog.id = "shop-photo-dialog";
  dialog.className = "shop-photo-dialog";
  dialog.setAttribute("aria-label", "Ảnh cửa hàng " + (shop.name || ""));
  dialog.innerHTML = `<div class="shop-photo-view">
    <div class="shop-photo-bar"><strong class="shop-photo-title"></strong><button type="button" class="shop-photo-close" aria-label="Đóng ảnh">✕</button></div>
    <div class="shop-photo-stage"><button type="button" class="shop-photo-prev" aria-label="Ảnh trước">‹</button><img alt="Ảnh cửa hàng"><button type="button" class="shop-photo-next" aria-label="Ảnh tiếp theo">›</button></div>
    <div class="shop-photo-count" aria-live="polite"></div>
    <div class="shop-photo-thumbs"></div>
  </div>`;
  const q = selector => dialog.querySelector(selector);
  q(".shop-photo-title").textContent = shop.name || "Ảnh cửa hàng";
  let current = Math.max(0, Math.min(photos.length - 1, Number(index) || 0));
  const draw = () => {
    q(".shop-photo-stage img").src = photos[current];
    q(".shop-photo-stage img").alt = "Ảnh cửa hàng " + (current + 1);
    q(".shop-photo-count").textContent = (current + 1) + " / " + photos.length;
    q(".shop-photo-prev").disabled = current === 0;
    q(".shop-photo-next").disabled = current === photos.length - 1;
    const strip = q(".shop-photo-thumbs");
    strip.replaceChildren();
    photos.forEach((src, n) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "shop-photo-select" + (n === current ? " selected" : "");
      button.setAttribute("aria-label", "Xem ảnh " + (n + 1));
      button.setAttribute("aria-pressed", String(n === current));
      const image = document.createElement("img");
      image.src = src; image.alt = "";
      button.append(image);
      button.onclick = () => { current = n; draw(); };
      strip.append(button);
    });
  };
  const move = step => { const next = current + step; if (next >= 0 && next < photos.length) { current = next; draw(); } };
  q(".shop-photo-prev").onclick = () => move(-1);
  q(".shop-photo-next").onclick = () => move(1);
  q(".shop-photo-close").onclick = () => dialog.close();
  dialog.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); move(e.key === "ArrowLeft" ? -1 : 1); }
  });
  let touchX = null;
  const stage = q(".shop-photo-stage");
  stage.addEventListener("touchstart", e => { touchX = e.changedTouches[0]?.clientX ?? null; }, {passive:true});
  stage.addEventListener("touchend", e => {
    const dx = (e.changedTouches[0]?.clientX ?? 0) - (touchX ?? 0);
    if (touchX !== null && Math.abs(dx) > 45) move(dx < 0 ? 1 : -1);
    touchX = null;
  }, {passive:true});
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => { dialog.remove(); trigger?.focus(); }, {once:true});
  document.body.append(dialog);
  draw();
  dialog.showModal();
  q(".shop-photo-close").focus();
}

document.addEventListener("click", e => {
  const button = e.target.closest?.("[data-shop-photo]");
  if (button) openShopGallery(button.dataset.shopPhoto, button.dataset.photoIndex, button);
});
