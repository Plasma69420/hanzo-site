/* HANZO — page behaviour
   Pages are hash routes: / (home), /products, /status, /purchases, /reviews,
   /login, /register, /checkout, /account, /admin, /terms, /privacy, /refund
   All visible text comes from js/i18n.js via t(). The admin panel is English only. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem("hanzo_" + k)) ?? d; } catch { return d; } },
    set: (k, v) => localStorage.setItem("hanzo_" + k, JSON.stringify(v)),
  };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- state ---------- */
  let PRODUCTS = [];
  let USER = null;
  let CONFIG = { discord_url: "", youtube_url: "", payment_mode: "test" };
  let currency = store.get("currency", "USD");
  let lang = store.get("lang", "en");
  let cart = store.get("cart", []); // [{id, plan, qty}]
  let pendingOpen = null;           // product to open after navigating to /products
  if (!CURRENCIES[currency]) currency = "USD";
  if (!I18N_LANGS.includes(lang)) lang = "en";

  /* =====================================================================
     TRANSLATION
     ===================================================================== */
  const has = (key) => Object.prototype.hasOwnProperty.call(I18N, key);
  function t(key, vars) {
    const row = I18N[key];
    let s = row ? (row[I18N_LANGS.indexOf(lang)] || row[0]) : key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    return s;
  }
  // translate a stored English value (status, plan, category, method) if we have a key for it
  const tr = (prefix, value) => (has(prefix + value) ? t(prefix + value) : value);
  const productDesc = (p) => {
    const row = I18N_PRODUCT_DESC[p.id];
    return row ? row[I18N_LANGS.indexOf(lang)] || row[0] : p.desc || "";
  };
  function applyI18n(root = document) {
    $$("[data-i18n]", root).forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-html]", root).forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); }); // our own markup from i18n.js
    $$("[data-i18n-ph]", root).forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    document.documentElement.lang = lang;
  }

  /* ---------- API ---------- */
  async function api(path, body) {
    const opts = body === undefined
      ? { credentials: "same-origin" }
      : { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    let res;
    try { res = await fetch("/api/" + path, opts); }
    catch { throw new Error(t("err.offline")); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.code && has("err." + data.code) && !path.startsWith("admin/")
        ? t("err." + data.code)
        : data.error || t("err.generic"));
      err.code = data.code;
      throw err;
    }
    return data;
  }

  /* ---------- helpers ---------- */
  const money = (usd) => { const c = CURRENCIES[currency]; return c.symbol + (usd * c.rate).toFixed(2); };
  const usd = (v) => "$" + Number(v).toFixed(2);
  const productById = (id) => PRODUCTS.find((p) => p.id === id);
  const fromPrice = (p) => Math.min(...p.plans.map((x) => x.price));
  const initials = (name) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const fmtDate = (d) => {
    const date = typeof d === "number" ? new Date(d * 1000) : new Date(d + "T00:00:00");
    return isNaN(date) ? String(d) : date.toLocaleDateString(lang, { year: "numeric", month: "short", day: "numeric" });
  };
  const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);
  const statusPill = (s) => `<span class="status status-${esc(s)}"><i class="fa-solid fa-circle"></i> ${esc(tr("status.", s))}</span>`;
  const pageHead = (icon, titleHtml, sub) => `
    <div class="page-head">
      <h1 class="section-title big"><i class="fa-solid ${icon} grad-icon"></i> ${titleHtml}</h1>
      ${sub ? `<p class="section-sub">${sub}</p>` : ""}
    </div>`;
  const discordBtn = (cls = "btn btn-primary") =>
    `<a href="#" data-discord class="${cls}"><i class="fa-brands fa-discord"></i> ${esc(t("pp.ticket"))}</a>`;

  function imgOr(src, alt, fallbackHTML, cls = "") {
    const wrap = document.createElement("div");
    wrap.className = "img-wrap " + cls;
    const img = new Image();
    img.alt = alt;
    img.loading = "lazy";
    img.onerror = () => { wrap.innerHTML = fallbackHTML; wrap.classList.add("is-fallback"); };
    img.src = src;
    wrap.appendChild(img);
    return wrap;
  }
  const placeholderCard = (p) =>
    `<div class="card-placeholder"><div class="ph-h">H</div><span>${esc(p.title.toUpperCase())}</span></div>`;

  /* ---------- toast ---------- */
  let toastTimer;
  function toast(msg) {
    const el = $("#toast"); el.textContent = msg; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 3000);
  }

  /* ---------- Discord / YouTube links (set in Admin → Settings) ---------- */
  function wireExternal() {
    const set = (sel, url) => $$(sel).forEach((a) => {
      a.href = url || "#";
      if (url) { a.target = "_blank"; a.rel = "noopener"; } else { a.removeAttribute("target"); }
    });
    set("[data-discord]", CONFIG.discord_url);
    set("[data-youtube]", CONFIG.youtube_url);
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-discord]") && !CONFIG.discord_url) { e.preventDefault(); toast(t("toast.nodiscord")); }
    if (e.target.closest("[data-youtube]") && !CONFIG.youtube_url) { e.preventDefault(); toast(t("toast.noyoutube")); }
  });

  /* ---------- dropdowns (delegated, so re-rendered menus work) ---------- */
  document.addEventListener("click", (e) => {
    const toggle = e.target.closest("[data-toggle]");
    const dd = toggle && toggle.closest(".dropdown");
    $$(".dropdown.open").forEach((d) => { if (d !== dd) d.classList.remove("open"); });
    if (dd) { e.preventDefault(); dd.classList.toggle("open"); }
  });

  function buildPickers() {
    $("#currencyMenu").innerHTML = Object.entries(CURRENCIES)
      .map(([code, c]) => `<button data-cur="${code}" class="${code === currency ? "active" : ""}">${c.symbol.trim()} ${code}</button>`).join("");
    $("#langMenu").innerHTML = LANGUAGES
      .map((l) => `<button data-lang="${l.code}" class="${l.code === lang ? "active" : ""}"><img class="flag" src="assets/flags/${l.flag}.png" alt=""> ${l.name}</button>`).join("");
    const c = CURRENCIES[currency];
    $("#currencyLabel").textContent = `${c.symbol.trim()} ${currency}`;
    const l = LANGUAGES.find((x) => x.code === lang) || LANGUAGES[0];
    $("#langLabel").textContent = l.name;
    $("#langFlag").src = `assets/flags/${l.flag}.png`;
  }
  $("#currencyMenu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cur]"); if (!b) return;
    currency = b.dataset.cur; store.set("currency", currency);
    $("#currencyMenu").parentElement.classList.remove("open");
    rerenderAll();
  });
  $("#langMenu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]"); if (!b) return;
    lang = b.dataset.lang; store.set("lang", lang);
    $("#langMenu").parentElement.classList.remove("open");
    rerenderAll();
  });

  // redraw everything that shows text or prices, keeping the current page and cart
  function rerenderAll() {
    applyI18n();
    buildPickers();
    renderAccount();
    renderCart();
    renderTrending();
    renderFaq();
    renderHomeReviews();
    if (modalProduct && $("#productModal").classList.contains("open")) fillProductModal();
    router({ keepModals: true });
  }

  /* ---------- account menu ---------- */
  function renderAccount() {
    const slot = $("#accountSlot");
    slot.classList.remove("open");
    slot.innerHTML = USER
      ? `<button class="pill-btn" data-toggle>${USER.avatar ? `<img class="hz-av" src="${esc(USER.avatar)}" alt="" referrerpolicy="no-referrer">` : `<i class="fa-solid fa-user"></i>`} ${esc(USER.username)} <i class="fa-solid fa-chevron-down caret"></i></button>
         <div class="dropdown-menu right">
           <a href="/purchases"><i class="fa-solid fa-bag-shopping"></i> ${esc(t("acct.purchases"))}</a>
           <a href="/reviews"><i class="fa-solid fa-star"></i> ${esc(t("acct.review"))}</a>
           <a href="/account"><i class="fa-solid fa-gear"></i> ${esc(t("acct.settings"))}</a>
           ${USER.is_admin ? `<a href="/admin"><i class="fa-solid fa-user-shield"></i> ${esc(t("acct.admin"))}</a>` : ""}
           <button data-logout><i class="fa-solid fa-right-from-bracket"></i> ${esc(t("acct.logout"))}</button>
         </div>`
      : `<a href="/login" class="pill-btn"><i class="fa-solid fa-user"></i> ${esc(t("nav.login"))}</a>`;
  }
  document.addEventListener("click", async (e) => {
    if (!e.target.closest("[data-logout]")) return;
    try { await api("logout", {}); } catch {}
    USER = null; renderAccount(); toast(t("toast.loggedout"));
    if (["purchases", "account", "admin"].includes(parseHash().name)) go("/");
    else router();
  });

  /* ---------- games marquee ---------- */
  function renderGames() {
    const track = $("#gamesTrack");
    const make = () => GAMES.forEach((g) => {
      const pill = document.createElement("div");
      pill.className = "game-pill";
      pill.appendChild(imgOr(g.icon, g.name, `<span class="initials">${initials(g.name)}</span>`, "game-icon"));
      pill.insertAdjacentHTML("beforeend", `<span>${esc(g.name)}</span><i class="dot"></i>`);
      track.appendChild(pill);
    });
    make(); make(); // duplicated so the loop is seamless
  }

  /* ---------- product cards ---------- */
  function productCard(p) {
    const card = document.createElement("button");
    card.className = "product-card";
    card.dataset.id = p.id;
    card.appendChild(imgOr(p.image, p.title, placeholderCard(p), "product-img"));
    card.insertAdjacentHTML("beforeend", `
      <div class="product-overlay">
        ${statusPill(p.status)}
        <div class="product-meta"><strong>${esc(p.title)}</strong><span>${esc(t("card.from", { p: money(fromPrice(p)) }))}</span></div>
      </div>`);
    card.addEventListener("click", () => openProduct(p.id));
    return card;
  }
  const GAME_NAMES = { fortnite: "Fortnite", valorant: "Valorant", "hwid-spoofer": "HWID Spoofer", "rob-run": "Rob Run", rust: "Rust", wardogs: "Wardogs", apex: "Apex Legends", "arc-raiders": "Arc Raiders" };
  function renderTrending() {
    const grid = $("#productGrid");
    grid.innerHTML = "";
    ["fortnite", "valorant", "hwid-spoofer", "rob-run"].forEach((g) => {
      const items = PRODUCTS.filter((p) => p.game === g); if (!items.length) return;
      const card = productCard({ ...items[0], title: GAME_NAMES[g], plans: items.flatMap((p) => p.plans) });
      const fresh = card.cloneNode(true);   // drop the "open one product" click
      fresh.addEventListener("click", () => { go("/products?game=" + g); });
      grid.appendChild(fresh);
    });
  }

  /* ---------- product modal ---------- */
  let modalProduct = null, modalPlan = 0;
  function openProduct(id) {
    const p = productById(id); if (!p) return;
    modalProduct = p; modalPlan = 0;
    const media = $("#modalMedia"); media.innerHTML = "";
    // wide banner across the top when the product has one, otherwise the tall card art beside the info
    $("#productModal .modal-grid").classList.toggle("has-banner", !!p.banner);
    media.appendChild(imgOr(p.banner || p.image, p.title, placeholderCard(p), "product-img"));
    fillProductModal();
    openModal("#productModal");
  }
  function fillProductModal() {
    const p = modalProduct;
    $("#modalTitle").textContent = p.title;
    $("#modalDesc").textContent = productDesc(p);
    $("#modalStatus").className = `badge status-${p.status}`;
    $("#modalStatus").innerHTML = `<i class="fa-solid fa-circle"></i> ${esc(tr("status.", p.status).toUpperCase())}`;
    renderPlans();
  }
  function renderPlans() {
    $("#modalPlans").innerHTML = modalProduct.plans.map((pl, i) =>
      `<button class="plan ${i === modalPlan ? "active" : ""}" data-i="${i}"><span>${esc(tr("plan.", pl.label))}</span><strong>${money(pl.price)}</strong></button>`).join("");
  }
  $("#modalPlans").addEventListener("click", (e) => {
    const b = e.target.closest(".plan"); if (!b) return;
    modalPlan = +b.dataset.i; renderPlans();
  });
  $("#modalAdd").addEventListener("click", () => { addToCart(modalProduct.id, modalPlan); closeModals(); openCart(); });

  function openModal(sel) { $(sel).classList.add("open"); $(sel).setAttribute("aria-hidden", "false"); document.body.classList.add("locked"); }
  function closeModals() { $$(".modal").forEach((m) => { m.classList.remove("open"); m.setAttribute("aria-hidden", "true"); }); document.body.classList.remove("locked"); }
  $$(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m || e.target.closest(".modal-close")) closeModals(); }));

  /* ---------- cart ---------- */
  function cleanCart() { // drop items whose product/plan no longer exists
    cart = cart.filter((l) => { const p = productById(l.id); return p && p.plans[l.plan]; });
    store.set("cart", cart);
  }
  const cartTotal = () => cart.reduce((s, l) => s + productById(l.id).plans[l.plan].price * l.qty, 0);
  function addToCart(id, planIdx = 0) {
    const line = cart.find((l) => l.id === id && l.plan === planIdx);
    if (line) line.qty = Math.min(10, line.qty + 1); else cart.push({ id, plan: planIdx, qty: 1 });
    store.set("cart", cart); renderCart();
    toast(t("toast.added", { p: productById(id).title }));
  }
  function renderCart() {
    if (!PRODUCTS.length) return;
    const count = cart.reduce((n, l) => n + l.qty, 0);
    $("#cartCount").textContent = count;
    $("#cartCount").hidden = count === 0;
    const box = $("#cartItems");
    if (!cart.length) {
      box.innerHTML = `<div class="empty"><i class="fa-solid fa-cart-shopping"></i><p>${esc(t("cart.empty"))}</p><a href="/products" class="btn btn-outline">${esc(t("btn.browse"))}</a></div>`;
    } else {
      box.innerHTML = cart.map((l, i) => {
        const p = productById(l.id), pl = p.plans[l.plan];
        return `<div class="cart-line">
          <img src="${esc(p.image)}" alt="" onerror="this.style.visibility='hidden'">
          <div class="cl-info"><strong>${esc(p.title)}</strong><span>${esc(tr("plan.", pl.label))}</span>
            <div class="qty"><button data-dec="${i}" aria-label="−">−</button><b>${l.qty}</b><button data-inc="${i}" aria-label="+">+</button></div></div>
          <div class="cl-right"><strong>${money(pl.price * l.qty)}</strong><button class="rm" data-rm="${i}" aria-label="×"><i class="fa-solid fa-trash"></i></button></div>
        </div>`;
      }).join("");
    }
    $("#cartTotal").textContent = money(cartTotal());
    $("#checkoutBtn").disabled = !cart.length;
  }
  $("#cartItems").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.inc) { const l = cart[+b.dataset.inc]; l.qty = Math.min(10, l.qty + 1); }
    else if (b.dataset.dec) { const l = cart[+b.dataset.dec]; l.qty--; if (l.qty < 1) cart.splice(+b.dataset.dec, 1); }
    else if (b.dataset.rm) cart.splice(+b.dataset.rm, 1);
    else return;
    store.set("cart", cart); renderCart();
    if (parseHash().name === "checkout") router({ keepModals: true }); // redraw the summary, leave the drawer open
  });
  $("#cartItems").addEventListener("click", (e) => { if (e.target.closest("a")) closeCart(); });
  const openCart = () => { $("#cartDrawer").classList.add("open"); $("#overlay").classList.add("open"); };
  const closeCart = () => { $("#cartDrawer").classList.remove("open"); $("#overlay").classList.remove("open"); };
  $("#cartBtn").addEventListener("click", openCart);
  $("#cartClose").addEventListener("click", closeCart);
  $("#overlay").addEventListener("click", closeCart);
  $("#checkoutBtn").addEventListener("click", () => { closeCart(); go("/checkout"); });
  $$("[data-add]").forEach((b) => b.addEventListener("click", () => openProduct(b.dataset.add)));
  document.addEventListener("click", (e) => { const a = e.target.closest("[data-open]"); if (a) { e.preventDefault(); go("/products?game=" + a.dataset.open); } });

  /* ---------- search ---------- */
  const sInput = $("#searchInput"), sRes = $("#searchResults");
  sInput.addEventListener("input", () => {
    const q = sInput.value.trim().toLowerCase();
    if (!q) { sRes.classList.remove("open"); return; }
    const hits = PRODUCTS.filter((p) => (p.title + " " + p.category + " " + tr("cat.", p.category)).toLowerCase().includes(q));
    sRes.innerHTML = hits.length
      ? hits.map((p) => `<button data-id="${esc(p.id)}"><img src="${esc(p.image)}" alt="" onerror="this.style.visibility='hidden'"><span>${esc(p.title)}</span><em>${money(fromPrice(p))}</em></button>`).join("")
      : `<div class="no-hit">${esc(t("search.none"))}</div>`;
    sRes.classList.add("open");
  });
  sInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { go("/products?q=" + encodeURIComponent(sInput.value.trim())); sRes.classList.remove("open"); sInput.blur(); }
  });
  sRes.addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]"); if (!b) return;
    sRes.classList.remove("open"); sInput.value = ""; openProduct(b.dataset.id);
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".search")) sRes.classList.remove("open"); });

  /* ---------- home: reviews marquee ---------- */
  function reviewCard(r) {
    return `<article class="review hz-rev">
        <div class="hz-rev-top"><div class="stars">${stars(r.stars)}</div><span>${fmtDate(r.created)}</span></div>
        <p>${esc(r.text)}</p>
        <div class="hz-rev-foot"><span class="hz-who"><i class="hz-pfp">${esc((r.username || "?")[0].toUpperCase())}${r.avatar ? `<img src="${esc(r.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</i><b>${esc(r.username)}</b></span><em><i class="fa-solid fa-circle-check"></i> Verified</em></div>
      </article>`;
  }
  let homeReviewsSeq = 0;
  async function renderHomeReviews() {
    const track = $("#reviewsTrack"), seq = ++homeReviewsSeq;
    try {
      const { reviews } = await api("reviews");
      if (seq !== homeReviewsSeq) return;
      if (!reviews.length) {
        track.parentElement.classList.add("static");
        track.innerHTML = `<div class="review review-empty"><i class="fa-regular fa-comment-dots"></i><p>${esc(t("rev.empty"))} <a href="/reviews" class="link">${esc(t("rev.first"))}</a></p></div>`;
        return;
      }
      const count = document.getElementById("hzCount"); if (count) count.textContent = reviews.length;
      track.innerHTML = reviews.slice(0, 8).map(reviewCard).join("");
    } catch (err) {
      if (seq !== homeReviewsSeq) return;
      track.parentElement.classList.add("static");
      track.innerHTML = `<div class="review review-empty"><p>${esc(err.message)}</p></div>`;
    }
  }

  /* ---------- FAQ ---------- */
  let faqOpen = 0;
  function renderFaq() {
    $("#faqList").innerHTML = FAQ.map((f, i) => `
      <div class="faq-item ${i === faqOpen ? "open" : ""}" data-i="${i}">
        <button class="faq-q"><span><i class="fa-solid ${f.icon}"></i> ${esc(t(f.q))}</span><i class="fa-solid fa-plus toggle"></i></button>
        <div class="faq-a"><p>${esc(t(f.a))}</p></div>
      </div>`).join("");
  }
  $("#faqList").addEventListener("click", (e) => {
    const q = e.target.closest(".faq-q"); if (!q) return;
    const item = q.parentElement, wasOpen = item.classList.contains("open");
    $$(".faq-item").forEach((x) => x.classList.remove("open"));
    faqOpen = wasOpen ? -1 : +item.dataset.i;
    if (!wasOpen) item.classList.add("open");
  });

  /* =====================================================================
     PAGES
     ===================================================================== */
  const loginPrompt = (promptKey, next) => `
    <div class="panel center auth-prompt">
      <i class="fa-solid fa-lock"></i>
      <h3>${esc(t(promptKey))}</h3>
      <p>${esc(t("prompt.need"))}</p>
      <div class="hero-cta center-flex">
        <a href="/login?next=${encodeURIComponent(next)}" class="btn btn-primary"><i class="fa-solid fa-right-to-bracket"></i> ${esc(t("btn.login"))}</a>
        <a href="/register?next=${encodeURIComponent(next)}" class="btn btn-ghost"><i class="fa-solid fa-user-plus"></i> ${esc(t("btn.create"))}</a>
      </div>
    </div>`;

  /* ----- PRODUCTS ----- */
  function pageProducts(view, params) {
    const cats = ["All", ...new Set(PRODUCTS.map((p) => p.category))];
    let cat = "All", sort = "popular", q = params.get("q") || "";
    const game = GAME_NAMES[params.get("game")] ? params.get("game") : "";
    view.innerHTML = `<div class="page container">
      ${game ? pageHead("fa-cubes", esc(GAME_NAMES[game]) + " <span class='grad'>Products</span>", 'Pick the one you want. <a class="link" href="/products">See all products</a>') : pageHead("fa-cubes", t("pg.products.html"), esc(t("pg.products.sub")))}
      <div class="toolbar">
        <div class="chips-row" id="catChips" ${game ? "hidden" : ""}>${cats.map((c) => `<button class="filter-chip ${c === cat ? "active" : ""}" data-cat="${esc(c)}">${esc(tr("cat.", c))}</button>`).join("")}</div>
        <div class="toolbar-right">
          <div class="field-inline"><i class="fa-solid fa-magnifying-glass"></i><input id="pSearch" placeholder="${esc(t("filter.ph"))}" value="${esc(q)}"></div>
          <select id="pSort" class="select">
            ${["popular", "low", "high", "name"].map((s) => `<option value="${s}">${esc(t("sort." + s))}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="tile-grid" id="tileGrid"></div>
    </div>`;
    const draw = () => {
      const needle = q.toLowerCase();
      let list = PRODUCTS.filter((p) => (!game || p.game === game) && (cat === "All" || p.category === cat) && p.title.toLowerCase().includes(needle));
      if (sort === "low") list = [...list].sort((a, b) => fromPrice(a) - fromPrice(b));
      if (sort === "high") list = [...list].sort((a, b) => fromPrice(b) - fromPrice(a));
      if (sort === "name") list = [...list].sort((a, b) => a.title.localeCompare(b.title));
      const grid = $("#tileGrid", view); grid.innerHTML = "";
      if (!list.length) { grid.innerHTML = `<div class="panel center muted span-all">${esc(t("products.none"))}</div>`; return; }
      list.forEach((p) => {
        const tile = document.createElement("div");
        tile.className = "tile";
        tile.appendChild(productCard(p));
        tile.insertAdjacentHTML("beforeend", `
          <div class="tile-body">
            <div class="tile-row"><strong>${esc(p.title)}</strong>${statusPill(p.status)}</div>
            <div class="tile-row"><span class="muted">${esc(tr("cat.", p.category))}</span><span class="price">${esc(t("card.from", { p: money(fromPrice(p)) }))}</span></div>
            <button class="btn btn-primary btn-block" data-view="${esc(p.id)}"><i class="fa-solid fa-cart-plus"></i> ${esc(t("btn.plans"))}</button>
          </div>`);
        grid.appendChild(tile);
      });
    };
    $("#catChips", view).addEventListener("click", (e) => {
      const b = e.target.closest("[data-cat]"); if (!b) return;
      cat = b.dataset.cat; $$(".filter-chip", view).forEach((x) => x.classList.toggle("active", x === b)); draw();
    });
    $("#pSearch", view).addEventListener("input", (e) => { q = e.target.value; draw(); });
    $("#pSort", view).addEventListener("change", (e) => { sort = e.target.value; draw(); });
    $("#tileGrid", view).addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) openProduct(b.dataset.view); });
    draw();
    if (pendingOpen) { const id = pendingOpen; pendingOpen = null; setTimeout(() => openProduct(id), 0); }
  }

  /* ----- STATUS ----- */
  function pageStatus(view) {
    const counts = PRODUCTS.reduce((a, p) => ((a[p.status] = (a[p.status] || 0) + 1), a), {});
    const allGood = PRODUCTS.every((p) => p.status === "undetected");
    view.innerHTML = `<div class="page container narrow-wide">
      ${pageHead("fa-chart-line", t("pg.status.html"), esc(t("pg.status.sub")))}
      <div class="status-banner ${allGood ? "ok" : "warn"}">
        <i class="fa-solid ${allGood ? "fa-circle-check" : "fa-triangle-exclamation"}"></i>
        <div><strong>${esc(t(allGood ? "status.allok" : "status.some"))}</strong>
        <span>${["undetected", "updating", "detected"].map((s) => `${counts[s] || 0} ${esc(t("status." + s))}`).join(" · ")}</span></div>
      </div>
      <div class="panel table-panel">
        <table class="table">
          <thead><tr><th>${esc(t("th.product"))}</th><th>${esc(t("th.category"))}</th><th>${esc(t("th.status"))}</th><th>${esc(t("th.updated"))}</th><th></th></tr></thead>
          <tbody>${PRODUCTS.map((p) => `
            <tr>
              <td><div class="cell-product"><img src="${esc(p.image)}" alt="" onerror="this.style.visibility='hidden'"><strong>${esc(p.title)}</strong></div></td>
              <td class="muted">${esc(tr("cat.", p.category))}</td>
              <td>${statusPill(p.status)}</td>
              <td class="muted">${p.updated ? esc(fmtDate(p.updated)) : "—"}</td>
              <td class="right"><button class="btn btn-outline small" data-view="${esc(p.id)}">${esc(t("btn.view"))}</button></td>
            </tr>`).join("")}</tbody>
        </table>
      </div>
      <div class="legend">
        ${["undetected", "updating", "detected"].map((s) => `<span>${statusPill(s)} ${esc(t("legend." + s))}</span>`).join("")}
      </div>
    </div>`;
    $(".table", view).addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) openProduct(b.dataset.view); });
  }

  /* ----- PURCHASES ----- */
  function orderItemHtml(o, it) {
    let right;
    if (it.license_key) {
      right = `<div class="key"><code>${esc(it.license_key)}</code>
        <button class="icon-btn" data-copy="${esc(it.license_key)}" title="${esc(t("btn.copy"))}" aria-label="${esc(t("btn.copy"))}"><i class="fa-regular fa-copy"></i></button>
        ${it.download ? `<a class="btn btn-outline small" href="${esc(it.download)}" target="_blank" rel="noopener"><i class="fa-solid fa-download"></i> ${esc(t("btn.download"))}</a>` : ""}
      </div>`;
    } else if (o.status === "completed") right = `<span class="muted"><i class="fa-solid fa-hourglass-half"></i> ${esc(t("purch.waitkey"))}</span>`;
    else if (o.status === "pending") right = `<span class="muted">${esc(t("purch.afterpay"))}</span>`;
    else right = `<span class="muted">—</span>`;
    return `<div class="order-item">
      <div><strong>${esc(it.product_title)}</strong><span class="muted"> · ${esc(tr("plan.", it.plan))}</span></div>
      ${right}
    </div>`;
  }
  async function pagePurchases(view, params) {
    const head = (sub) => pageHead("fa-bag-shopping", "Your <span class='grad'>Purchases</span>", sub || "");
    if (!USER) { view.innerHTML = `<div class="page container narrow-wide">${head()}${loginPrompt("prompt.purchases", "purchases")}</div>`; return; }
    view.innerHTML = `<div class="page container narrow-wide">${head()}<div class="panel center muted"><i class="fa-solid fa-spinner fa-spin"></i> Loading your orders...</div></div>`;
    let d;
    try { d = await api("orders"); }
    catch (err) {
      if (err.code === "auth") { USER = null; renderAccount(); go("/login?next=purchases"); return; }
      view.innerHTML = `<div class="page container narrow-wide">${head()}<div class="panel center"><p class="form-error">${esc(err.message)}</p></div></div>`; return;
    }
    const mine = (d.orders || []).slice().sort((a, b) => String(b.created).localeCompare(String(a.created)));
    const pill = (s) => { s = String(s || "").toLowerCase();
      const k = /complet|paid|deliver/.test(s) ? "ok" : /pend|wait|process|unpaid/.test(s) ? "wait" : "bad";
      const label = k === "ok" ? "Completed" : k === "wait" ? "Waiting for payment" : (s ? s[0].toUpperCase() + s.slice(1).replace(/_/g, " ") : "Unknown");
      return `<span class="hz-pill ${k}">${esc(label)}</span>`; };
    const when = (c) => { const t = new Date(c); return isNaN(t) ? "" : t.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); };
    view.innerHTML = `<div class="page container narrow-wide">
      ${head(esc("Orders bought with " + (USER.email || "your Discord email")))}
      ${d.note ? `<div class="panel center muted">${esc(d.note)}</div>` : ""}
      ${!mine.length ? `<div class="panel center auth-prompt"><i class="fa-solid fa-box-open"></i><h3>No purchases found</h3>
        <p>Orders show here when they were bought with the email on your Discord account. Bought with a different email? Open a ticket with your order number.</p>
        <a href="/products" class="btn btn-primary"><i class="fa-solid fa-bag-shopping"></i> Browse products</a></div>` : ""}
      ${mine.map((o) => `<div class="panel order">
        <div class="order-head">
          <div><strong>Order #${esc(o.id)}</strong><span class="muted"> · ${esc(when(o.created))}${o.method ? " · " + esc(String(o.method).replace(/_/g, " ")) : ""}</span></div>
          <div class="order-right">${pill(o.status)}<strong>${money(+o.total || 0)}</strong></div>
        </div>
        <div class="order-items">${(o.items || []).map((it) => `<div class="order-item">
          <div><strong>${esc(it.title || "Product")}</strong>${it.variant ? `<span class="muted"> · ${esc(it.variant)}</span>` : ""}${it.qty > 1 ? `<span class="muted"> × ${esc(it.qty)}</span>` : ""}</div>
          <span class="muted"><i class="fa-solid fa-envelope"></i> Key sent by email</span></div>`).join("")}</div>
      </div>`).join("")}
      ${mine.length ? `<p class="muted small-print center">Lost a key? Open a ticket in our Discord with the order number.</p>` : ""}
    </div>`;
    return;
    view.innerHTML = `<div class="page container narrow-wide">${pageHead("fa-bag-shopping", "Your <span class='grad'>Purchases</span>")}<div class="panel" style="text-align:center;padding:34px"><p style="margin-bottom:18px">Your keys arrive by email, or in your ticket on our Discord. Lost one? Open a ticket with your invoice ID.</p><a href="#" data-discord class="btn btn-primary" id="hzStubGo"><i class="fa-brands fa-discord"></i> Open our Discord</a></div></div>`;
    const go = view.querySelector("#hzStubGo"); go.href = CONFIG.discord_url; go.target = "_blank"; go.rel = "noopener";
    return;
    if (!USER) { view.innerHTML = `<div class="page container narrow-wide">${pageHead("fa-bag-shopping", t("pg.purch.html"))}${loginPrompt("prompt.purchases", "purchases")}</div>`; return; }
    const { orders } = await api("orders");
    const newId = +params.get("new");
    view.innerHTML = `<div class="page container narrow-wide">
      ${pageHead("fa-bag-shopping", t("pg.purch.html"), esc(t("pg.purch.sub", { u: USER.username })))}
      ${!orders.length ? `<div class="panel center auth-prompt"><i class="fa-solid fa-box-open"></i><h3>${esc(t("purch.none"))}</h3><p>${esc(t("purch.none2"))}</p><a href="/products" class="btn btn-primary"><i class="fa-solid fa-bag-shopping"></i> ${esc(t("btn.browse"))}</a></div>` : ""}
      ${orders.map((o) => `
        <div class="panel order ${o.id === newId ? "highlight" : ""} ${o.status === "cancelled" ? "is-cancelled" : ""}">
          <div class="order-head">
            <div><strong>${esc(t("purch.order", { n: o.id }))}</strong><span class="muted"> · ${fmtDate(o.created)} · ${esc(tr("method.", o.method))}</span></div>
            <div class="order-right">${statusPill(o.status)}<strong>${money(o.total_usd)}</strong></div>
          </div>
          ${o.status === "pending" ? `<div class="note"><i class="fa-brands fa-discord"></i> <span>${esc(t("purch.pending", { n: o.id }))}</span> ${discordBtn("btn btn-primary small")}</div>` : ""}
          ${o.status === "cancelled" ? `<div class="note muted-note"><i class="fa-solid fa-ban"></i> <span>${esc(t("purch.cancelled"))}</span></div>` : ""}
          <div class="order-items">${o.items.map((it) => orderItemHtml(o, it)).join("")}</div>
        </div>`).join("")}
    </div>`;
    if (newId) setTimeout(() => { const el = $(".order.highlight"); el && el.scrollIntoView({ block: "center" }); }, 0);
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy]"); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); toast(t("toast.copied")); }
    catch { toast(t("toast.copyfail")); }
  });

  /* ----- REVIEWS ----- */
  async function pageReviews(view) {
    const data = await api("reviews");
    const avg = data.average || 0;
    const formHtml = !USER
      ? `<div class="panel center muted">Bought something? Run <b>/vouch</b> in our Discord to add your review.</div>`
      : !data.can_review
        ? `<div class="panel center muted">Bought something? Run <b>/vouch</b> in our Discord to add your review.</div>`
        : `<form class="panel review-form" id="reviewForm">
            <h3>${esc(t("rev.write"))}</h3>
            <div class="star-pick" id="starPick">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n}/5">★</button>`).join("")}</div>
            <select class="select" name="product_id"><option value="">${esc(t("rev.general"))}</option>${PRODUCTS.map((p) => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join("")}</select>
            <textarea name="text" rows="4" maxlength="500" placeholder="${esc(t("rev.ph"))}"></textarea>
            <div class="form-foot"><span class="muted" id="charCount">0 / 500</span><button class="btn btn-primary" type="submit"><i class="fa-solid fa-paper-plane"></i> ${esc(t("rev.post"))}</button></div>
            <p class="form-error" id="reviewErr"></p>
          </form>`;
    view.innerHTML = `<div class="page container">
      ${pageHead("fa-comments", t("pg.rev.html"), esc(t("pg.rev.sub")))}
      <div class="reviews-layout">
        <aside>
          <div class="panel rating-summary">
            <div class="big-rating">${data.count ? avg.toFixed(1) : "–"}<span>/5</span></div>
            <div class="stars">${stars(Math.round(avg))}</div>
            <p class="muted">${esc(t(data.count === 1 ? "rev.count1" : "rev.countN", { n: data.count }))}</p>
          </div>
          ${formHtml}
        </aside>
        <div class="review-grid">${data.reviews.length ? data.reviews.map(reviewCard).join("") : `<div class="panel center muted span-all">${esc(t("rev.none"))}</div>`}</div>
      </div>
    </div>`;
    const form = $("#reviewForm", view);
    if (!form) return;
    let rating = 0;
    const pick = $("#starPick", view);
    const paint = (n) => $$("button", pick).forEach((b) => b.classList.toggle("on", +b.dataset.star <= n));
    pick.addEventListener("click", (e) => { const b = e.target.closest("[data-star]"); if (b) { rating = +b.dataset.star; paint(rating); } });
    pick.addEventListener("mouseover", (e) => { const b = e.target.closest("[data-star]"); if (b) paint(+b.dataset.star); });
    pick.addEventListener("mouseleave", () => paint(rating));
    form.text.addEventListener("input", () => ($("#charCount", form).textContent = `${form.text.value.length} / 500`));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      $("#reviewErr", form).textContent = "";
      try {
        await api("reviews", { stars: rating, text: form.text.value, product_id: form.product_id.value || null });
        toast(t("toast.review"));
        renderHomeReviews();
        router();
      } catch (err) { $("#reviewErr", form).textContent = err.message; }
    });
  }

  /* ----- LOGIN / REGISTER ----- */
  function pageAuth(view, params, mode) {
    const nextQ = params.get("next") || "";
    if (USER) { go("/" + (nextQ || "account")); return; }
    view.innerHTML = `<div class="page container auth-wrap"><div class="panel auth-card hz-login">
      <img src="assets/img/logo.svg" alt="" class="auth-logo">
      <h2>Welcome to <span class="grad">Hanzo</span></h2>
      <p class="muted">Log in with Discord to see your purchases. No password needed.</p>
      <a href="#" class="btn btn-primary btn-block hz-discord-btn" id="hzDiscordLogin"><i class="fa-brands fa-discord"></i> Continue with Discord</a>
      ${HzAuth.error ? `<p class="form-error">${esc(HzAuth.error)}</p>` : ""}
      <p class="muted small-print">You don't need an account to buy. Your purchases show here when they were bought with the email on your Discord account.</p>
    </div></div>`;
    HzAuth.error = "";
    $("#hzDiscordLogin", view).addEventListener("click", (e) => { e.preventDefault(); location.href = HzAuth.loginUrl(nextQ ? "/" + nextQ : ""); });
    return;
    view.innerHTML = `<div class="page container narrow-wide">${pageHead("fa-user", "No <span class='grad'>account</span> needed")}<div class="panel" style="text-align:center;padding:34px"><p style="margin-bottom:18px">You do not need to log in to buy. Add what you want to the cart and check out. For help with an order, open a ticket.</p><a href="#" data-discord class="btn btn-primary" id="hzStubGo"><i class="fa-brands fa-discord"></i> Open our Discord</a></div></div>`;
    const go = view.querySelector("#hzStubGo"); go.href = CONFIG.discord_url; go.target = "_blank"; go.rel = "noopener";
    return;
    const next = params.get("next") || "";
    if (USER) { go("/" + next); return; }
    const isLogin = mode === "login";
    const q = next ? "?next=" + encodeURIComponent(next) : "";
    view.innerHTML = `<div class="page container auth-wrap">
      <div class="panel auth-card">
        <img src="assets/img/logo.svg" alt="" class="auth-logo">
        <div class="tabs">
          <a href="/login${q}" class="${isLogin ? "active" : ""}">${esc(t("btn.login"))}</a>
          <a href="/register${q}" class="${!isLogin ? "active" : ""}">${esc(t("btn.create"))}</a>
        </div>
        <form id="authForm" novalidate>
          ${isLogin
            ? `<label>${esc(t("auth.userOrEmail"))}<input name="login" autocomplete="username" required></label>`
            : `<label>${esc(t("auth.username"))}<input name="username" autocomplete="username" required maxlength="20" placeholder="${esc(t("auth.userhint"))}"></label>
               <label>${esc(t("auth.email"))}<input name="email" type="email" autocomplete="email" required></label>`}
          <label>${esc(t("auth.password"))}<input name="password" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" required minlength="8" ${isLogin ? "" : `placeholder="${esc(t("auth.pwhint"))}"`}></label>
          <p class="form-error" id="authErr"></p>
          <button class="btn btn-primary btn-block" type="submit"><i class="fa-solid ${isLogin ? "fa-right-to-bracket" : "fa-user-plus"}"></i> ${esc(t(isLogin ? "btn.login" : "btn.create"))}</button>
        </form>
        ${isLogin ? `<p class="muted small-print center"><i class="fa-brands fa-discord"></i> ${esc(t("auth.forgot"))}</p>` : ""}
      </div>
    </div>`;
    const form = $("#authForm", view);
    setTimeout(() => form.querySelector("input").focus(), 0);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true; $("#authErr", form).textContent = "";
      const f = Object.fromEntries(new FormData(form));
      try {
        const { user } = await api(isLogin ? "login" : "register", f);
        USER = user; renderAccount();
        toast(t(isLogin ? "toast.welcome" : "toast.created", { u: user.username }));
        go("/" + next);
      } catch (err) { $("#authErr", form).textContent = err.message; btn.disabled = false; }
    });
  }

  /* ----- CHECKOUT -----
     One SellApp order for the whole cart: our bot (Railway) creates it and answers with SellApp's payment page.
     If the bot can't be reached, each product can still be paid on its own SellApp page. */
  const PAY_BOT = "https://plasma-bot-production.up.railway.app";
  const PAY_METHODS = [
    { id: "CASHAPP", name: "method.cashapp", sub: "co.cashapp", logo: `<span class="pay-logo cashapp">$</span>` },
    { id: "SOL", name: "method.sol", sub: "co.sol", logo: `<span class="pay-logo sol"><svg viewBox="0 0 24 20" aria-hidden="true"><defs><linearGradient id="solGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9945ff"/><stop offset="1" stop-color="#14f195"/></linearGradient></defs><path fill="url(#solGrad)" d="M4 1h19l-3 4H1zM1 8h19l3 4H4zM4 15h19l-3 4H1z"/></svg></span>` },
  ];
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  let coEmail = "";   // kept while the page redraws (cart edits, language or currency change)
  function pageCheckout(view) {
    const head = pageHead("fa-lock", t("pg.co.html"), esc(t("co.sub")));
    const last = store.get("lastPay", null);
    const resume = last && Date.now() - last.at < 2 * 3600e3
      ? `<div class="note co-resume"><i class="fa-solid fa-clock-rotate-left"></i><span>${esc(t("co.resume"))}</span><a class="btn btn-primary small" href="${esc(last.url)}">${esc(t("co.resume.btn"))}</a></div>` : "";
    if (!cart.length) {
      view.innerHTML = `<div class="page container narrow-wide">${head}${resume}<div class="panel center auth-prompt"><i class="fa-solid fa-cart-shopping"></i><h3>${esc(t("cart.empty"))}</h3><a href="/products" class="btn btn-primary">${esc(t("btn.browse"))}</a></div></div>`;
      return;
    }
    if (!coEmail && USER && USER.email) coEmail = USER.email;
    const method = PAY_METHODS.some((m) => m.id === store.get("payMethod")) ? store.get("payMethod") : PAY_METHODS[0].id;
    const total = cartTotal();
    view.innerHTML = `<div class="page container narrow-wide">
      ${head}${resume}
      <form class="checkout" id="coForm" novalidate>
        <div class="co-main">
          <div class="panel">
            <h3 class="panel-title"><span class="co-step">1</span> ${esc(t("co.contact"))}</h3>
            <label class="co-field">${esc(t("co.email"))}
              <input type="email" id="coEmail" name="email" autocomplete="email" inputmode="email" required placeholder="you@example.com" value="${esc(coEmail)}">
            </label>
            <p class="muted co-hint"><i class="fa-solid fa-envelope"></i> ${esc(t("co.email.hint"))}</p>
          </div>
          <div class="panel">
            <h3 class="panel-title"><span class="co-step">2</span> ${esc(t("co.method"))}</h3>
            <div class="methods">${PAY_METHODS.map((m) => `
              <label class="method"><input type="radio" name="method" value="${m.id}" ${m.id === method ? "checked" : ""}>
                ${m.logo}
                <div><strong>${esc(t(m.name))}</strong><span>${esc(t(m.sub))}</span></div></label>`).join("")}
            </div>
            <div class="note"><i class="fa-solid fa-shield-halved"></i> <span>${esc(t("co.secure"))}</span></div>
          </div>
        </div>
        <div class="panel co-summary">
          <h3 class="panel-title co-sum-head"><span>${esc(t("co.summary"))}</span><button type="button" class="link co-edit" id="coEdit">${esc(t("co.edit"))}</button></h3>
          ${cart.map((l) => { const p = productById(l.id), pl = p.plans[l.plan]; return `
            <div class="co-line">
              <img src="${esc(p.image)}" alt="" onerror="this.style.visibility='hidden'">
              <div class="co-line-info"><strong>${esc(p.title)}</strong><span class="muted">${esc(tr("plan.", pl.label))}${l.qty > 1 ? ` × ${l.qty}` : ""}</span></div>
              <strong>${money(pl.price * l.qty)}</strong>
            </div>`; }).join("")}
          <div class="sum-line total"><span>${esc(t("cart.total"))}</span><strong>${money(total)}</strong></div>
          ${currency !== "USD" ? `<p class="muted co-usd">${esc(t("co.usd", { usd: usd(total) }))}</p>` : ""}
          <label class="check waiver"><input type="checkbox" id="waiver"> <span>${esc(t("co.waiver"))}</span></label>
          <p class="form-error" id="payErr" role="alert"></p>
          <div id="coFallback"></div>
          <button type="submit" class="btn btn-primary btn-block" id="placeOrder"><i class="fa-solid fa-lock"></i> <span>${esc(t("co.pay", { total: money(total) }))}</span></button>
          <p class="muted small-print">${t("co.agree.html")}</p>
        </div>
      </form>
    </div>`;
    const form = $("#coForm", view), email = $("#coEmail", view), err = $("#payErr", view), btn = $("#placeOrder", view);
    email.addEventListener("input", () => { coEmail = email.value.trim(); email.classList.remove("bad"); });
    $$("input[name=method]", view).forEach((r) => r.addEventListener("change", () => store.set("payMethod", r.value)));
    $("#waiver", view).addEventListener("change", (e) => { if (e.target.checked) { e.target.closest("label").classList.remove("attention"); err.textContent = ""; } });
    $("#coEdit", view).addEventListener("click", openCart);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      err.textContent = "";
      const addr = email.value.trim(), waiver = $("#waiver", view);
      if (!EMAIL_RE.test(addr)) { err.textContent = t("err.email"); email.classList.add("bad"); email.focus(); return; }
      if (!waiver.checked) { err.textContent = t("err.waiver"); waiver.closest("label").classList.add("attention"); waiver.focus(); return; }
      const lines = cart.map((l) => ({ p: productById(l.id), pl: productById(l.id).plans[l.plan], qty: l.qty }));
      btn.disabled = true;
      const label = $("span", btn).textContent;
      btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${esc(t("co.creating"))}</span>`;
      const restore = () => { btn.disabled = false; btn.innerHTML = `<i class="fa-solid fa-lock"></i> <span>${esc(label)}</span>`; };
      let res, data = {};
      try {
        res = await fetch(PAY_BOT + "/api/checkout", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000),
          body: JSON.stringify({ email: addr, method: $("input[name=method]:checked", view).value, items: lines.map((l) => ({ variant: l.pl.variant, qty: l.qty })) }),
        });
        data = await res.json().catch(() => ({}));
      } catch { res = null; }
      if (res && res.ok && data.url) {
        store.set("lastPay", { url: data.url, at: Date.now() });
        cart = []; store.set("cart", cart); renderCart();
        location.href = data.url;   // SellApp's payment page
        return;
      }
      restore();
      if (res && res.status >= 400 && res.status < 500 && data.error) { err.textContent = data.error; return; }
      // the bot is down or failing: let them pay product by product on SellApp instead
      err.textContent = t("co.down");
      $("#coFallback", view).innerHTML = `<ul class="co-fallback">${lines.map((l) => `
        <li><span>${esc(l.p.title)} · ${esc(tr("plan.", l.pl.label))}${l.qty > 1 ? ` × ${l.qty}` : ""}</span>
          <a class="btn btn-outline small" href="${esc(l.p.sellapp)}" target="_blank" rel="noopener">${esc(t("co.paysell"))} <i class="fa-solid fa-arrow-up-right-from-square"></i></a></li>`).join("")}</ul>`;
    });
  }

  /* ----- ACCOUNT ----- */
  function pageAccount(view) {
    if (!USER) { view.innerHTML = `<div class="page container narrow-wide">${pageHead("fa-user", "Your <span class='grad'>Account</span>")}${loginPrompt("prompt.account", "account")}</div>`; return; }
    view.innerHTML = `<div class="page container narrow-wide">
      ${pageHead("fa-user", "Your <span class='grad'>Account</span>")}
      <div class="panel hz-acct">
        <img class="hz-acct-av" src="${esc(USER.avatar)}" alt="" referrerpolicy="no-referrer">
        <div class="hz-acct-who"><strong>${esc(USER.username)}</strong><span class="muted">@${esc(USER.handle || USER.username)}</span>${USER.email ? `<span class="muted">${esc(USER.email)}</span>` : ""}</div>
        <span class="hz-pill ok"><i class="fa-brands fa-discord"></i> Linked with Discord</span>
      </div>
      <div class="hz-acct-links">
        <a href="/purchases" class="panel"><i class="fa-solid fa-bag-shopping"></i><strong>My purchases</strong><span class="muted">Orders bought with your Discord email</span></a>
        <a href="#" data-discord class="panel" id="hzAcctTicket"><i class="fa-brands fa-discord"></i><strong>Get help</strong><span class="muted">Open a ticket in our Discord</span></a>
        <a href="/products" class="panel"><i class="fa-solid fa-store"></i><strong>Shop</strong><span class="muted">Browse all products</span></a>
      </div>
      <p class="center"><button class="btn btn-outline small" data-logout><i class="fa-solid fa-right-from-bracket"></i> Log out</button></p>
    </div>`;
    const tk = $("#hzAcctTicket", view); tk.href = CONFIG.discord_url; tk.target = "_blank"; tk.rel = "noopener";
    return;
    if (!USER) { view.innerHTML = `<div class="page container narrow-wide">${pageHead("fa-gear", t("pg.acct.html"))}${loginPrompt("prompt.account", "account")}</div>`; return; }
    view.innerHTML = `<div class="page container narrow-wide">
      ${pageHead("fa-gear", t("pg.acct.html"))}
      <div class="account-grid">
        <div class="panel">
          <h3 class="panel-title">${esc(t("acct.details"))}</h3>
          <div class="acct-id">
            <span class="avatar big">${esc(USER.username[0].toUpperCase())}</span>
            <div><strong>${esc(USER.username)}</strong><span class="muted">${esc(USER.email)}</span>
              ${USER.created ? `<span class="muted small">${esc(t("acct.member", { d: fmtDate(USER.created) }))}</span>` : ""}</div>
          </div>
          <div class="acct-links">
            <a href="/purchases" class="btn btn-outline small"><i class="fa-solid fa-bag-shopping"></i> ${esc(t("acct.purchases"))}</a>
            ${USER.is_admin ? `<a href="/admin" class="btn btn-outline small"><i class="fa-solid fa-user-shield"></i> ${esc(t("acct.admin"))}</a>` : ""}
          </div>
        </div>
        <form class="panel" id="pwForm" novalidate>
          <h3 class="panel-title">${esc(t("acct.change"))}</h3>
          <input type="text" name="username" value="${esc(USER.username)}" autocomplete="username" hidden>
          <label class="field">${esc(t("acct.current"))}<input name="current" type="password" autocomplete="current-password" required></label>
          <label class="field">${esc(t("acct.new"))}<input name="new" type="password" autocomplete="new-password" required minlength="8" placeholder="${esc(t("auth.pwhint"))}"></label>
          <p class="muted small-print">${esc(t("acct.note"))}</p>
          <p class="form-error" id="pwErr"></p>
          <button class="btn btn-primary" type="submit"><i class="fa-solid fa-key"></i> ${esc(t("acct.save"))}</button>
        </form>
      </div>
    </div>`;
    const form = $("#pwForm", view);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true; $("#pwErr", form).textContent = "";
      try {
        await api("account/password", { current: form.current.value, new: form.new.value });
        form.reset(); toast(t("toast.pwchanged"));
      } catch (err) { $("#pwErr", form).textContent = err.message; }
      btn.disabled = false;
    });
  }

  /* ----- LEGAL ----- */
  function pageLegal(view, params, key) {
    view.innerHTML = `<div class="page container narrow-wide">
      ${pageHead("fa-file-lines", t(`pg.${key}.html`), esc(t("legal.updated", { d: fmtDate(LEGAL_UPDATED) })))}
      <div class="panel legal" lang="en">
        ${LEGAL[key].map(([h, p]) => `<h3>${esc(h)}</h3><p>${esc(p)}</p>`).join("")}
        <p class="muted"><i class="fa-brands fa-discord"></i> ${discordBtn("link")}</p>
      </div>
    </div>`;
  }

  /* =====================================================================
     ADMIN PANEL (English only — it's for you, not customers)
     ===================================================================== */
  const ADMIN_TABS = [
    ["overview", "fa-gauge", "Overview"], ["orders", "fa-receipt", "Orders"], ["products", "fa-cubes", "Products"],
    ["stock", "fa-key", "Key stock"], ["users", "fa-users", "Users"], ["reviews", "fa-star", "Reviews"], ["settings", "fa-sliders", "Settings"],
  ];
  const adminDate = (ts) => new Date(ts * 1000).toLocaleString("en-GB", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const STATUS_LIST = ["undetected", "updating", "detected"];

  async function refreshProducts() {
    PRODUCTS = (await api("products")).products;
    cleanCart(); renderCart(); renderTrending();
  }

  async function pageAdmin(view, params) {
    if (!USER) { view.innerHTML = `<div class="page container">${pageHead("fa-user-shield", "Admin <span class='grad'>Panel</span>")}${loginPrompt("prompt.need", "admin")}</div>`; return; }
    if (!USER.is_admin) {
      view.innerHTML = `<div class="page container narrow-wide">${pageHead("fa-user-shield", "Admin <span class='grad'>Panel</span>")}
        <div class="panel center auth-prompt"><i class="fa-solid fa-ban"></i><h3>${esc(t("err.forbidden"))}</h3></div></div>`;
      return;
    }
    const tab = ADMIN_TABS.some(([id]) => id === params.get("tab")) ? params.get("tab") : "overview";
    const ov = await api("admin/overview");
    view.innerHTML = `<div class="page container admin">
      ${pageHead("fa-user-shield", "Admin <span class='grad'>Panel</span>", `Signed in as <strong>${esc(USER.username)}</strong> · payment mode: <strong class="${ov.config.payment_mode === "test" ? "warn-text" : "ok-text"}">${ov.config.payment_mode === "test" ? "TEST (orders auto-complete)" : "MANUAL (you confirm payments)"}</strong>`)}
      <div class="admin-tabs">${ADMIN_TABS.map(([id, icon, label]) => `
        <a href="/admin?tab=${id}" class="${id === tab ? "active" : ""}"><i class="fa-solid ${icon}"></i> ${label}
          ${id === "orders" && ov.pending ? `<b class="count">${ov.pending}</b>` : ""}${id === "stock" && ov.waiting_keys ? `<b class="count warn">${ov.waiting_keys}</b>` : ""}</a>`).join("")}
      </div>
      <div id="adminBody"></div>
    </div>`;
    const body = $("#adminBody", view);
    await ADMIN_PAGES[tab](body, ov);
  }

  const reload = () => router({ keepScroll: true });
  async function adminAct(fn, okMsg) {
    try { const r = await fn(); if (okMsg) toast(typeof okMsg === "function" ? okMsg(r) : okMsg); await reload(); return r; }
    catch (err) { toast(err.message); }
  }

  const ADMIN_PAGES = {
    overview(body, ov) {
      const stat = (icon, label, val, href) => `<a class="panel stat-card" href="${href}"><i class="fa-solid ${icon}"></i><div><strong>${val}</strong><span>${label}</span></div></a>`;
      const stockMap = Object.fromEntries(ov.stock.map((s) => [s.product_id + "|" + s.plan, s.available]));
      body.innerHTML = `
        <div class="stat-grid">
          ${stat("fa-users", "Users", ov.users, "/admin?tab=users")}
          ${stat("fa-receipt", "Orders", ov.orders, "/admin?tab=orders")}
          ${stat("fa-hourglass-half", "Awaiting payment", ov.pending, "/admin?tab=orders")}
          ${stat("fa-sack-dollar", "Revenue (completed)", usd(ov.revenue_usd), "/admin?tab=orders")}
          ${stat("fa-key", "Paid, waiting for a key", ov.waiting_keys, "/admin?tab=stock")}
          ${stat("fa-star", "Reviews", ov.reviews, "/admin?tab=reviews")}
        </div>
        ${ov.config.payment_mode === "test" ? `<div class="note test-note"><i class="fa-solid fa-flask"></i> <span><strong>Test mode is on.</strong> Card and crypto orders complete instantly without any real payment. Before you open the store, switch to <strong>Manual</strong> in <a class="link" href="/admin?tab=settings">Settings</a> so every order waits until you confirm the payment.</span></div>` : ""}
        ${!ov.config.discord_url ? `<div class="note"><i class="fa-brands fa-discord"></i> <span>Your Discord invite isn't set, so every "Open a Ticket" button shows a notice. Add it in <a class="link" href="/admin?tab=settings">Settings</a>.</span></div>` : ""}
        ${ov.waiting_keys ? `<div class="note"><i class="fa-solid fa-key"></i> <span><strong>${ov.waiting_keys}</strong> paid item(s) have no key yet. Add keys under <a class="link" href="/admin?tab=stock">Key stock</a> — they're delivered automatically.</span></div>` : ""}
        <div class="panel table-panel">
          <h3 class="panel-title">Products at a glance</h3>
          <table class="table">
            <thead><tr><th>Product</th><th>Status</th><th>Plans · keys in stock</th><th>Download</th></tr></thead>
            <tbody>${ov.products.map((p) => `<tr>
              <td><strong>${esc(p.title)}</strong></td>
              <td>${statusPill(p.status)}</td>
              <td class="muted">${p.plans.map((pl) => `${esc(pl.label)} ${usd(pl.price)} · <b>${stockMap[p.id + "|" + pl.label] || 0}</b>`).join("<br>")}</td>
              <td>${p.download ? `<i class="fa-solid fa-check ok-text"></i>` : `<span class="muted">not set</span>`}</td>
            </tr>`).join("")}</tbody>
          </table>
        </div>`;
    },

    async orders(body) {
      const { orders } = await api("admin/orders");
      const filter = store.get("adminOrderFilter", "all");
      body.innerHTML = `
        <div class="toolbar">
          <div class="chips-row" id="ofChips">${["all", "pending", "completed", "cancelled"].map((s) => `<button class="filter-chip ${s === filter ? "active" : ""}" data-f="${s}">${s[0].toUpperCase() + s.slice(1)} <span class="muted">${s === "all" ? orders.length : orders.filter((o) => o.status === s).length}</span></button>`).join("")}</div>
          <div class="field-inline"><i class="fa-solid fa-magnifying-glass"></i><input id="oSearch" placeholder="Order #, username or email"></div>
        </div>
        <div id="orderList"></div>`;
      let q = "";
      const draw = () => {
        const f = store.get("adminOrderFilter", "all");
        const list = orders.filter((o) => (f === "all" || o.status === f) &&
          (!q || ("#" + o.id + " " + o.username + " " + o.email).toLowerCase().includes(q)));
        $("#orderList", body).innerHTML = !list.length ? `<div class="panel center muted">No orders.</div>` : list.map((o) => {
          const missing = o.status === "completed" && o.items.some((it) => !it.license_key);
          return `<div class="panel order">
            <div class="order-head">
              <div><strong>Order #${o.id}</strong><span class="muted"> · ${esc(o.username)} &lt;${esc(o.email)}&gt; · ${adminDate(o.created)} · ${esc(o.method)}</span></div>
              <div class="order-right">${statusPill(o.status)}<strong>${usd(o.total_usd)}</strong></div>
            </div>
            <div class="order-items">${o.items.map((it) => `<div class="order-item">
              <div><strong>${esc(it.product_title)}</strong><span class="muted"> · ${esc(it.plan)} · ${usd(it.price_usd)}</span></div>
              ${it.license_key ? `<code class="key-code">${esc(it.license_key)}</code>` : `<span class="muted">${o.status === "completed" ? "waiting for stock" : "no key yet"}</span>`}
            </div>`).join("")}</div>
            ${o.status === "pending" || missing ? `<div class="admin-actions">
              ${o.status === "pending" ? `<button class="btn btn-primary small" data-order="${o.id}" data-act="paid"><i class="fa-solid fa-check"></i> Mark paid &amp; deliver keys</button>
                <button class="btn btn-ghost small danger" data-order="${o.id}" data-act="cancel"><i class="fa-solid fa-xmark"></i> Cancel order</button>` : ""}
              ${missing ? `<button class="btn btn-outline small" data-order="${o.id}" data-act="fulfill"><i class="fa-solid fa-rotate"></i> Retry key delivery</button>` : ""}
            </div>` : ""}
          </div>`;
        }).join("");
      };
      $("#ofChips", body).addEventListener("click", (e) => {
        const b = e.target.closest("[data-f]"); if (!b) return;
        store.set("adminOrderFilter", b.dataset.f);
        $$(".filter-chip", body).forEach((x) => x.classList.toggle("active", x === b)); draw();
      });
      $("#oSearch", body).addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); draw(); });
      body.addEventListener("click", (e) => {
        const b = e.target.closest("[data-act]"); if (!b) return;
        const id = +b.dataset.order, act = b.dataset.act;
        if (act === "paid" && !confirm(`Confirm you've received payment for order #${id}? Keys will be delivered to the customer.`)) return;
        if (act === "cancel" && !confirm(`Cancel order #${id}? The customer will see it as cancelled.`)) return;
        b.disabled = true;
        adminAct(() => api("admin/order", { id, action: act }),
          { paid: `Order #${id} marked paid`, cancel: `Order #${id} cancelled`, fulfill: "Key delivery retried" }[act]);
      });
      draw();
    },

    products(body, ov) {
      body.innerHTML = `<p class="muted admin-help">Changing a status here updates the Status page and product cards instantly and stamps today's date. Renaming a plan doesn't move keys already in stock for the old name.</p>
        <div class="admin-products">${ov.products.map((p) => `
        <form class="panel admin-product" data-pid="${esc(p.id)}">
          <div class="ap-head"><img src="${esc(p.image)}" alt="" onerror="this.style.visibility='hidden'"><div><strong>${esc(p.title)}</strong><span class="muted">${esc(p.category)} · id: ${esc(p.id)}</span></div></div>
          <div class="ap-row">
            <label class="field">Status<select class="select" name="status">${STATUS_LIST.map((s) => `<option value="${s}" ${s === p.status ? "selected" : ""}>${s}</option>`).join("")}</select></label>
            <label class="check"><input type="checkbox" name="trending" ${p.trending ? "checked" : ""}> Show on home page</label>
          </div>
          <label class="field">Download link <span class="muted">(shown to buyers next to their key)</span><input name="download" value="${esc(p.download || "")}" placeholder="https://..."></label>
          <div class="field">Plans (USD)
            <div class="plan-rows">${p.plans.map((pl) => planRow(pl.label, pl.price)).join("")}</div>
            <button type="button" class="btn btn-ghost small" data-addplan><i class="fa-solid fa-plus"></i> Add plan</button>
          </div>
          <p class="form-error"></p>
          <button class="btn btn-primary small" type="submit"><i class="fa-solid fa-floppy-disk"></i> Save ${esc(p.title)}</button>
        </form>`).join("")}</div>`;
      body.addEventListener("click", (e) => {
        if (e.target.closest("[data-addplan]")) e.target.closest("form").querySelector(".plan-rows").insertAdjacentHTML("beforeend", planRow("", ""));
        const rm = e.target.closest("[data-rmplan]");
        if (rm) { const rows = rm.closest(".plan-rows"); if (rows.children.length > 1) rm.closest(".plan-row").remove(); else toast("A product needs at least one plan."); }
      });
      body.addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target, err = $(".form-error", f);
        err.textContent = "";
        const plans = $$(".plan-row", f).map((r) => ({ label: $("[name=plabel]", r).value.trim(), price: parseFloat($("[name=pprice]", r).value) }));
        try {
          await api("admin/product", { id: f.dataset.pid, status: f.status.value, trending: f.trending.checked, download: f.download.value.trim(), plans });
          await refreshProducts();
          toast("Saved");
          reload();
        } catch (ex) { err.textContent = ex.message; }
      });
    },

    stock(body, ov) {
      const avail = Object.fromEntries(ov.stock.map((s) => [s.product_id + "|" + s.plan, s.available]));
      const options = ov.products.flatMap((p) => p.plans.map((pl) => `<option value="${esc(p.id)}|${esc(pl.label)}">${esc(p.title)} — ${esc(pl.label)} (${avail[p.id + "|" + pl.label] || 0} in stock)</option>`)).join("");
      body.innerHTML = `
        <div class="admin-two">
          <form class="panel" id="stockForm">
            <h3 class="panel-title">Add license keys</h3>
            <p class="muted small-print">Paste your real keys, one per line. Each sale takes the oldest unused key for that product and plan. ${ov.config.auto_generate_keys
              ? "When stock runs out, a placeholder HANZO-XXXX key is generated instead (turn this off in Settings once you have real keys)."
              : "When stock runs out, paid orders wait here and are filled as soon as you add keys."}</p>
            <label class="field">Product and plan<select class="select" name="target">${options}</select></label>
            <label class="field">Keys<textarea name="keys" rows="8" placeholder="KEY-1111-AAAA&#10;KEY-2222-BBBB"></textarea></label>
            <p class="form-error"></p>
            <button class="btn btn-primary" type="submit"><i class="fa-solid fa-plus"></i> Add keys</button>
          </form>
          <div class="panel table-panel">
            <h3 class="panel-title">Unused keys in stock</h3>
            <table class="table"><thead><tr><th>Product</th><th>Plan</th><th class="right">Available</th></tr></thead>
            <tbody>${ov.products.flatMap((p) => p.plans.map((pl) => { const n = avail[p.id + "|" + pl.label] || 0; return `<tr><td>${esc(p.title)}</td><td>${esc(pl.label)}</td><td class="right ${n ? "" : "warn-text"}">${n}</td></tr>`; })).join("")}</tbody></table>
          </div>
        </div>`;
      $("#stockForm", body).addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target, err = $(".form-error", f);
        const [product_id, ...rest] = f.target.value.split("|");
        const keys = f.keys.value.split(/\r?\n/).map((k) => k.trim()).filter(Boolean);
        if (!keys.length) { err.textContent = "Paste at least one key."; return; }
        err.textContent = "";
        await adminAct(() => api("admin/stock", { product_id, plan: rest.join("|"), keys }),
          (r) => `Added ${r.added} key(s)${r.duplicates ? `, skipped ${r.duplicates} duplicate(s)` : ""}${r.delivered ? `, delivered ${r.delivered} to waiting orders` : ""}`);
      });
    },

    async users(body) {
      const { users } = await api("admin/users");
      body.innerHTML = `<div class="panel table-panel">
        <p class="muted small-print">To make someone an admin, open a terminal in the site folder and run <code>python server.py make-admin USERNAME</code>. To reset a forgotten password: <code>python server.py reset-password USERNAME</code>. Use <b>Delete</b> when a customer asks for their data to be erased.</p>
        <table class="table"><thead><tr><th>#</th><th>Username</th><th>Email</th><th>Joined</th><th class="right">Orders</th><th class="right">Spent</th><th></th></tr></thead>
        <tbody>${users.length ? users.map((u) => `<tr class="${u.deleted ? "is-deleted" : ""}"><td class="muted">${u.id}</td>
          <td><strong>${esc(u.username)}</strong>${u.is_admin ? ` <span class="status status-completed">admin</span>` : ""}${u.deleted ? ` <span class="status status-cancelled">deleted</span>` : ""}</td>
          <td class="muted">${u.deleted ? "—" : esc(u.email)}</td><td class="muted">${adminDate(u.created)}</td><td class="right">${u.orders}</td><td class="right">${usd(u.spent)}</td>
          <td class="right">${u.deleted || u.is_admin ? "" : `<button class="btn btn-ghost small danger" data-deluser="${u.id}" data-name="${esc(u.username)}"><i class="fa-solid fa-user-xmark"></i> Delete</button>`}</td></tr>`).join("")
          : `<tr><td colspan="7" class="center muted">No users yet.</td></tr>`}</tbody></table></div>`;
      body.addEventListener("click", (e) => {
        const b = e.target.closest("[data-deluser]"); if (!b) return;
        if (!confirm(`Delete ${b.dataset.name}'s account?

This can't be undone. Their username, email, password and reviews are removed and they're logged out everywhere. Unpaid orders are cancelled. Paid order records stay (without their name or email) for your bookkeeping.`)) return;
        b.disabled = true;
        adminAct(() => api("admin/user-delete", { id: +b.dataset.deluser }), "Account deleted").then(renderHomeReviews);
      });
    },

    async reviews(body) {
      const { reviews } = await api("reviews");
      body.innerHTML = !reviews.length ? `<div class="panel center muted">No reviews yet.</div>` : `<div class="admin-reviews">${reviews.map((r) => `
        <div class="panel admin-review">
          <div><span class="stars">${stars(r.stars)}</span> <strong>${esc(r.username)}</strong> <span class="muted">· ${r.product_id ? esc((productById(r.product_id) || {}).title || r.product_id) : "General"} · ${adminDate(r.created)}</span></div>
          <p>${esc(r.text)}</p>
          <button class="btn btn-ghost small danger" data-delrev="${r.id}"><i class="fa-solid fa-trash"></i> Delete</button>
        </div>`).join("")}</div>`;
      body.addEventListener("click", (e) => {
        const b = e.target.closest("[data-delrev]"); if (!b) return;
        if (!confirm("Delete this review permanently? This can't be undone.")) return;
        adminAct(() => api("admin/review-delete", { id: +b.dataset.delrev }), "Review deleted").then(renderHomeReviews);
      });
    },

    settings(body, ov) {
      const c = ov.config;
      body.innerHTML = `<form class="panel admin-settings" id="setForm">
        <h3 class="panel-title">Store settings</h3>
        <label class="field">Discord invite link<input name="discord_url" value="${esc(c.discord_url)}" placeholder="https://discord.gg/..."></label>
        <label class="field">YouTube channel link<input name="youtube_url" value="${esc(c.youtube_url)}" placeholder="https://youtube.com/@..."></label>
        <div class="field">Payment mode
          <label class="radio"><input type="radio" name="payment_mode" value="manual" ${c.payment_mode === "manual" ? "checked" : ""}> <span><strong>Manual</strong> — every order waits as “awaiting payment”. The customer opens a Discord ticket, you take the payment, then press “Mark paid” under Orders and their keys are delivered.</span></label>
          <label class="radio"><input type="radio" name="payment_mode" value="test" ${c.payment_mode === "test" ? "checked" : ""}> <span><strong>Test</strong> — card and crypto orders complete instantly with no payment. Only for trying the site.</span></label>
        </div>
        <label class="check"><input type="checkbox" name="auto_generate_keys" ${c.auto_generate_keys ? "checked" : ""}> When a product has no keys in stock, generate a placeholder HANZO-XXXX key</label>
        <p class="form-error"></p>
        <button class="btn btn-primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> Save settings</button>
      </form>`;
      $("#setForm", body).addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target, err = $(".form-error", f);
        err.textContent = "";
        try {
          const r = await api("admin/settings", {
            discord_url: f.discord_url.value.trim(), youtube_url: f.youtube_url.value.trim(),
            payment_mode: f.payment_mode.value, auto_generate_keys: f.auto_generate_keys.checked,
          });
          CONFIG = { discord_url: r.config.discord_url, youtube_url: r.config.youtube_url, payment_mode: r.config.payment_mode };
          wireExternal(); toast("Settings saved"); reload();
        } catch (ex) { err.textContent = ex.message; }
      });
    },
  };
  const planRow = (label, price) => `<div class="plan-row">
    <input name="plabel" value="${esc(label)}" placeholder="Plan name (e.g. 1 Week)" required>
    <input name="pprice" type="number" step="0.01" min="0.01" value="${esc(price)}" placeholder="Price" required>
    <button type="button" class="icon-btn" data-rmplan aria-label="Remove plan"><i class="fa-solid fa-xmark"></i></button>
  </div>`;

  /* =====================================================================
     ROUTER
     ===================================================================== */
  const ROUTES = {
    products: pageProducts, status: pageStatus, purchases: pagePurchases, reviews: pageReviews,
    login: (v, p) => pageAuth(v, p, "login"), register: (v, p) => pageAuth(v, p, "register"),
    checkout: pageCheckout, account: pageAccount, admin: pageAdmin,
    terms: (v, p) => pageLegal(v, p, "terms"), privacy: (v, p) => pageLegal(v, p, "privacy"), refund: (v, p) => pageLegal(v, p, "refund"),
  };
  const TITLES = {
    products: "nav.products", status: "nav.status", purchases: "nav.purchases", reviews: "nav.reviews",
    login: "btn.login", register: "btn.create", checkout: "cart.checkout", account: "acct.settings", admin: "acct.admin",
    terms: "link.terms", privacy: "link.privacy", refund: "link.refund",
  };
  const sentence = (s) => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1).toLocaleLowerCase(lang);
  function parseHash() {
    let name = location.pathname.replace(/^\/+|\/+$/g, "").replace(/\.html$/, "");
    if (name === "index") name = "";
    return { name, params: new URLSearchParams(location.search) };
  }
  function go(url) { history.pushState(null, "", url); router(); }
  /* links to this site change the page without reloading it */
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest("a[href]"); if (!a || a.target || a.hasAttribute("data-discord") || a.hasAttribute("download")) return;
    const href = a.getAttribute("href"); if (!href.startsWith("/") || href.startsWith("//")) return;
    e.preventDefault(); go(href);
  });
  /* old //page links keep working */
  if (location.hash.startsWith("/")) history.replaceState(null, "", location.hash.slice(1));
  let routeSeq = 0;
  async function router(opts = {}) {
    if (!PRODUCTS.length) return;
    const { name, params } = parseHash();
    const seq = ++routeSeq;
    $$(".nav-links a[data-route]").forEach((a) => a.classList.toggle("active", a.dataset.route === (ROUTES[name] ? name : "")));
    $(".nav-links").classList.remove("open");
    if (!opts.keepModals) { closeCart(); closeModals(); }
    const home = $("#page-home"), view = $("#page-view");
    if (!ROUTES[name]) {
      home.hidden = false; view.hidden = true; view.innerHTML = "";
      document.title = "HANZO — " + sentence(t("hero.badge"));
      if (pendingOpen) { openProduct(pendingOpen); pendingOpen = null; }
      return;
    }
    home.hidden = true; view.hidden = false;
    const y = window.scrollY;
    if (!opts.keepScroll && !opts.keepModals) window.scrollTo(0, 0);
    document.title = `${sentence(t(TITLES[name]))} — HANZO`;
    if (!view.children.length || !(opts.keepScroll || opts.keepModals)) {
      view.innerHTML = `<div class="page container"><div class="loading"><i class="fa-solid fa-spinner fa-spin"></i></div></div>`;
    }
    try {
      // render into a detached box first so a slow page can't overwrite a newer one
      const fresh = document.createElement("div");
      await ROUTES[name](fresh, params);
      if (seq !== routeSeq) return;
      // keep the page's own container in the document: page code holds on to it for later redraws (filters, sort, checkout)
      if (fresh.childNodes.length) view.replaceChildren(fresh);
      wireExternal();
      if (opts.keepScroll || opts.keepModals) window.scrollTo(0, y);
    } catch (err) {
      if (seq === routeSeq) view.innerHTML = `<div class="page container narrow-wide"><div class="panel center auth-prompt"><i class="fa-solid fa-triangle-exclamation"></i><h3>${esc(t("err.load"))}</h3><p>${esc(err.message)}</p></div></div>`;
    }
  }
  window.addEventListener("popstate", () => router());

  /* ---------- PayPal popup ---------- */
  if (store.get("paypalClosed", false)) $("#paypalPop").classList.add("hidden");
  $("#popClose").addEventListener("click", () => { $("#paypalPop").classList.add("hidden"); store.set("paypalClosed", true); });

  /* ---------- particles / count-up ---------- */
  function particles() {
    const box = $("#particles");
    for (let i = 0; i < 28; i++) {
      const s = document.createElement("i");
      s.style.left = Math.random() * 100 + "%";
      s.style.top = Math.random() * 100 + "%";
      s.style.animationDelay = (Math.random() * 6).toFixed(2) + "s";
      s.style.animationDuration = (4 + Math.random() * 6).toFixed(2) + "s";
      box.appendChild(s);
    }
  }
  function countUp() {
    $$("[data-count]").forEach((el) => {
      const end = +el.dataset.count, suf = el.dataset.suffix || "";
      const t0 = performance.now(), dur = 1400;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur), v = Math.floor(end * (1 - Math.pow(1 - k, 3)));
        el.textContent = v.toLocaleString(lang) + suf;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------- mobile nav, keys, reveal ---------- */
  $("#burger").addEventListener("click", () => $(".nav-links").classList.toggle("open"));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeModals(); closeCart(); } });
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: 0.12 });

  /* ---------- init ---------- */
  async function init() {
    applyI18n();
    $("#year").textContent = new Date().getFullYear();
    buildPickers();
    renderAccount();
    renderGames();
    renderFaq();
    particles();
    countUp();
    $$("#page-home section:not(.hero) > .container, #page-home .games").forEach((el) => { el.classList.add("reveal"); io.observe(el); });
    try {
      const [{ products }, { user }, config] = await Promise.all([api("products"), api("me"), api("config")]);
      PRODUCTS = products; USER = user; CONFIG = config;
    } catch (err) {
      toast(err.message);
      return;
    }
    wireExternal();
    cleanCart();
    renderAccount();
    renderCart();
    renderTrending();
    renderHomeReviews();
    router();
  }
  init();
})();
