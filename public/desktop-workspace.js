// Desktop navigation for the buyer and supplier web pages.
(() => {
  const wide = matchMedia("(min-width: 1024px)");
  const paths = {
    news: '<path d="M4 5h16v14H4zM7 8h5v5H7zM15 8h3M15 11h3M7 16h11"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    market: '<path d="M3 10h18l-2-6H5zM5 10v10h14V10M9 20v-6h6v6M3 10c0 3 4 3 4 0 0 3 5 3 5 0 0 3 5 3 5 0 0 3 4 3 4 0"/>',
    chat: '<path d="M20 11a8 8 0 0 1-8 8H7l-4 3V11a8 8 0 0 1 17 0zM8 11h.1M12 11h.1M16 11h.1"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    list: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="m9 18 6-6-6-6"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||""}</svg>`;
  const nav = document.getElementById("nav"), main = document.getElementById("app");
  if (!nav || !main) return;
  let side, context, role = "", signature = "", request = 0;
  const entries = r => [
    ["bangtin","Bảng tin","news"], ["tho","Tìm thợ","search"],
    ["cho","Chợ vật liệu","market"], ["chat","Tin nhắn","chat"],
    ["quan-ly-bai","Bài đăng của tôi","list"],
    ...(r==="sup"?[["gianhang","Gian hàng của tôi","market"]]:[]),
    ["taikhoan","Tài khoản","user"]
  ];
  const href = (key,r) => {
    if (key==="tho" || key==="cho") return "/owner.html#"+key;
    if (key==="gianhang") return "/supplier.html#gianhang";
    return (r==="sup"?"/supplier.html":"/owner.html")+"#"+key;
  };
  const activeKey = () => {
    const h=location.hash.slice(1)||"bangtin";
    if (/^chat(?:-|$)/.test(h)) return "chat";
    if (/^shop-/.test(h)) return "cho";
    if (/^w-/.test(h)||h.startsWith("tho-")) return "tho";
    return h;
  };
  function link(key,label,ico,r) {
    return `<a class="dw-link" data-key="${key}" href="${href(key,r)}">${icon(ico)}<span>${label}</span></a>`;
  }
  function mountSearch() {
    if (nav.querySelector(".dw-search")) return;
    const box=document.createElement("div");box.className="dw-search";
    box.innerHTML=`${icon("search")}<input type="search" aria-label="Tìm chức năng" placeholder="Tìm chức năng…" autocomplete="off" aria-expanded="false"><div class="dw-results" hidden></div>`;
    const input=box.querySelector("input"), results=box.querySelector(".dw-results");
    const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").toLowerCase();
    const close=()=>{results.hidden=true;input.setAttribute("aria-expanded","false")};
    input.addEventListener("input",()=>{
      const q=normalize(input.value.trim());
      if(!q){close();return}
      const found=entries(role).filter(([,label])=>normalize(label).includes(q));
      results.innerHTML=found.map(([k,l,i])=>link(k,l,i,role)).join("")||"<p>Không tìm thấy chức năng.</p>";
      results.hidden=false;input.setAttribute("aria-expanded","true");
    });
    input.addEventListener("keydown",e=>{
      if(e.key==="Escape"){close();input.blur()}
      if(e.key==="Enter"){const a=results.querySelector("a");if(a){e.preventDefault();a.click();close()}}
    });
    box.addEventListener("focusout",e=>{if(!box.contains(e.relatedTarget))close()});
    results.addEventListener("click",()=>{input.value="";close()});
    const logo=nav.querySelector(".logo");if(logo)logo.after(box);
  }
  function mark() {
    if (!side) return;
    const key=activeKey();
    side.querySelectorAll("[data-key]").forEach(a=>{
      const on=a.dataset.key===key;
      a.classList.toggle("is-active",on);
      if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
    });
  }
  async function recent() {
    if (!wide.matches||!context) return;
    const list=context.querySelector(".dw-recent"), n=++request;
    if(typeof api!=="function")return;
    try {
      const r=await api("feed_list",{mineOnly:true});
      if(n!==request||!list.isConnected)return;
      list.replaceChildren();
      if(!r.items.length){const p=document.createElement("p");p.textContent="Bạn chưa có bài đăng nào.";list.append(p);return}
      for(const post of r.items.slice(0,3)){
        const a=document.createElement("a");a.className="dw-post-link";
        a.href=(role==="sup"?"/supplier.html":"/owner.html")+"?post="+encodeURIComponent(post.id)+"#bangtin";
        const title=document.createElement("strong");title.textContent=post.title;
        const meta=document.createElement("small");meta.textContent=({hire:"Tìm thợ",work:"Tìm việc",share:"Chia sẻ nghề"}[post.kind]||"Bài viết")+" · "+new Date(post.createdAt).toLocaleDateString("vi-VN");
        a.append(title,meta);list.append(a);
      }
    } catch {
      if(n===request&&list.isConnected)list.textContent="Chưa tải được bài đăng.";
    }
  }
  function sync() {
    const r=document.body.dataset.role;
    const enabled=wide.matches&&(r==="biz"||r==="sup");
    document.body.classList.toggle("desktop-workspace",enabled);
    if(!enabled){side?.remove();context?.remove();nav.querySelector(".dw-search")?.remove();side=context=null;signature="";return}
    role=r;
    if(!side||signature!==r){
      side?.remove();context?.remove();signature=r;
      side=document.createElement("aside");side.className="dw-sidebar";side.setAttribute("aria-label","Điều hướng web");
      side.innerHTML=`<div class="dw-section-label">KHÔNG GIAN LÀM VIỆC</div><nav>${entries(r).map(([k,l,i])=>link(k,l,i,r)).join("")}</nav>`;
      context=document.createElement("aside");context.className="dw-context";context.setAttribute("aria-label","Thông tin doanh nghiệp");
      context.innerHTML=`<div class="dw-panel"><div class="dw-section-label">${r==="sup"?"NHÀ PHÂN PHỐI":"NGƯỜI THUÊ THỢ"}</div><h2>Không gian làm việc</h2><p>${r==="sup"?"Quản lý gian hàng và trao đổi với khách hàng.":"Tìm thợ, trao đổi và đăng nhu cầu tuyển thợ."}</p>
        <a class="dw-primary" href="${href("quan-ly-bai",r)}">${icon("list")} Quản lý bài đăng</a></div>
        <div class="dw-panel"><div class="dw-panel-heading"><h2>Bài đăng gần đây</h2><a href="${href("quan-ly-bai",r)}">Xem tất cả</a></div><div class="dw-recent" aria-live="polite">Đang tải…</div></div>`;
      main.before(side);main.after(context);recent();
    }
    mountSearch();mark();
  }
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:["data-role"]});
  new MutationObserver(sync).observe(nav,{childList:true});
  wide.addEventListener("change",sync);
  addEventListener("hashchange",()=>{sync();recent()});
  addEventListener("timtho:feed-changed",recent);
  sync();
})();
