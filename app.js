/* AppVerse — App Store iOS (Liquid Glass). Vanilla JS, tanpa build step. */

(function () {
  var saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  if (!saved) saved = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", saved);
})();

(function () {
  "use strict";

  /* ------------------------------------------------------------------ *
   * State
   * ------------------------------------------------------------------ */
  const TABS = ["discover", "categories", "search", "saved"];
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let data = null;
  let currentView = "discover";
  let currentApp = null;
  let searchQuery = "";
  let renderedHash = "#/";
  let navDepth = 0;
  let selfPop = false;
  let carouselTimer = null;
  let focusSearchNext = false;
  let modalTimer = null;
  let toastTimer = null;
  let profileDirty = false;
  let lastScrollY = 0;
  let scrollRaf = 0;
  const scrollMemo = {};

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  function readJSON(k, fallback) {
    try { const raw = store.get(k); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }

  const savedApps = new Set(readJSON("savedApps", []));
  const profile = Object.assign({ name: "Guest User", handle: "@guest" }, readJSON("appProfile", {}));

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  /* ------------------------------------------------------------------ *
   * Helpers
   * ------------------------------------------------------------------ */
  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function safeText(value, fallback = "—") { return value == null || value === "" ? fallback : String(value); }
  function formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return String(n);
  }
  function findApp(id) { return (data.apps || []).find((a) => a.id === id); }
  function catName(id) { const c = (data.categories || []).find((x) => x.id === id); return c ? c.name : id; }
  function primaryCat(app) { const id = (app.category || [])[0]; return id ? catName(id) : ""; }
  function ratingNum(app) { const r = parseFloat(app.rating); return isNaN(r) ? null : r; }
  function fmtRating(r) { return r.toFixed(1); }

  /* SVG icon set (stroke) */
  const PATHS = {
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
    bookmark: '<path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8V21l-6-3.8L6 21V4.8z"/>',
    share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 8v.01M12 11.5v5"/>',
    video: '<rect x="2.5" y="5.5" width="14" height="13" rx="3.5"/><path d="M16.5 10.5l5-3v9l-5-3z"/>',
    photo: '<rect x="3" y="3.5" width="18" height="17" rx="4"/><circle cx="9" cy="9.5" r="1.7"/><path d="M21 16l-5-5L6 20.5"/>',
    chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.2 7.6L3.5 20.5l1.4-4.9A8.5 8.5 0 1 1 21 11.5z"/>',
    game: '<rect x="2" y="6.5" width="20" height="11" rx="5"/><path d="M7 10v4M5 12h4"/><circle cx="15.5" cy="11" r=".9"/><circle cx="18" cy="13.2" r=".9"/>',
    tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    warn: '<path d="M12 3.5l9.5 16.5h-19L12 3.5z"/><path d="M12 10v4.5M12 17.4v.01"/>',
  };
  function ic(name, extraClass) {
    return `<svg class="ico${extraClass ? " " + extraClass : ""}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name] || ""}</svg>`;
  }

  const CAT_META = {
    video: { ico: "video", tint: "#ff3b5c" },
    foto: { ico: "photo", tint: "#ff9f0a" },
    sosmed: { ico: "chat", tint: "#30b0ff" },
    game: { ico: "game", tint: "#34c759" },
    tools: { ico: "tools", tint: "#8e6bff" },
  };
  const EXTRA_TINTS = ["#5e5ce6", "#ff6482", "#64d2ff", "#ffd60a"];
  function catMeta(id, i) { return CAT_META[id] || { ico: "grid", tint: EXTRA_TINTS[(i || 0) % EXTRA_TINTS.length] }; }

  const HERO_PALETTES = [
    ["#5b8cff", "#1b1f5e", "#c04bff"],
    ["#ff8a3d", "#521a45", "#ff3b6b"],
    ["#2ad1b6", "#0b3b4a", "#5b8cff"],
    ["#ffd166", "#6e2a1d", "#ff5d73"],
  ];

  /* ------------------------------------------------------------------ *
   * Icon rendering (iconStyle / iconContainerStyle / renderIcon dipertahankan)
   * ------------------------------------------------------------------ */
  function iconStyle(app) {
    const s = app.iconStyle || {};
    const parts = [];
    if (s.scale) parts.push(`transform:scale(${esc(s.scale)})`);
    if (s.objectFit) parts.push(`object-fit:${esc(s.objectFit)}`);
    if (s.padding) parts.push(`padding:${esc(s.padding)}`);
    return parts.join(";");
  }

  function iconContainerStyle(app) {
    const s = app.iconStyle || {};
    const parts = [];
    if (s.bgColor) parts.push(`background:${esc(s.bgColor)}`);
    if (s.borderRadius) parts.push(`border-radius:${esc(s.borderRadius)}`);
    return parts.length ? ` style="${parts.join(";")}"` : "";
  }

  function hueOf(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h % 360;
  }

  // Fallback ikon: emoji dari apps.json bila ada, jika tidak huruf awal di atas gradasi.
  function glyphHtml(app) {
    const emoji = String(app.iconEmoji || "").replace(/['"<>&]/g, "");
    if (emoji) return `<span class="icon-glyph">${emoji}</span>`;
    const h = hueOf(app.id || app.name || "app");
    const letter = esc((app.name || "?").trim().charAt(0).toUpperCase());
    return `<span class="icon-glyph letter" style="background:linear-gradient(150deg,hsl(${h} 78% 60%),hsl(${(h + 40) % 360} 78% 42%))">${letter}</span>`;
  }

  function renderIcon(app) {
    if (!app.icon) return glyphHtml(app);
    const imgSt = iconStyle(app);
    const st = imgSt ? ` style="${imgSt}"` : "";
    return `<img class="app-img" src="${esc(app.icon)}" data-id="${esc(app.id)}" alt=""${st} loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
  }

  // Penanganan gagal-muat gambar tanpa onerror inline (aman dari WebView).
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.classList.contains("app-img")) {
      const app = data && findApp(img.dataset.id);
      if (app) img.insertAdjacentHTML("afterend", glyphHtml(app));
      img.remove();
    } else if (img.classList.contains("hero-img")) {
      const hero = img.closest(".hero");
      img.remove();
      if (hero) hero.classList.remove("has-img");
    } else if (img.classList.contains("screenshot-img")) {
      const wrap = img.closest(".detail-section");
      img.remove();
      if (wrap && !$(".screenshot-img", wrap)) wrap.remove();
    }
  }, true);

  document.addEventListener("load", (e) => {
    const img = e.target;
    if (img instanceof HTMLImageElement && (img.classList.contains("hero-img") || img.classList.contains("screenshot-img"))) {
      img.classList.add("loaded");
    }
  }, true);

  function markLoadedImages() {
    $$(".hero-img, .screenshot-img").forEach((img) => {
      if (img.complete && img.naturalWidth > 0) img.classList.add("loaded");
    });
  }

  /* ------------------------------------------------------------------ *
   * Saved & profile
   * ------------------------------------------------------------------ */
  function isSaved(appId) { return savedApps.has(appId); }

  function toggleSaved(appId) {
    if (savedApps.has(appId)) savedApps.delete(appId); else savedApps.add(appId);
    store.set("savedApps", JSON.stringify([...savedApps]));
    const on = savedApps.has(appId);
    showToast(on ? "Added to Saved" : "Removed from Saved");
    // Update di tempat agar tidak memutar ulang animasi halaman.
    $$(`[data-action="save"][data-app="${CSS.escape(appId)}"]`).forEach(updateSaveButton);
    if (currentView === "saved" && !currentApp) render("none", $("#contentScroll").scrollTop);
  }

  function updateSaveButton(btn) {
    const on = isSaved(btn.dataset.app);
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Remove from Saved" : "Save");
  }

  function profileInitialOf(name) { return (String(name || "G").trim().charAt(0) || "G").toUpperCase(); }
  function updateProfileAvatar() {
    const el = $("#profileInitial");
    if (el) el.textContent = profileInitialOf(profile.name);
  }
  function normalizeHandle(h) {
    h = String(h || "").replace(/\s+/g, "");
    if (!h) return "@guest";
    return h.charAt(0) === "@" ? h : "@" + h;
  }

  /* ------------------------------------------------------------------ *
   * Data helpers (dipertahankan dari versi sebelumnya)
   * ------------------------------------------------------------------ */
  function starBadge(stars) {
    return `<span class="star-count">${ic("star")}${formatNumber(stars)}</span>`;
  }
  function isPaidApp(app) { return app.price && app.price !== "Free" && app.price !== "free"; }
  function getBuyUrl(app) { return app.buyUrl || app.homepage || app.github || app.downloadUrl; }
  function getButtonLabel(app) {
    if (isPaidApp(app)) return app.price;
    if (app.brew || app.downloadUrl || app.installCommand) return "GET";
    if (app.homepage) return "OPEN";
    return "VIEW";
  }

  function starsHtml(r) {
    return `<span class="stars" style="--p:${Math.max(0, Math.min(100, (r / 5) * 100)).toFixed(0)}%" aria-hidden="true">★★★★★</span>`;
  }

  /* ------------------------------------------------------------------ *
   * Components
   * ------------------------------------------------------------------ */
  function largeTitle(title, eyebrow, sub) {
    return `<div class="large-title" id="largeTitle">
      ${eyebrow ? `<div class="lt-eyebrow">${esc(eyebrow)}</div>` : ""}
      <h1 class="lt-title">${esc(title)}</h1>
      ${sub ? `<p class="lt-sub">${esc(sub)}</p>` : ""}
    </div>`;
  }

  function appRow(app) {
    const r = ratingNum(app);
    const cat = primaryCat(app);
    const meta = [
      r != null ? `<span class="rating-mini">${ic("star")}${fmtRating(r)}</span>` : (app.stars ? starBadge(app.stars) : ""),
      cat ? `<span class="app-meta-tag">${esc(cat)}</span>` : "",
      app.size && app.size !== "Varies" ? `<span class="app-meta-tag">${esc(app.size)}</span>` : "",
    ].filter(Boolean).join('<span class="meta-dot"></span>');
    return `
      <div class="app-row" data-app="${esc(app.id)}" role="button" tabindex="0">
        <div class="app-icon"${iconContainerStyle(app)}>${renderIcon(app)}</div>
        <div class="app-info">
          <div class="app-name">${esc(app.name)}</div>
          <div class="app-subtitle">${esc(app.subtitle)}</div>
          <div class="app-meta">${meta}</div>
        </div>
        <button class="get-btn${isPaidApp(app) ? " buy-btn" : ""}" data-action="get" data-app="${esc(app.id)}" aria-label="${esc(getButtonLabel(app))} ${esc(app.name)}">${esc(getButtonLabel(app))}</button>
      </div>`;
  }

  // Pola App Store: kolom berisi 3 baris, digeser horizontal dengan snap.
  function pagedRows(list, per) {
    per = per || 3;
    if (list.length <= per) return `<div class="rows-pager single"><div class="rows-col">${list.map(appRow).join("")}</div></div>`;
    const cols = [];
    for (let i = 0; i < list.length; i += per) cols.push(list.slice(i, i + per));
    return `<div class="rows-pager">${cols.map((c) => `<div class="rows-col">${c.map(appRow).join("")}</div>`).join("")}</div>`;
  }

  function emptyState(iconName, title, text) {
    return `<div class="empty-state"><div class="empty-ico">${ic(iconName)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
  }

  function renderFeaturedBanner(f, i) {
    const app = findApp(f.id);
    const pal = Array.isArray(f.gradient) && f.gradient.length >= 2 ? f.gradient : HERO_PALETTES[i % HERO_PALETTES.length];
    const vars = `--g1:${esc(pal[0])};--g2:${esc(pal[1])};--g3:${esc(pal[2] || pal[0])}`;
    const hasImg = !!f.image;
    return `
      <article class="hero${hasImg ? " has-img" : ""}" data-app="${esc(f.id)}" style="${vars}" tabindex="0">
        <div class="hero-bg"></div>
        ${hasImg ? `<img class="hero-img" src="${esc(f.image)}" alt="" loading="${i === 0 ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer">` : ""}
        ${app ? `<div class="hero-art"><div class="app-icon xl"${iconContainerStyle(app)}>${renderIcon(app)}</div></div>` : ""}
        <div class="hero-scrim"></div>
        <div class="hero-text">
          <div class="hero-eyebrow">${esc(f.headline || "")}</div>
          <h3 class="hero-title">${esc(f.title || "")}</h3>
          <p class="hero-sub">${esc(f.subtitle || "")}</p>
        </div>
        ${app ? `
        <div class="hero-bar">
          <div class="app-icon sm"${iconContainerStyle(app)}>${renderIcon(app)}</div>
          <div class="hero-bar-info">
            <div class="hero-bar-name">${esc(app.name)}</div>
            <div class="hero-bar-sub">${esc(app.subtitle)}</div>
          </div>
          <button class="get-btn${isPaidApp(app) ? " buy-btn" : ""}" data-action="get" data-app="${esc(app.id)}">${esc(getButtonLabel(app))}</button>
        </div>` : ""}
      </article>`;
  }

  /* ------------------------------------------------------------------ *
   * Pages
   * ------------------------------------------------------------------ */
  function renderDiscover() {
    const apps = data.apps || [];
    const featured = (Array.isArray(data.featured) ? data.featured : [data.featured]).filter((f) => f && f.id);
    const dots = featured.length > 1
      ? `<div class="carousel-dots">${featured.map((_, i) => `<button class="carousel-dot${i === 0 ? " active" : ""}" data-slide="${i}" aria-label="Slide ${i + 1}"></button>`).join("")}</div>`
      : "";
    const dateLabel = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });

    const catSections = (data.categories || []).filter((c) => c.id !== "all").map((cat) => {
      const list = apps.filter((a) => (a.category || []).includes(cat.id));
      if (!list.length) return "";
      return `<section class="section">
        <div class="section-header"><h2>${esc(cat.name)}</h2><button class="see-all" data-view="${esc(cat.id)}">See All</button></div>
        ${pagedRows(list.slice(0, 9))}
      </section>`;
    }).join("");

    return `
      ${largeTitle("Discover", dateLabel)}
      ${featured.length ? `<div class="carousel"><div class="carousel-track">${featured.map(renderFeaturedBanner).join("")}</div>${dots}</div>` : ""}
      <section class="section">
        <div class="section-header"><h2>Popular right now</h2></div>
        ${pagedRows(apps.slice(0, 9))}
      </section>
      ${catSections}`;
  }

  function renderCategories() {
    const cats = (data.categories || []).filter((c) => c.id !== "all");
    return `
      ${largeTitle("Categories", null, "Jelajahi aplikasi berdasarkan kebutuhan.")}
      <div class="category-grid">${cats.map((c, i) => {
        const count = data.apps.filter((a) => (a.category || []).includes(c.id)).length;
        const m = catMeta(c.id, i);
        return `<button class="category-tile" data-view="${esc(c.id)}" style="--tint:${m.tint};--tint-soft:${m.tint}40">
          <span class="tile-ico">${ic(m.ico)}</span>
          <span class="tile-name">${esc(c.name)}</span>
          <span class="tile-count">${count} apps</span>
        </button>`;
      }).join("")}</div>`;
  }

  function renderCategory(categoryId) {
    const cat = (data.categories || []).find((c) => c.id === categoryId);
    const apps = data.apps.filter((a) => (a.category || []).includes(categoryId));
    return `
      ${largeTitle(cat ? cat.name : "Category", null, `${apps.length} aplikasi tersedia`)}
      ${apps.length
        ? `<div class="app-list">${apps.map(appRow).join("")}</div>`
        : emptyState("grid", "Belum ada aplikasi", "Koleksi kategori ini akan segera diperbarui.")}`;
  }

  function renderSaved() {
    const apps = data.apps.filter((a) => savedApps.has(a.id));
    return `
      ${largeTitle("Saved", null, "Aplikasi yang kamu simpan.")}
      ${apps.length
        ? `<div class="app-list">${apps.map(appRow).join("")}</div>`
        : emptyState("bookmark", "Belum ada yang disimpan", "Ketuk ikon bookmark pada halaman detail aplikasi untuk menyimpannya di sini.")}`;
  }

  function renderSearchPage() {
    return `
      ${largeTitle("Search")}
      <div class="search-field glass">
        ${ic("search")}
        <input id="searchPageInput" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Apps, game, tools" value="${esc(searchQuery)}" aria-label="Search apps">
        <button class="search-clear${searchQuery ? "" : " hidden"}" data-action="clear-search" aria-label="Clear">${ic("close")}</button>
      </div>
      <div id="searchResults">${renderSearch(searchQuery)}</div>`;
  }

  // Hanya bagian hasil (dipakai juga saat mengetik).
  function renderSearch(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) {
      const cats = (data.categories || []).filter((c) => c.id !== "all");
      const top = [...data.apps].sort((a, b) => (ratingNum(b) || 0) - (ratingNum(a) || 0)).slice(0, 6);
      return `
        ${cats.length ? `<div class="chips">${cats.map((c) => `<button class="chip" data-action="suggest" data-q="${esc(c.name)}">${esc(c.name)}</button>`).join("")}</div>` : ""}
        <section class="section">
          <div class="section-header"><h2>Trending</h2></div>
          <div class="app-list">${top.map(appRow).join("")}</div>
        </section>`;
    }
    const results = data.apps.filter((a) =>
      (a.name || "").toLowerCase().includes(q) ||
      (a.subtitle || "").toLowerCase().includes(q) ||
      (a.description || "").toLowerCase().includes(q) ||
      (a.developer || "").toLowerCase().includes(q) ||
      (a.category || []).some((c) => c.toLowerCase().includes(q) || catName(c).toLowerCase().includes(q)) ||
      (a.features && a.features.some((f) => String(f).toLowerCase().includes(q)))
    );
    if (!results.length) return emptyState("search", `No results for “${query.trim()}”`, "Coba kata kunci atau kategori lain.");
    return `<section class="section">
      <div class="section-header"><h2>Results</h2><span class="count">${results.length}</span></div>
      <div class="app-list">${results.map(appRow).join("")}</div>
    </section>`;
  }

  function sizeParts(size) {
    const m = String(size || "").match(/^[~≈\s]*([\d.,]+)\s*([A-Za-z]+)/);
    return m ? { v: m[1], u: m[2].toUpperCase() } : { v: safeText(size, "Varies"), u: "Download" };
  }

  function renderAppDetail(appId) {
    const app = findApp(appId);
    if (!app) return emptyState("warn", "App not found", "Aplikasi ini tidak ada di katalog.");
    const r = ratingNum(app);
    const sz = sizeParts(app.size);
    const paid = isPaidApp(app);
    const gallery = (app.screenshots || []).map((s) => `<img class="screenshot-img" src="${esc(s)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`).join("");
    const catsText = (app.category || []).map(catName).join(", ");
    const about = app.longDescription || app.description || app.subtitle || "";

    return `<div class="app-detail">
      <div class="detail-head">
        <div class="app-icon xl app-detail-icon"${iconContainerStyle(app)}>${renderIcon(app)}</div>
        <div class="detail-meta">
          <h1 class="app-detail-title">${esc(app.name)}</h1>
          <div class="app-detail-subtitle">${esc(app.subtitle)}</div>
          <div class="detail-actions">
            <button class="app-detail-get-btn${paid ? " buy-btn" : ""}" data-action="get" data-app="${esc(app.id)}">${esc(getButtonLabel(app))}</button>
            <button class="round-btn${isSaved(app.id) ? " on" : ""}" data-action="save" data-app="${esc(app.id)}" aria-pressed="${isSaved(app.id)}" aria-label="${isSaved(app.id) ? "Remove from Saved" : "Save"}">${ic("bookmark")}</button>
            <button class="round-btn" data-action="share" data-app="${esc(app.id)}" aria-label="Share">${ic("share")}</button>
          </div>
        </div>
      </div>

      <div class="app-detail-stats">
        <div class="stat"><div class="stat-label">Rating</div><div class="stat-value">${r != null ? fmtRating(r) : "—"}</div><div class="stat-sub">${r != null ? starsHtml(r) : "Belum ada"}</div></div>
        <div class="stat"><div class="stat-label">Size</div><div class="stat-value">${esc(sz.v)}</div><div class="stat-sub">${esc(sz.u)}</div></div>
        <div class="stat"><div class="stat-label">Price</div><div class="stat-value">${esc(safeText(app.price, "Free"))}</div><div class="stat-sub">${esc(safeText(app.platform, "Android"))}</div></div>
        <div class="stat"><div class="stat-label">Version</div><div class="stat-value">${esc(safeText(app.version, "Latest"))}</div><div class="stat-sub">${esc(primaryCat(app) || "App")}</div></div>
      </div>

      ${gallery ? `<div class="detail-section"><h3>Preview</h3><div class="screenshots-scroll">${gallery}</div></div>` : ""}

      <div class="detail-section">
        <h3>About this app</h3>
        <p class="about-text clamped">${esc(about)}</p>
        <button class="about-more hidden" data-action="more">more</button>
      </div>

      ${app.features && app.features.length ? `
      <div class="detail-section">
        <h3>Highlights</h3>
        <div class="group"><ul class="features-list">${app.features.map((f) => `<li>${ic("check")}<span>${esc(f)}</span></li>`).join("")}</ul></div>
      </div>` : ""}

      <div class="detail-section">
        <h3>App information</h3>
        <div class="info-grid">
          <div class="info-item"><span class="info-label">Category</span><span class="info-value">${esc(safeText(catsText))}</span></div>
          <div class="info-item"><span class="info-label">Version</span><span class="info-value">${esc(safeText(app.version, "Latest"))}</span></div>
          <div class="info-item"><span class="info-label">Platform</span><span class="info-value">${esc(safeText(app.platform, "Android"))}</span></div>
          <div class="info-item"><span class="info-label">Release</span><span class="info-value">${esc(safeText(app.releaseDate, "Community release"))}</span></div>
          <div class="info-item"><span class="info-label">Developer</span><span class="info-value">${esc(safeText(app.developer, "Community"))}</span></div>
          <div class="info-item"><span class="info-label">Compatibility</span><span class="info-value">${esc(safeText(app.requirements, "Android 8.0+"))}</span></div>
        </div>
        ${app.homepage ? `<div class="group link-group"><a class="link-row" href="${esc(app.homepage)}" target="_blank" rel="noopener noreferrer"><span>Website</span>${ic("external")}</a></div>` : ""}
      </div>

      <p class="safety-note">Unduh hanya dari sumber pengembang yang tercantum. Periksa izin aplikasi dan file sebelum memasang.</p>
    </div>`;
  }

  /* ------------------------------------------------------------------ *
   * Router (hash: #/ , #/<view> , #/<view>/<appId>)
   * ------------------------------------------------------------------ */
  function normHash(h) { return !h || h === "#" || h === "#/" ? "#/" : h; }
  function buildHash(view, appId) {
    if (appId) return `#/${view}/${encodeURIComponent(appId)}`;
    if (view === "discover") return "#/";
    return `#/${view}`;
  }
  function parseHash() {
    const hash = location.hash.replace(/^#\/?/, "");
    if (!hash) return { view: "discover", appId: null };
    const parts = hash.split("/");
    let view = parts[0], appId = parts[1] || null;
    try { view = decodeURIComponent(view); appId = appId ? decodeURIComponent(appId) : null; } catch (e) {}
    return { view, appId };
  }
  function normalizeView(view) {
    if (TABS.includes(view)) return view;
    if ((data.categories || []).some((c) => c.id === view)) return view;
    return "discover";
  }
  function isTabRoot(v) { return TABS.includes(v); }
  function keyOf(view, appId) { return view + "/" + (appId || ""); }

  function navigate(view, appId, fromHash, forcedDir) {
    if (carouselTimer) { clearInterval(carouselTimer); carouselTimer = null; }
    view = normalizeView(view);
    const scroll = $("#contentScroll");
    scrollMemo[keyOf(currentView, currentApp)] = scroll.scrollTop;

    let dir = forcedDir || "fade";
    if (!forcedDir) {
      const prevDetail = !!currentApp, nextDetail = !!appId;
      if (nextDetail) dir = "push";
      else if (prevDetail) dir = "pop";
      else if (view !== currentView) dir = isTabRoot(view) ? (isTabRoot(currentView) ? "fade" : "pop") : "push";
      else dir = "fade";
    }

    const nextApp = appId || null;
    const restore = dir === "push" ? 0 : (scrollMemo[keyOf(view, nextApp)] || 0);
    currentView = view;
    currentApp = nextApp;
    renderedHash = buildHash(currentView, currentApp);

    if (!fromHash && normHash(location.hash) !== renderedHash) {
      navDepth++;
      location.hash = renderedHash;
    }
    render(dir, restore);
  }

  function onHashChange() {
    if (normHash(location.hash) === renderedHash) return;
    if (selfPop) selfPop = false; else navDepth = Math.max(0, navDepth - 1);
    const { view, appId } = parseHash();
    navigate(view || "discover", appId || null, true);
  }

  function goBack() {
    if (navDepth > 0) {
      navDepth--;
      selfPop = true;
      setTimeout(() => { selfPop = false; }, 700);
      history.back();
    } else {
      navigate(currentApp ? currentView : "categories");
    }
  }

  function render(dir, top) {
    const scroll = $("#contentScroll");
    let html;
    if (currentApp) html = renderAppDetail(currentApp);
    else if (currentView === "discover") html = renderDiscover();
    else if (currentView === "categories") html = renderCategories();
    else if (currentView === "saved") html = renderSaved();
    else if (currentView === "search") html = renderSearchPage();
    else html = renderCategory(currentView);

    scroll.innerHTML = `<div class="page enter-${reduceMotion ? "none" : dir || "none"}" data-page="${esc(currentView)}">${html}</div>`;
    scroll.scrollTop = top || 0;
    lastScrollY = scroll.scrollTop;
    $("#bottomToolbar").classList.remove("minimized");

    bindCarousel();
    markLoadedImages();
    checkClamp();
    updateTopbar();
    updateTabs();
    onScroll();

    if (currentView === "search" && !currentApp && focusSearchNext) {
      focusSearchNext = false;
      setTimeout(() => { const i = $("#searchPageInput"); if (i) i.focus(); }, 60);
    }
  }

  /* ------------------------------------------------------------------ *
   * Navbar, tab bar, scroll behaviour
   * ------------------------------------------------------------------ */
  function viewTitle() {
    const app = currentApp && findApp(currentApp);
    if (app) return app.name;
    return ({ discover: "Discover", categories: "Categories", saved: "Saved", search: "Search" })[currentView] || catName(currentView) || "Discover";
  }

  function updateTopbar() {
    const title = $("#topbarTitle"), back = $("#topbarBack"), get = $("#navGet");
    if (title) title.textContent = viewTitle();
    const showBack = !!currentApp || !isTabRoot(currentView);
    if (back) back.classList.toggle("hidden", !showBack);
    const app = currentApp && findApp(currentApp);
    if (get) {
      get.dataset.app = app ? app.id : "";
      get.textContent = app ? getButtonLabel(app) : "GET";
    }
    updateProfileAvatar();
  }

  function updateTabs() {
    const dock = $("#bottomToolbar");
    let want = currentView;
    if (!isTabRoot(want)) want = "categories"; // halaman kategori & detail dari kategori
    const tabs = $$(".tab-item", dock);
    let idx = 0;
    tabs.forEach((t, i) => {
      const on = t.dataset.tab === want;
      t.classList.toggle("active", on);
      if (on) { idx = i; t.setAttribute("aria-current", "page"); } else t.removeAttribute("aria-current");
    });
    dock.style.setProperty("--i", idx);
  }

  function onScroll() {
    const scroll = $("#contentScroll"), nav = $("#navbar"), dock = $("#bottomToolbar");
    if (!scroll || !nav) return;
    const y = scroll.scrollTop;
    nav.classList.toggle("scrolled", y > 2);

    const navBottom = nav.getBoundingClientRect().bottom;
    let showInline = false, showGet = false;
    if (currentApp) {
      const t = $(".app-detail-title");
      const g = $(".app-detail-get-btn");
      if (t) showInline = t.getBoundingClientRect().bottom < navBottom + 2;
      if (g) showGet = g.getBoundingClientRect().bottom < navBottom + 2;
    } else {
      const lt = $("#largeTitle");
      showInline = lt ? lt.getBoundingClientRect().bottom < navBottom + 4 : y > 60;
    }
    nav.classList.toggle("show-title", showInline);
    $("#navGet").classList.toggle("hidden", !showGet);
    $("#profileBtn").classList.toggle("hidden", showGet);

    const dy = y - lastScrollY;
    if (Math.abs(dy) > 6) {
      if (dy > 0 && y > 90) dock.classList.add("minimized");
      else if (dy < 0) dock.classList.remove("minimized");
      lastScrollY = y;
    }
    if (y <= 20) dock.classList.remove("minimized");
  }

  function checkClamp() {
    const t = $(".about-text");
    const more = $(".about-more");
    if (t && more && t.scrollHeight > t.clientHeight + 2) more.classList.remove("hidden");
  }

  /* ------------------------------------------------------------------ *
   * Carousel (scroll-snap native + dots + autoplay)
   * ------------------------------------------------------------------ */
  function bindCarousel() {
    const track = $(".carousel-track");
    if (!track) return;
    const slides = $$(".hero", track);
    const dots = $$(".carousel-dot");
    if (slides.length <= 1) return;

    let idx = 0, raf = 0, paused = false;
    const step = () => slides[0].offsetWidth + 12;
    const setDot = (i) => dots.forEach((d, j) => d.classList.toggle("active", j === i));
    const goTo = (i) => {
      i = ((i % slides.length) + slides.length) % slides.length;
      track.scrollTo({ left: i * step(), behavior: reduceMotion ? "auto" : "smooth" });
    };
    const restart = () => {
      clearInterval(carouselTimer);
      if (reduceMotion) return;
      carouselTimer = setInterval(() => { if (!document.hidden && !paused) goTo(idx + 1); }, 5000);
    };

    track.addEventListener("scroll", () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const i = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / step())));
        if (i !== idx) { idx = i; setDot(idx); }
      });
    }, { passive: true });

    dots.forEach((d) => d.addEventListener("click", (e) => {
      e.stopPropagation();
      goTo(parseInt(d.dataset.slide, 10));
      restart();
    }));
    track.addEventListener("touchstart", () => { paused = true; clearInterval(carouselTimer); }, { passive: true });
    track.addEventListener("touchend", () => { paused = false; restart(); }, { passive: true });
    restart();
  }

  /* ------------------------------------------------------------------ *
   * Actions: GET / share / copy / external
   * ------------------------------------------------------------------ */
  function openExternal(url) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function handleGet(appId) {
    const app = findApp(appId);
    if (!app) return;
    if (isPaidApp(app)) showBuyModal(app);
    else if (app.brew || app.installCommand) showBrewModal(app);
    else if (app.downloadUrl) openExternal(app.downloadUrl);
    else if (app.homepage) openExternal(app.homepage);
    else showToast("Tautan belum tersedia");
  }

  function shareApp(appId) {
    const app = findApp(appId);
    if (!app) return;
    const url = location.href.split("#")[0] + buildHash(currentView, appId);
    if (navigator.share) navigator.share({ title: app.name, text: app.subtitle, url }).catch(() => {});
    else copyToClipboard(url, "Link copied");
  }

  function copyToClipboard(text, message) {
    const done = () => showToast(message || "Copied to clipboard!");
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      ta.remove();
      done();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
  }

  function showToast(message) {
    const toast = $("#brewToast");
    if (message) toast.querySelector("span").textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2000);
  }

  /* ------------------------------------------------------------------ *
   * Sheets
   * ------------------------------------------------------------------ */
  function openSheet(html) {
    const overlay = $("#modalOverlay");
    clearTimeout(modalTimer);
    $("#modal").innerHTML = html;
    $("#modal").scrollTop = 0;
    overlay.style.display = "flex";
    requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("visible")));
  }

  function closeModal() {
    const overlay = $("#modalOverlay");
    if (!overlay.classList.contains("visible") && overlay.style.display !== "flex") return;
    overlay.classList.remove("visible");
    clearTimeout(modalTimer);
    modalTimer = setTimeout(() => { overlay.style.display = "none"; }, 420);
    if (profileDirty) { profileDirty = false; showToast("Profile updated"); }
  }

  const closeBtn = `<button class="glass-btn sheet-close" data-action="close-modal" aria-label="Close">${ic("close")}</button>`;
  const copyIcon = `<span class="copy-icon">${ic("copy")}</span>`;

  function showBrewModal(app) {
    const command = app.brew || app.installCommand;
    const isDmg = app.downloadUrl && app.downloadUrl.includes(".dmg");
    openSheet(`
      <div class="sheet-grabber"></div>
      <div class="sheet-head"><span class="sheet-title"></span>${closeBtn}</div>
      <div class="app-icon lg modal-icon"${iconContainerStyle(app)}>${renderIcon(app)}</div>
      <h3>Install ${esc(app.name)}</h3>
      <p>${app.brew ? "Install via Homebrew dengan satu perintah. Pastikan Homebrew sudah terpasang di Mac kamu." : "Jalankan perintah ini untuk mulai."}</p>
      <div class="modal-brew-command" data-copy="${esc(command)}"><span class="prompt">$</span><span class="cmd">${esc(command)}</span>${copyIcon}</div>
      <div class="modal-actions">
        <button class="btn-primary" data-action="copy-and-close" data-copy="${esc(command)}">Copy Command</button>
        ${app.downloadUrl ? `<a class="btn-secondary" href="${esc(app.downloadUrl)}" target="_blank" rel="noopener noreferrer">${isDmg ? "Download .dmg" : "Download"}</a>` : ""}
      </div>
      ${isDmg ? `<div class="modal-hint">Jika macOS memblokir aplikasi saat pertama dibuka, jalankan:
        <div class="brew-command" data-copy="xattr -cr /Applications/${esc(app.name)}.app"><span class="prompt">$</span><span class="cmd">xattr -cr /Applications/${esc(app.name)}.app</span>${copyIcon}</div></div>` : ""}
    `);
  }

  function showBuyModal(app) {
    const url = getBuyUrl(app);
    const storeName = (data.store && data.store.name) || "This store";
    openSheet(`
      <div class="sheet-grabber"></div>
      <div class="sheet-head"><span class="sheet-title"></span>${closeBtn}</div>
      <div class="app-icon lg modal-icon"${iconContainerStyle(app)}>${renderIcon(app)}</div>
      <h3>${esc(app.name)}</h3>
      <div class="buy-modal-price">${esc(app.price)}</div>
      <p>Ini aplikasi berbayar. Kamu akan diarahkan ke halaman pengembang untuk menyelesaikan pembelian.</p>
      <div class="buy-modal-link"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></div>
      <div class="modal-actions">
        <a class="btn-primary buy-modal-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Go to Purchase Page</a>
      </div>
      <div class="buy-modal-disclaimer">
        ${ic("info")}
        <span>${esc(storeName)} tidak memproses pembayaran dan tidak menerima komisi dari pembelian ini. Semua transaksi terjadi langsung di platform pengembang. Tanggung jawab atas produk, harga, pengembalian dana, dan dukungan sepenuhnya ada pada pemilik aplikasi.</span>
      </div>
    `);
  }

  function setTheme(next) {
    document.documentElement.setAttribute("data-theme", next);
    store.set("theme", next);
    const m = $('meta[name="theme-color"]');
    if (m) m.setAttribute("content", next === "light" ? "#f2f2f7" : "#000000");
    const seg = $(".seg");
    if (seg) {
      seg.dataset.active = next;
      $$("button", seg).forEach((b) => b.classList.toggle("on", b.dataset.mode === next));
    }
  }

  function openProfileModal() {
    const theme = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    profileDirty = false;
    openSheet(`
      <div class="sheet-grabber"></div>
      <div class="sheet-head"><span class="sheet-title">Profile</span>${closeBtn}</div>
      <div class="profile-hero">
        <div class="avatar-lg" id="profileAvatarLg">${esc(profileInitialOf(profile.name))}</div>
        <div class="profile-name" id="profileNameLabel">${esc(profile.name || "Guest User")}</div>
        <div class="profile-handle" id="profileHandleLabel">${esc(profile.handle || "@guest")}</div>
      </div>
      <div class="group">
        <label class="field-row"><span>Name</span><input id="profileName" value="${esc(profile.name)}" maxlength="32" autocomplete="off" placeholder="Guest User"></label>
        <label class="field-row"><span>Handle</span><input id="profileHandle" value="${esc(profile.handle)}" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="@guest"></label>
      </div>
      <div class="group">
        <div class="field-row"><span>Appearance</span>
          <div class="seg" data-active="${theme}">
            <span class="seg-thumb"></span>
            <button class="${theme === "light" ? "on" : ""}" data-action="set-theme" data-mode="light">${ic("sun")}Light</button>
            <button class="${theme === "dark" ? "on" : ""}" data-action="set-theme" data-mode="dark">${ic("moon")}Dark</button>
          </div>
        </div>
      </div>
      <div class="group">
        <button class="field-row" data-action="open-saved"><span>Saved Apps</span><span class="row-trail">${savedApps.size}${ic("chev")}</span></button>
      </div>
      <button class="btn-primary sheet-done" data-action="close-modal">Done</button>
    `);
  }

  /* ------------------------------------------------------------------ *
   * Event wiring (delegasi, dipasang sekali)
   * ------------------------------------------------------------------ */
  function handleAction(el) {
    switch (el.dataset.action) {
      case "get": handleGet(el.dataset.app); return true;
      case "save": toggleSaved(el.dataset.app); return true;
      case "share": shareApp(el.dataset.app); return true;
      case "more": {
        const t = $(".about-text");
        if (t) { const open = t.classList.toggle("clamped"); el.textContent = open ? "more" : "less"; }
        return true;
      }
      case "clear-search": {
        searchQuery = "";
        const input = $("#searchPageInput");
        if (input) { input.value = ""; input.focus(); }
        $("#searchResults").innerHTML = renderSearch("");
        el.classList.add("hidden");
        return true;
      }
      case "suggest": {
        searchQuery = el.dataset.q;
        const input = $("#searchPageInput");
        if (input) input.value = searchQuery;
        $("#searchResults").innerHTML = renderSearch(searchQuery);
        const clear = $(".search-clear");
        if (clear) clear.classList.remove("hidden");
        return true;
      }
    }
    return false;
  }

  function bindGlobal() {
    const scroll = $("#contentScroll");

    scroll.addEventListener("click", (e) => {
      const act = e.target.closest("[data-action]");
      if (act && handleAction(act)) return;
      if (e.target.closest("a")) return;
      const copy = e.target.closest("[data-copy]");
      if (copy) { copyToClipboard(copy.dataset.copy); return; }
      const v = e.target.closest("[data-view]");
      if (v) { navigate(v.dataset.view); return; }
      const a = e.target.closest("[data-app]");
      if (a) navigate(currentView, a.dataset.app);
    });

    scroll.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const el = e.target.closest(".app-row, .hero");
      if (el && e.target === el) { e.preventDefault(); navigate(currentView, el.dataset.app); }
      if (e.target.id === "searchPageInput") e.target.blur();
    });

    scroll.addEventListener("input", (e) => {
      if (e.target.id !== "searchPageInput") return;
      searchQuery = e.target.value;
      $("#searchResults").innerHTML = renderSearch(searchQuery);
      const clear = $(".search-clear");
      if (clear) clear.classList.toggle("hidden", !searchQuery);
    });

    scroll.addEventListener("scroll", () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; onScroll(); });
    }, { passive: true });

    $("#navGet").addEventListener("click", (e) => { e.stopPropagation(); handleGet(e.currentTarget.dataset.app); });
    $("#profileBtn").addEventListener("click", openProfileModal);
    $("#topbarBack").addEventListener("click", goBack);

    $("#bottomToolbar").addEventListener("click", (e) => {
      const tab = e.target.closest("[data-tab]");
      if (!tab) return;
      const v = tab.dataset.tab;
      if (v === "search") focusSearchNext = true;
      if (currentView === v && !currentApp) {
        scroll.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
        if (v === "search") { const i = $("#searchPageInput"); if (i) i.focus(); focusSearchNext = false; }
        return;
      }
      navigate(v);
    });

    // Sheet: satu listener untuk semua jenis modal.
    const overlay = $("#modalOverlay"), modal = $("#modal");
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) { closeModal(); return; }
      const act = e.target.closest("[data-action]");
      if (act) {
        switch (act.dataset.action) {
          case "close-modal": closeModal(); break;
          case "copy-and-close": copyToClipboard(act.dataset.copy); closeModal(); break;
          case "set-theme": setTheme(act.dataset.mode); break;
          case "open-saved": closeModal(); navigate("saved"); break;
        }
        return;
      }
      const copy = e.target.closest("[data-copy]");
      if (copy) copyToClipboard(copy.dataset.copy);
    });

    modal.addEventListener("input", (e) => {
      if (e.target.id === "profileName") {
        profile.name = e.target.value.trim() || "Guest User";
        const l = $("#profileNameLabel"), a = $("#profileAvatarLg");
        if (l) l.textContent = profile.name;
        if (a) a.textContent = profileInitialOf(profile.name);
      } else if (e.target.id === "profileHandle") {
        profile.handle = normalizeHandle(e.target.value);
        const l = $("#profileHandleLabel");
        if (l) l.textContent = profile.handle;
      } else return;
      profileDirty = true;
      store.set("appProfile", JSON.stringify(profile));
      updateProfileAvatar();
    });
    modal.addEventListener("focusout", (e) => {
      if (e.target.id === "profileHandle") e.target.value = normalizeHandle(e.target.value);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if ($("#modalOverlay").classList.contains("visible")) closeModal();
        else if (currentApp) goBack();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        focusSearchNext = true;
        if (currentView === "search" && !currentApp) { const i = $("#searchPageInput"); if (i) i.focus(); focusSearchNext = false; }
        else navigate("search");
      }
    });

    window.addEventListener("hashchange", onHashChange);
  }

  /* ------------------------------------------------------------------ *
   * Init
   * ------------------------------------------------------------------ */
  async function init() {
    try {
      const cacheBust = Math.floor(Date.now() / 300000);
      const resp = await fetch("apps.json?v=" + cacheBust);
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      data = await resp.json();
      data.apps = Array.isArray(data.apps) ? data.apps : [];
      data.categories = Array.isArray(data.categories) ? data.categories : [];
    } catch (err) {
      $("#contentScroll").innerHTML = `<div class="page">${emptyState("warn", "Failed to load apps", "Tidak bisa memuat apps.json. Pastikan file ada di folder yang sama.")}</div>`;
      return;
    }

    bindGlobal();
    updateProfileAvatar();
    const initial = parseHash();
    navigate(initial.view || "discover", initial.appId || null, true, "none");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
