(function () {
  var saved = localStorage.getItem("theme");
  if (!saved) saved = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", saved);
})();

(function () {
  "use strict";

  let data = null;
  let currentView = "discover";
  let currentApp = null;
  let searchQuery = "";
  const savedApps = new Set(JSON.parse(localStorage.getItem("savedApps") || "[]"));
  const profile = JSON.parse(localStorage.getItem("appProfile") || '{"name":"Guest User","handle":"@guest"}');
  const categoryIcons = { video:"▶", foto:"▧", sosmed:"◎", game:"⌘", tools:"⚙" };

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  const icons = {
    discover: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`,
    macos: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
    web: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
    "developer-tools": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
    cli: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
    games: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="6" width="20" height="12" rx="3"/><line x1="6" y1="10" x2="6" y2="14"/><line x1="4" y1="12" x2="8" y2="12"/><circle cx="16" cy="10" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/></svg>`,
    productivity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>`,
    github: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>`,
  };

  const cardGradientsDark = [
    ["#1a1a2e", "#16213e", "#0f3460"],
    ["#1a1a1a", "#2d132c", "#3a1c3f"],
    ["#0d1117", "#161b22", "#1a2332"],
    ["#1a1a2e", "#0a3d62", "#1e5f74"],
    ["#1a0a2e", "#2b1055", "#3c1053"],
    ["#0a2e1a", "#0b4228", "#165a3a"],
  ];

  const cardGradientsLight = [
    ["#d4e4f7", "#c5d8f0", "#a8c4e0"],
    ["#e8daf0", "#dcc8e8", "#ccb0dc"],
    ["#d6e2ef", "#c8d8e8", "#b8cade"],
    ["#d0e8ee", "#b8dce6", "#a0d0dc"],
    ["#ddd4f0", "#cec0e8", "#baa8dc"],
    ["#d0ead8", "#b8dcc4", "#a0d0b0"],
  ];

  function getCardGradients() {
    return document.documentElement.getAttribute("data-theme") === "light"
      ? cardGradientsLight
      : cardGradientsDark;
  }

  function formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return String(n);
  }

  function iconStyle(app) {
    const s = app.iconStyle || {};
    const parts = [];
    if (s.scale) parts.push(`transform:scale(${s.scale})`);
    if (s.objectFit) parts.push(`object-fit:${s.objectFit}`);
    if (s.padding) parts.push(`padding:${s.padding}`);
    return parts.join(";");
  }

  function iconContainerStyle(app) {
    const s = app.iconStyle || {};
    const parts = [];
    if (s.bgColor) parts.push(`background:${s.bgColor}`);
    if (s.borderRadius) parts.push(`border-radius:${s.borderRadius}`);
    return parts.length ? ` style="${parts.join(";")}"` : "";
  }

  function renderIcon(app) {
    const fallback = String(app.iconEmoji || "▣").replace(/['"<>&]/g, "");
    if (!app.icon) return fallback;
    const imgSt = iconStyle(app);
    const st = imgSt ? ` style="${imgSt}"` : "";
    return `<img src="${app.icon}" alt="${app.name}"${st} loading="lazy" onerror="this.onerror=null;this.remove();this.parentElement.classList.add('icon-fallback');this.parentElement.textContent='${fallback}'">`;
  }

  function isSaved(appId) { return savedApps.has(appId); }
  function toggleSaved(appId) {
    if (savedApps.has(appId)) savedApps.delete(appId); else savedApps.add(appId);
    localStorage.setItem("savedApps", JSON.stringify([...savedApps]));
    showToast(savedApps.has(appId) ? "Added to Saved" : "Removed from Saved");
    if (currentView === "saved") navigate("saved");
    else if (currentApp === appId) navigate(currentView, appId);
  }
  function safeText(value, fallback = "—") { return value == null || value === "" ? fallback : String(value); }
  function updateProfileAvatar() {
    const name = profile.name || "Guest User";
    const initial = $("#profileInitial");
    if (initial) initial.textContent = name.trim().charAt(0).toUpperCase() || "G";
  }

  function starBadge(stars) {
    return `<span class="star-count"><svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>${formatNumber(stars)}</span>`;
  }

  function isPaidApp(app) {
    return app.price && app.price !== "Free" && app.price !== "free";
  }

  function getBuyUrl(app) {
    return app.buyUrl || app.homepage || app.github;
  }

  function getButtonLabel(app) {
    if (isPaidApp(app)) return app.price;
    if (app.brew || app.downloadUrl || app.installCommand) return "GET";
    return "VIEW";
  }

  function appRow(app) {
    return `
      <div class="app-row" data-app="${app.id}">
        <div class="app-icon"${iconContainerStyle(app)}>${renderIcon(app)}</div>
        <div class="app-info">
          <div class="app-name">${app.name}</div>
          <div class="app-subtitle">${app.subtitle}</div>
          <div class="app-meta">
            <span class="app-meta-tag">${(app.category && app.category[0] || "app").toUpperCase()}</span>
            ${app.rating ? `<span class="rating-mini">★ ${app.rating}</span>` : (app.stars ? starBadge(app.stars) : "")}
          </div>
        </div>
        <button class="get-btn${isPaidApp(app) ? " buy-btn" : ""}" data-action="get" data-app="${app.id}">${getButtonLabel(app)}</button>
      </div>`;
  }

  function appCard(app, index) {
    const grads = getCardGradients();
    const g = grads[index % grads.length];
    const hasScreenshot = app.screenshots && app.screenshots.length > 0;
    const screenshotImg = hasScreenshot
      ? `<img class="card-screenshot" src="${app.screenshots[0]}" alt="${app.name}" loading="lazy">`
      : "";
    return `
      <div class="card" data-app="${app.id}">
        <div class="card-image">
          <div class="card-image-bg" style="background:linear-gradient(135deg, ${g[0]}, ${g[1]}, ${g[2]})">
            ${screenshotImg}
            <div class="card-icon-fallback">${app.icon ? `<img src="${app.icon}" style="width:80px;height:80px;border-radius:18px;${iconStyle(app)}" onerror="this.outerHTML='📦'">` : (app.iconEmoji || "📦")}</div>
          </div>
        </div>
        <div class="card-body">
          <div class="card-label">${app.platform === "macOS" ? "macOS APP" : app.platform === "Web" ? "WEB APP" : "TOOL"}</div>
          <div class="card-title">${app.name}</div>
          <div class="card-subtitle">${app.subtitle}</div>
        </div>
      </div>`;
  }

  // Sidebar navigation is retained for wide screens; mobile uses the floating tab bar.
  function buildSidebar() {
    const nav = $("#sidebarNav");
    if (!nav) return;
    const categories = (data.categories || []).filter(c => c.id !== "all");
    nav.innerHTML = `<div class="nav-item${currentView === "discover" ? " active" : ""}" data-view="discover"><span class="nav-icon">${icons.discover}</span>Discover</div>
      <div class="nav-section-label">Categories</div>` + categories.map(cat =>
        `<div class="nav-item${currentView === cat.id ? " active" : ""}" data-view="${cat.id}"><span class="nav-icon">${categoryIcons[cat.id] || "◈"}</span>${cat.name}</div>`
      ).join("");
  }

  function renderFeaturedBanner(f) {
    const app = data.apps.find((a) => a.id === f.id);
    return `
      <div class="featured-banner" data-app="${f.id}" style="${f.image ? `background-image:linear-gradient(90deg,rgba(0,0,0,.74),rgba(0,0,0,.12)),url('${f.image}')` : ""}">
        <div class="featured-content">
          <div class="featured-label">${f.headline}</div>
          <div class="featured-title">${f.title}</div>
          <div class="featured-subtitle">${f.subtitle}</div>
          ${app ? `
          <div class="featured-app-row">
            <div class="featured-app-icon"${iconContainerStyle(app)}>${renderIcon(app)}</div>
            <div class="featured-app-info">
              <div class="featured-app-name">${app.name}</div>
              <div class="featured-app-sub">${app.subtitle}</div>
            </div>
            <button class="featured-get-btn${isPaidApp(app) ? " buy-btn" : ""}" data-action="get" data-app="${app.id}">${getButtonLabel(app)}</button>
          </div>` : ""}
        </div>
      </div>`;
  }

  // Discover Page
  function renderDiscover() {
    const apps = data.apps || [];
    const featuredList = (Array.isArray(data.featured) ? data.featured : [data.featured]).filter(Boolean);
    const dots = featuredList.length > 1
      ? `<div class="carousel-dots">${featuredList.map((_, i) => `<button class="carousel-dot${i === 0 ? " active" : ""}" data-slide="${i}" aria-label="Slide ${i+1}"></button>`).join("")}</div>` : "";
    return `
      <div class="page-intro"><span class="eyebrow">CURATED FOR YOU</span><h2>Discover something<br><em>remarkable.</em></h2><p>Temukan aplikasi pilihan untuk aktivitas digitalmu.</p></div>
      ${featuredList.length ? `<div class="carousel"><div class="carousel-track">${featuredList.map(f => renderFeaturedBanner(f)).join("")}</div>${dots}</div>` : ""}
      <section class="section"><div class="section-header"><h2>Popular right now</h2><span class="section-caption">Pilihan editor</span></div><div class="app-list">${apps.slice(0,8).map(appRow).join("")}</div></section>
      ${(data.categories || []).filter(c => c.id !== "all").map(cat => {
        const list = apps.filter(a => (a.category || []).includes(cat.id));
        return list.length ? `<section class="section"><div class="section-header"><h2>${cat.name}</h2><button class="see-all" data-view="${cat.id}">See all</button></div><div class="app-list">${list.slice(0,4).map(appRow).join("")}</div></section>` : "";
      }).join("")}
    `;
  }

  // Category and Saved pages
  function renderCategory(categoryId) {
    const cat = (data.categories || []).find(c => c.id === categoryId);
    const apps = data.apps.filter(a => (a.category || []).includes(categoryId));
    return `<div class="page-header"><span class="eyebrow">BROWSE COLLECTION</span><h1>${cat ? cat.name : "Category"}</h1><p>${apps.length} aplikasi tersedia</p></div>
      ${apps.length ? `<div class="app-list">${apps.map(appRow).join("")}</div>` : `<div class="empty-state"><div class="empty-state-icon">◌</div><h3>Belum ada aplikasi</h3><p>Koleksi kategori ini akan segera diperbarui.</p></div>`}`;
  }
  function renderCategories() {
    return `<div class="page-header"><span class="eyebrow">EXPLORE</span><h1>Categories</h1><p>Jelajahi aplikasi berdasarkan kebutuhan.</p></div>
      <div class="category-grid">${(data.categories || []).filter(c => c.id !== "all").map(c => {
        const count = data.apps.filter(a => (a.category || []).includes(c.id)).length;
        return `<button class="category-tile" data-view="${c.id}"><span>${categoryIcons[c.id] || "◈"}</span><strong>${c.name}</strong><small>${count} apps</small></button>`;
      }).join("")}</div>`;
  }
  function renderSaved() {
    const apps = data.apps.filter(a => savedApps.has(a.id));
    return `<div class="page-header"><span class="eyebrow">YOUR COLLECTION</span><h1>Saved</h1><p>Aplikasi yang kamu simpan.</p></div>
      ${apps.length ? `<div class="app-list">${apps.map(appRow).join("")}</div>` : `<div class="empty-state"><div class="empty-state-icon">♡</div><h3>Belum ada yang disimpan</h3><p>Tekan ikon bookmark pada detail aplikasi untuk menyimpannya di sini.</p></div>`}`;
  }

  // App Detail Page
  function renderAppDetail(appId) {
    const app = data.apps.find(a => a.id === appId);
    if (!app) return `<div class="empty-state"><h3>App not found</h3></div>`;
    const gallery = (app.screenshots || []).map(s => `<img class="screenshot-img" src="${s}" alt="${app.name} preview" loading="lazy" onerror="this.style.display='none'">`).join("");
    return `<div class="app-detail">
      <div class="app-detail-header">
        <div class="app-detail-icon" ${iconContainerStyle(app)}>${renderIcon(app)}</div>
        <div class="app-detail-title-area"><div class="app-detail-title">${app.name}</div><div class="app-detail-subtitle">${app.subtitle}</div>
          <div class="app-detail-actions">
            <button class="app-detail-get-btn" data-action="get" data-app="${app.id}">${getButtonLabel(app)}</button>
            <button class="save-btn ${isSaved(app.id) ? "saved" : ""}" data-action="save" data-app="${app.id}">${isSaved(app.id) ? "♥ Saved" : "♡ Save"}</button>
          </div>
        </div>
      </div>
      <div class="app-detail-stats">
        <div class="stat"><div class="stat-value">${safeText(app.rating, "4.8")} ★</div><div class="stat-label">Rating</div></div>
        <div class="stat"><div class="stat-value">${safeText(app.size, "Varies")}</div><div class="stat-label">Size</div></div>
        <div class="stat"><div class="stat-value">${safeText(app.price, "Free")}</div><div class="stat-label">Price</div></div>
      </div>
      ${gallery ? `<div class="detail-section"><h3>Preview</h3><div class="screenshots-scroll">${gallery}</div></div>` : ""}
      <div class="detail-section"><h3>About this app</h3><p>${app.longDescription || app.description || app.subtitle}</p></div>
      ${app.features && app.features.length ? `<div class="detail-section"><h3>Highlights</h3><ul class="features-list">${app.features.map(f => `<li>${f}</li>`).join("")}</ul></div>` : ""}
      <div class="detail-section"><h3>App information</h3><div class="info-grid">
        <div class="info-item"><span class="info-label">Category</span><span class="info-value">${(app.category || []).map(c => ((data.categories.find(x => x.id === c) || {}).name || c)).join(", ")}</span></div>
        <div class="info-item"><span class="info-label">Version</span><span class="info-value">${safeText(app.version, "Latest")}</span></div>
        <div class="info-item"><span class="info-label">Platform</span><span class="info-value">${safeText(app.platform, "Android")}</span></div>
        <div class="info-item"><span class="info-label">Release</span><span class="info-value">${safeText(app.releaseDate, "Community release")}</span></div>
        <div class="info-item"><span class="info-label">Developer</span><span class="info-value">${safeText(app.developer, "Community")}</span></div>
        <div class="info-item"><span class="info-label">Compatibility</span><span class="info-value">${safeText(app.requirements, "Android 8.0+")}</span></div>
      </div></div>
      <p class="safety-note">Unduh hanya dari sumber pengembang yang tercantum. Periksa izin aplikasi dan file sebelum memasang.</p>
    </div>`;
  }

  // Search results
  function renderSearch(query) {
    const q = query.toLowerCase();
    const results = data.apps.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        (a.description || "").toLowerCase().includes(q) ||
        (a.category || []).some(c => c.toLowerCase().includes(q)) ||
        (a.features && a.features.some((f) => f.toLowerCase().includes(q)))
    );

    if (results.length === 0) {
      return `
        <div class="page-header"><h1>Search: "${query}"</h1></div>
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <h3>No results</h3>
          <p>Try a different search term.</p>
        </div>`;
    }

    return `
      <div class="page-header"><h1>Search: "${query}"</h1></div>
      <div class="app-list">
        ${results.map((a) => appRow(a)).join("")}
      </div>`;
  }

  // Router
  let suppressHash = false;

  function buildHash(view, appId) {
    if (appId) return `#/${view}/${appId}`;
    if (view === "discover") return "#/";
    return `#/${view}`;
  }

  function parseHash() {
    const hash = location.hash.replace(/^#\/?/, "");
    if (!hash) return { view: "discover", appId: null };
    const parts = hash.split("/");
    if (parts.length >= 2) return { view: parts[0], appId: parts[1] };
    return { view: parts[0], appId: null };
  }

  function navigate(view, appId, fromHash) {
    if (carouselTimer) { clearInterval(carouselTimer); carouselTimer = null; }
    const scroll = $("#contentScroll");
    scroll.scrollTop = 0;
    scroll.classList.remove("page-enter", "detail-enter");
    // Force a layout pass so repeated taps replay the transition reliably in WebView.
    void scroll.offsetWidth;

    if (appId) {
      currentApp = appId;
      currentView = view;
      scroll.innerHTML = renderAppDetail(appId);
    } else if (view === "discover") {
      currentApp = null; currentView = view; scroll.innerHTML = renderDiscover();
    } else if (view === "categories") {
      currentApp = null; currentView = view; scroll.innerHTML = renderCategories();
    } else if (view === "saved") {
      currentApp = null; currentView = view; scroll.innerHTML = renderSaved();
    } else if (view === "search") {
      currentApp = null; currentView = view; scroll.innerHTML = `<div class="page-header"><span class="eyebrow">FIND YOUR NEXT APP</span><h1>Search</h1><p>Mulai ketik nama atau kategori aplikasi.</p></div><div class="search-page-box"><input id="searchPageInput" type="search" placeholder="Search apps, tools, games..."></div><div id="searchResults"></div>`;
    } else {
      currentApp = null; currentView = view; scroll.innerHTML = renderCategory(view);
    }

    if (!fromHash) {
      suppressHash = true;
      location.hash = buildHash(currentView, currentApp);
      suppressHash = false;
    }

    scroll.classList.add("page-enter");
    if (appId) scroll.classList.add("detail-enter");
    buildSidebar();
    bindEvents();
    updateMobileTopbar();
    updateTopbar();
    updateTabs();
  }

  function onHashChange() {
    if (suppressHash) return;
    const { view, appId } = parseHash();
    navigate(view || "discover", appId || null, true);
  }

  // Modal
  function showBrewModal(app) {
    const overlay = $("#modalOverlay");
    const modal = $("#modal");
    const command = app.brew || app.installCommand;

    modal.innerHTML = `
      <button class="modal-close" data-action="close-modal">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
      <div class="modal-icon"${iconContainerStyle(app)}>${renderIcon(app)}</div>
      <h3>Install ${app.name}</h3>
      <p>${app.brew ? "Install via Homebrew with a single command. Make sure you have Homebrew installed on your Mac." : "Run this command to get started."}</p>
      <div class="modal-brew-command" data-copy="${command}">
        <span class="prompt">$</span>
        <span class="cmd">${command}</span>
        <span class="copy-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></span>
      </div>
      <div class="modal-actions">
        <button class="btn-primary" data-action="copy-and-close" data-copy="${command}">Copy Command</button>
        ${app.downloadUrl ? `<a class="btn-secondary" href="${app.downloadUrl}" target="_blank" rel="noopener">${app.downloadUrl.endsWith(".dmg") || app.downloadUrl.includes(".dmg") ? "Download .dmg" : "Download"}</a>` : ""}
      </div>
      ${app.downloadUrl && (app.downloadUrl.endsWith(".dmg") || app.downloadUrl.includes(".dmg")) ? `
      <div style="margin-top:14px;font-size:12px;color:var(--text-tertiary);line-height:1.5">
        If macOS blocks the app on first launch, run:
        <div class="brew-command" style="margin-top:8px;font-size:12px;padding:8px 12px" data-copy="xattr -cr /Applications/${app.name}.app">
          <span class="prompt">$</span>
          <span class="cmd">xattr -cr /Applications/${app.name}.app</span>
          <span class="copy-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></span>
        </div>
      </div>` : ""}
    `;

    overlay.style.display = "flex";
    requestAnimationFrame(() => overlay.classList.add("visible"));

    overlay.onclick = (e) => {
      if (e.target === overlay || e.target.closest("[data-action='close-modal']")) {
        closeModal();
      }
      if (e.target.closest("[data-copy]")) {
        const cmd = e.target.closest("[data-copy]").dataset.copy;
        copyToClipboard(cmd);
      }
      if (e.target.closest("[data-action='copy-and-close']")) {
        const cmd = e.target.closest("[data-action='copy-and-close']").dataset.copy;
        copyToClipboard(cmd);
        closeModal();
      }
    };
  }

  function showBuyModal(app) {
    const overlay = $("#modalOverlay");
    const modal = $("#modal");
    const url = getBuyUrl(app);
    const storeName = (data.store && data.store.name) || "This store";

    modal.innerHTML = `
      <button class="modal-close" data-action="close-modal">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
      <div class="modal-icon"${iconContainerStyle(app)}>${renderIcon(app)}</div>
      <h3>${app.name}</h3>
      <div class="buy-modal-price">${app.price}</div>
      <p>This is a paid app. You will be redirected to the developer's page to complete your purchase.</p>
      <div class="buy-modal-link">
        <a href="${url}" target="_blank" rel="noopener">${url}</a>
      </div>
      <div class="modal-actions">
        <a class="btn-primary buy-modal-btn" href="${url}" target="_blank" rel="noopener">Go to Purchase Page</a>
      </div>
      <div class="buy-modal-disclaimer">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <span>${storeName} does not process payments or receive any commission from this purchase. All transactions occur directly on the developer's platform. Responsibility for the product, pricing, refunds, and support belongs entirely to the app owner.</span>
      </div>
    `;

    overlay.style.display = "flex";
    requestAnimationFrame(() => overlay.classList.add("visible"));

    overlay.onclick = (e) => {
      if (e.target === overlay || e.target.closest("[data-action='close-modal']")) {
        closeModal();
      }
    };
  }

  function closeModal() {
    const overlay = $("#modalOverlay");
    overlay.classList.remove("visible");
    setTimeout(() => {
      overlay.style.display = "none";
    }, 300);
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
      showToast();
    });
  }

  function showToast(message) {
    const toast = $("#brewToast");
    if (message) toast.querySelector("span").textContent = message;
    toast.classList.add("visible");
    setTimeout(() => toast.classList.remove("visible"), 2000);
  }

  // Event binding
  function bindEvents() {
    $$("[data-app]").forEach((el) => {
      if (el.dataset.boundNav) return;
      el.dataset.boundNav = "1";
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-action='get']")) return;
        if (e.target.closest("a")) return;
        navigate(currentView, el.dataset.app);
      });
    });

    $$("[data-action='get']").forEach((btn) => {
      if (btn.dataset.boundGet) return;
      btn.dataset.boundGet = "1";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const appId = btn.dataset.app;
        const app = data.apps.find((a) => a.id === appId);
        if (!app) return;
        if (isPaidApp(app)) {
          showBuyModal(app);
        } else if (app.downloadUrl) {
          window.open(app.downloadUrl, "_blank", "noopener");
        } else if (app.brew || app.installCommand) {
          showBrewModal(app);
        } else if (app.homepage) {
          window.open(app.homepage, "_blank", "noopener");
        }
      });
    });

    $$("[data-action='save']").forEach((btn) => {
      if (btn.dataset.boundSave) return;
      btn.dataset.boundSave = "1";
      btn.addEventListener("click", e => { e.stopPropagation(); toggleSaved(btn.dataset.app); });
    });

    $$("[data-action='back']").forEach((btn) => {
      if (btn.dataset.boundBack) return;
      btn.dataset.boundBack = "1";
      btn.addEventListener("click", () => navigate(currentView));
    });

    $$("[data-copy]").forEach((el) => {
      if (el.dataset.boundCopy) return;
      el.dataset.boundCopy = "1";
      el.addEventListener("click", () => copyToClipboard(el.dataset.copy));
    });

    bindCarousel();
  }

  let carouselTimer = null;

  function bindCarousel() {
    const track = $(".carousel-track");
    if (!track) return;
    const slides = $$(".featured-banner", track);
    const dots = $$(".carousel-dot");
    if (slides.length <= 1) return;

    let current = 0;

    function goTo(i) {
      current = ((i % slides.length) + slides.length) % slides.length;
      track.style.transform = `translateX(-${current * 100}%)`;
      dots.forEach((d, j) => d.classList.toggle("active", j === current));
    }

    dots.forEach((d) => {
      d.addEventListener("click", (e) => {
        e.stopPropagation();
        goTo(parseInt(d.dataset.slide, 10));
        resetAutoplay();
      });
    });

    function resetAutoplay() {
      clearInterval(carouselTimer);
      carouselTimer = setInterval(() => goTo(current + 1), 5000);
    }
    resetAutoplay();

    let touchStartX = 0;
    let touchDeltaX = 0;
    let dragging = false;

    track.addEventListener("touchstart", (e) => {
      touchStartX = e.touches[0].clientX;
      touchDeltaX = 0;
      dragging = true;
      track.style.transition = "none";
    }, { passive: true });

    track.addEventListener("touchmove", (e) => {
      if (!dragging) return;
      touchDeltaX = e.touches[0].clientX - touchStartX;
      const offset = -(current * 100) + (touchDeltaX / track.offsetWidth) * 100;
      track.style.transform = `translateX(${offset}%)`;
    }, { passive: true });

    track.addEventListener("touchend", () => {
      if (!dragging) return;
      dragging = false;
      track.style.transition = "transform 0.5s cubic-bezier(0.25, 1, 0.5, 1)";
      if (touchDeltaX < -50) goTo(current + 1);
      else if (touchDeltaX > 50) goTo(current - 1);
      else goTo(current);
      resetAutoplay();
    });
  }

  // Sidebar click
  function bindSidebar() {
    $("#sidebarNav").addEventListener("click", (e) => {
      const item = e.target.closest(".nav-item");
      if (!item) return;
      navigate(item.dataset.view);
      $("#sidebar").classList.remove("open");
      $("#sidebarOverlay").classList.remove("open");
    });
  }

  // Search
  function bindSearch() {
    const input = $("#searchInput");
    let timeout;
    input.addEventListener("input", () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        const q = input.value.trim();
        if (q.length > 0) {
          searchQuery = q;
          const scroll = $("#contentScroll");
          scroll.scrollTop = 0;
          scroll.innerHTML = renderSearch(q);
          currentApp = null;
          bindEvents();
          updateTopbar();
        } else if (currentView !== "search") navigate(currentView);
      }, 250);
    });
  }

  function updateTopbar() {
    const title = $("#topbarTitle"), eyebrow = $("#topbarEyebrow"), back = $("#topbarBack");
    if (!title) return;
    const app = currentApp && data.apps.find(a => a.id === currentApp);
    title.textContent = app ? app.name : ({discover:"Discover",categories:"Categories",saved:"Saved",search:"Search"}[currentView] || ((data.categories.find(c => c.id === currentView) || {}).name || "Discover"));
    eyebrow.textContent = app ? "APP DETAILS" : "APP DISCOVERY";
    back.classList.toggle("hidden", !app);
    updateProfileAvatar();
  }
  function updateTabs() {
    const tabs = $$(".tab-item");
    const pill = $("#tabPill");
    let activeTab = null;
    const catIds = (data && data.categories || []).map(c => c.id);
    // Prefer explicit main tabs; category pages light up Categories; detail keeps previous tab
    let want = currentView;
    if (catIds.includes(currentView)) want = "categories";
    if (!["discover", "categories", "search", "saved"].includes(want)) want = "discover";

    tabs.forEach(t => {
      const on = t.dataset.tab === want;
      t.classList.toggle("active", on);
      if (on) activeTab = t;
    });
    if (!activeTab && tabs[0]) {
      tabs[0].classList.add("active");
      activeTab = tabs[0];
    }
    requestAnimationFrame(() => {
      if (!pill || !activeTab) return;
      const dock = $("#bottomToolbar");
      if (!dock) return;
      const dockRect = dock.getBoundingClientRect();
      const tabRect = activeTab.getBoundingClientRect();
      pill.style.width = tabRect.width + "px";
      pill.style.height = tabRect.height + "px";
      pill.style.transform = `translate3d(${tabRect.left - dockRect.left}px, ${tabRect.top - dockRect.top}px, 0)`;
      pill.classList.add("ready");
    });
  }
  function openProfileModal() {
    const overlay = $("#modalOverlay"), modal = $("#modal");
    modal.innerHTML = `<button class="modal-close" data-action="close-modal">×</button><div class="profile-modal-head"><div class="profile-avatar-large">${(profile.name || "G").charAt(0).toUpperCase()}</div><h3>Your profile</h3><p>Preferensi tersimpan di perangkat ini.</p></div>
      <label class="field-label">Display name<input id="profileName" value="${String(profile.name || "").replace(/&/g,"&amp;").replace(/"/g,"&quot;")}"></label>
      <label class="field-label">Handle<input id="profileHandle" value="${String(profile.handle || "").replace(/&/g,"&amp;").replace(/"/g,"&quot;")}"></label>
      <div class="profile-actions"><button class="btn-primary" id="saveProfile">Save profile</button><button class="btn-secondary" id="profileTheme">${document.documentElement.dataset.theme === "dark" ? "Switch to Light" : "Switch to Dark"} mode</button><button class="btn-secondary" id="profileSaved">View Saved apps</button></div>`;
    overlay.style.display = "flex"; requestAnimationFrame(() => overlay.classList.add("visible"));
    modal.querySelector("#saveProfile").onclick = () => {
      profile.name = modal.querySelector("#profileName").value.trim() || "Guest User";
      profile.handle = modal.querySelector("#profileHandle").value.trim() || "@guest";
      localStorage.setItem("appProfile", JSON.stringify(profile)); updateProfileAvatar(); closeModal(); showToast("Profile updated");
    };
    modal.querySelector("#profileTheme").onclick = () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next; localStorage.setItem("theme", next); closeModal(); navigate(currentView, currentApp);
    };
    modal.querySelector("#profileSaved").onclick = () => { closeModal(); navigate("saved"); };
    overlay.onclick = e => { if (e.target === overlay || e.target.closest("[data-action='close-modal']")) closeModal(); };
  }
  function bindNewNavigation() {
    $("#profileBtn").addEventListener("click", openProfileModal);
    $("#topbarBack").addEventListener("click", () => navigate(currentView));
    $("#bottomToolbar").addEventListener("click", e => {
      const tab = e.target.closest("[data-tab]"); if (!tab) return;
      if (tab.dataset.tab === "search") {
        navigate("search");
        setTimeout(() => $("#searchPageInput")?.focus(), 30);
      } else navigate(tab.dataset.tab);
    });
    $("#sidebarNav").addEventListener("click", e => {
      const item = e.target.closest("[data-view]"); if (item) navigate(item.dataset.view);
    });
    $("#contentScroll").addEventListener("input", e => {
      if (e.target.id === "searchPageInput") {
        const q = e.target.value.trim();
        $("#searchResults").innerHTML = q ? renderSearch(q) : "";
        bindEvents();
      }
    });
    $("#contentScroll").addEventListener("click", e => {
      const item = e.target.closest("[data-view]");
      if (item) navigate(item.dataset.view);
    });
  }

  // Keyboard shortcuts
  function bindKeyboard() {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        if (currentApp) navigate(currentView);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        $("#searchInput").focus();
      }
    });
  }

  // Init
  async function init() {
    try {
      const cacheBust = Math.floor(Date.now() / 300000);
      const resp = await fetch("apps.json?v=" + cacheBust);
      data = await resp.json();
      data.apps = Array.isArray(data.apps) ? data.apps : [];
      data.categories = Array.isArray(data.categories) ? data.categories : [];
    } catch {
      $("#contentScroll").innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <h3>Failed to load apps</h3>
          <p>Could not fetch apps.json. Make sure the file exists.</p>
        </div>`;
      return;
    }

    buildSidebar();
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("resize", () => requestAnimationFrame(updateTabs));
    const initial = parseHash();
    navigate(initial.view || "discover", initial.appId || null);
    bindSearch();
    bindKeyboard();
    bindNewNavigation();
    window.addEventListener("resize", () => updateTabs());
    updateProfileAvatar();
    requestAnimationFrame(() => requestAnimationFrame(updateTabs));
  }

  function updateMobileTopbar() {
    const backBtn = $("#topbarBack");
    if (backBtn) backBtn.classList.toggle("hidden", !currentApp);
  }

  function bindMobileMenu() {
    const menuBtn = $("#mobileMenuBtn");
    const backBtn = $("#mobileBackBtn");
    const sidebar = $("#sidebar");
    const overlay = $("#sidebarOverlay");
    const scroll = $("#contentScroll");
    if (!menuBtn || !sidebar || !overlay) return;

    menuBtn.addEventListener("click", () => {
      sidebar.classList.toggle("open");
      overlay.classList.toggle("open");
    });

    overlay.addEventListener("click", () => {
      sidebar.classList.remove("open");
      overlay.classList.remove("open");
    });

    backBtn.addEventListener("click", () => {
      navigate(currentView);
    });

    let lastScrollY = 0;
    let fadeTimer = null;
    scroll.addEventListener("scroll", () => {
      const y = scroll.scrollTop;
      if (y > lastScrollY && y > 60) {
        menuBtn.classList.add("faded");
        backBtn.classList.add("faded");
      } else {
        menuBtn.classList.remove("faded");
        backBtn.classList.remove("faded");
      }
      lastScrollY = y;
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => {
        menuBtn.classList.remove("faded");
        backBtn.classList.remove("faded");
      }, 1500);
    }, { passive: true });
  }

  function bindThemeToggle() {
    const btn = $("#themeToggle");
    const label = btn.querySelector(".theme-label");

    function updateLabel() {
      const current = document.documentElement.getAttribute("data-theme");
      label.textContent = current === "dark" ? "Light Mode" : "Dark Mode";
    }
    updateLabel();

    btn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
      updateLabel();
      navigate(currentView, currentApp);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
