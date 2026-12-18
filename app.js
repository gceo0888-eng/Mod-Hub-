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
  let currentTab = "discover";
  let carouselTimer = null;
  let suppressHash = false;

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  const PROFILE_KEY = "appetit_profile_v1";
  const SAVED_KEY = "appetit_saved_v1";

  function getProfile() {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_KEY)) || { name: "Member", handle: "@user" };
    } catch {
      return { name: "Member", handle: "@user" };
    }
  }

  function setProfile(profile) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    syncProfileUI();
  }

  function getSavedIds() {
    try {
      return JSON.parse(localStorage.getItem(SAVED_KEY)) || [];
    } catch {
      return [];
    }
  }

  function toggleSaved(appId) {
    const list = getSavedIds();
    const idx = list.indexOf(appId);
    if (idx >= 0) list.splice(idx, 1);
    else list.unshift(appId);
    localStorage.setItem(SAVED_KEY, JSON.stringify(list));
  }

  function syncProfileUI() {
    const p = getProfile();
    const initial = $("#profileInitial");
    if (initial) initial.textContent = (p.name || "U").trim().charAt(0).toUpperCase() || "U";
  }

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

  const formatNumber = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n);
  const isPaidApp = (app) => app.price && !["free", "Free"].includes(app.price);
  const getBuyUrl = (app) => app.buyUrl || app.homepage || app.github;
  const getButtonLabel = (app) => isPaidApp(app) ? app.price : (app.brew || app.downloadUrl || app.installCommand ? "Get" : "View");

  function renderIcon(app) {
    if (app.icon) return `<img src="${app.icon}" alt="${app.name}" onerror="this.parentElement.innerHTML='${app.iconEmoji || "📦"}'">`;
    return app.iconEmoji || "📦";
  }

  function starBadge(stars) {
    return `<span class="star-count"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>${formatNumber(stars)}</span>`;
  }

  function appRow(app) {
    return `
      <div class="app-row" data-app="${app.id}">
        <div class="app-icon">${renderIcon(app)}</div>
        <div class="app-info">
          <div class="app-name">${app.name}</div>
          <div class="app-subtitle">${app.subtitle}</div>
          <div class="app-meta">
            <span class="app-meta-tag">${app.platform}</span>
            ${app.stars ? starBadge(app.stars) : ""}
          </div>
        </div>
        <button class="get-btn" data-action="get" data-app="${app.id}">${getButtonLabel(app)}</button>
      </div>`;
  }

  function appCard(app, index) {
    const palettes = [
      ["#102542", "#1f4e78", "#2d1e4f"],
      ["#1b1f3a", "#3d2c8d", "#142850"],
      ["#0e2933", "#1b5e63", "#2b2d42"],
      ["#25163a", "#5a189a", "#10002b"],
    ];
    const [a, b, c] = palettes[index % palettes.length];
    const shot = app.screenshots && app.screenshots[0] ? `<img class="card-screenshot" src="${app.screenshots[0]}" alt="${app.name}" loading="lazy">` : "";
    return `
      <div class="card" data-app="${app.id}">
        <div class="card-image">
          <div class="card-image-bg" style="background:linear-gradient(135deg,${a},${b},${c})">
            ${shot}
            <div class="card-icon-fallback">${renderIcon(app)}</div>
          </div>
        </div>
        <div class="card-body">
          <div class="card-label">${app.platform}</div>
          <div class="card-title">${app.name}</div>
          <div class="card-subtitle">${app.subtitle}</div>
        </div>
      </div>`;
  }

  function buildSidebar() {
    const nav = $("#sidebarNav");
    const categories = [
      { id: "macos", name: "macOS Apps" },
      { id: "web", name: "Web Apps" },
      { id: "developer-tools", name: "Developer Tools" },
      { id: "cli", name: "CLI Apps" },
      { id: "productivity", name: "Productivity" },
      { id: "games", name: "Games" },
    ];
    let html = `<div class="nav-item${currentView === "discover" ? " active" : ""}" data-view="discover"><span class="nav-icon">${icons.discover}</span>Discover</div>`;
    html += `<div class="nav-separator"></div><div class="nav-section-label">Categories</div>`;
    categories.forEach((cat) => {
      html += `<div class="nav-item${currentView === cat.id ? " active" : ""}" data-view="${cat.id}"><span class="nav-icon">${icons[cat.id] || icons.discover}</span>${cat.name}</div>`;
    });
    html += `<div class="nav-separator"></div><div class="nav-item" data-view="github"><span class="nav-icon">${icons.github}</span>GitHub</div>`;
    nav.innerHTML = html;
  }

  function renderFeaturedBanner(f) {
    const app = data.apps.find((a) => a.id === f.id);
    return `
      <div class="featured-banner" data-app="${f.id}">
        <div class="featured-content">
          <div class="featured-label">${f.headline}</div>
          <div class="featured-title">${f.title}</div>
          <div class="featured-subtitle">${f.subtitle}</div>
          ${app ? `
          <div class="featured-app-row">
            <div class="featured-app-icon">${renderIcon(app)}</div>
            <div class="featured-app-info">
              <div class="featured-app-name">${app.name}</div>
              <div class="featured-app-sub">${app.subtitle}</div>
            </div>
            <button class="featured-get-btn" data-action="get" data-app="${app.id}">${getButtonLabel(app)}</button>
          </div>` : ""}
        </div>
      </div>`;
  }

  function renderDiscover() {
    const apps = data.apps;
    const featuredList = Array.isArray(data.featured) ? data.featured : [data.featured];
    const dots = featuredList.length > 1
      ? `<div class="carousel-dots">${featuredList.map((_, i) => `<button class="carousel-dot${i === 0 ? " active" : ""}" data-slide="${i}"></button>`).join("")}</div>`
      : "";
    return `
      <div class="carousel">
        <div class="carousel-track">${featuredList.map(renderFeaturedBanner).join("")}</div>
        ${dots}
      </div>
      <div class="section">
        <div class="section-header"><h2>Best New Apps</h2></div>
        <div class="app-list">${apps.slice(0, 6).map(appRow).join("")}</div>
      </div>
      <div class="section">
        <div class="section-header"><h2>Must-Try Picks</h2></div>
        <div class="cards-grid">${apps.slice(0, 4).map(appCard).join("")}</div>
      </div>`;
  }

  function renderCategoriesTab(selectedId = "all") {
    const cats = data.categories || [];
    const apps = selectedId === "all" ? data.apps : data.apps.filter((a) => (a.category || []).includes(selectedId));
    return `
      <div class="page-header"><h1>Categories</h1></div>
      <div class="category-chips">
        ${cats.map((c) => `<button class="category-chip${selectedId === c.id ? " active" : ""}" data-cat="${c.id}">${c.name}</button>`).join("")}
      </div>
      <div class="app-list">${apps.map(appRow).join("")}</div>`;
  }

  function renderSearchTab(query = "") {
    const q = query.trim().toLowerCase();
    const list = q
      ? data.apps.filter((a) => [a.name, a.subtitle, a.description].some((t) => (t || "").toLowerCase().includes(q)))
      : data.apps.slice(0, 8);
    return `
      <div class="page-header"><h1>Search</h1></div>
      <input class="inline-search" id="inlineSearchInput" type="search" value="${query}" placeholder="Search apps, tools, or games...">
      <div class="app-list">${list.map(appRow).join("")}</div>`;
  }

  function renderSavedTab() {
    const savedIds = getSavedIds();
    const apps = data.apps.filter((a) => savedIds.includes(a.id));
    if (!apps.length) {
      return `<div class="empty-state"><div class="empty-state-icon">🔖</div><h3>No saved apps yet</h3><p>Open any app detail page and tap Save.</p></div>`;
    }
    return `<div class="page-header"><h1>Saved</h1></div><div class="app-list">${apps.map(appRow).join("")}</div>`;
  }

  function renderAppDetail(appId) {
    const app = data.apps.find((a) => a.id === appId);
    if (!app) return `<div class="empty-state"><h3>App not found</h3></div>`;
    const isSaved = getSavedIds().includes(app.id);
    return `
      <div class="app-detail">
        <div class="app-detail-header">
          <div class="app-detail-icon">${renderIcon(app)}</div>
          <div style="flex:1;min-width:0">
            <div class="app-detail-title">${app.name}</div>
            <div class="app-detail-subtitle">${app.subtitle}</div>
            <div class="app-detail-actions">
              <button class="app-detail-get-btn" data-action="get" data-app="${app.id}">${getButtonLabel(app)}</button>
              <button class="get-btn" data-action="save" data-app="${app.id}">${isSaved ? "Saved" : "Save"}</button>
              <a href="${app.github}" target="_blank" rel="noopener" class="github-link">${icons.github} GitHub</a>
            </div>
          </div>
        </div>
        <div class="app-detail-stats">
          ${app.stars !== undefined ? `<div><div class="stat-value">${formatNumber(app.stars)}</div><div class="stat-label">Stars</div></div>` : ""}
          <div><div class="stat-value">${app.price}</div><div class="stat-label">Price</div></div>
          <div><div class="stat-value">${app.platform}</div><div class="stat-label">Platform</div></div>
          <div><div class="stat-value">${app.language}</div><div class="stat-label">Language</div></div>
        </div>
        ${app.screenshots && app.screenshots.length ? `<div class="detail-section"><h3>Preview</h3><div class="screenshots-scroll">${app.screenshots.map((s) => `<img class="screenshot-img" src="${s}" alt="${app.name}" loading="lazy">`).join("")}</div></div>` : ""}
        <div class="detail-section"><h3>Description</h3><p>${app.longDescription || app.description}</p></div>
        ${app.features && app.features.length ? `<div class="detail-section"><h3>Features</h3><ul class="features-list">${app.features.map((f) => `<li>${f}</li>`).join("")}</ul></div>` : ""}
        ${(app.brew || app.installCommand) ? `<div class="detail-section"><div class="brew-section"><div class="brew-section-title">Install Command</div><div class="brew-command" data-copy="${app.brew || app.installCommand}">$ ${app.brew || app.installCommand}</div></div></div>` : ""}
      </div>`;
  }

  function showProfileModal() {
    const overlay = $("#modalOverlay");
    const modal = $("#modal");
    const profile = getProfile();
    const savedApps = data.apps.filter((a) => getSavedIds().includes(a.id));

    modal.innerHTML = `
      <button class="modal-close" data-action="close-modal">✕</button>
      <h3>Profile</h3>
      <p>Saved locally on this device for your APK / GitHub Pages catalog.</p>
      <input class="modal-input" id="profileNameInput" value="${profile.name}" placeholder="Display name">
      <input class="modal-input" id="profileHandleInput" value="${profile.handle}" placeholder="@handle">
      <div class="brew-section-title">Saved Apps (${savedApps.length})</div>
      <div class="saved-chip-list">
        ${savedApps.length ? savedApps.map((a) => `<span class="saved-chip" data-open-saved="${a.id}">${a.name}</span>`).join("") : `<span class="topbar-title" style="font-size:12px;color:var(--text-tertiary)">None yet</span>`}
      </div>
      <div class="modal-actions">
        <button class="btn-primary" id="saveProfileBtn">Save Profile</button>
        <button class="btn-secondary" data-action="close-modal">Close</button>
      </div>
    `;

    overlay.style.display = "flex";
    requestAnimationFrame(() => overlay.classList.add("visible"));

    $("#saveProfileBtn").onclick = () => {
      setProfile({
        name: ($("#profileNameInput").value || "Member").trim(),
        handle: ($("#profileHandleInput").value || "@user").trim(),
      });
      showToast();
      closeModal();
    };

    $$("[data-open-saved]", modal).forEach((chip) => {
      chip.onclick = () => {
        closeModal();
        navigate("discover", chip.dataset.openSaved);
      };
    });

    overlay.onclick = (e) => {
      if (e.target === overlay || e.target.closest("[data-action='close-modal']")) closeModal();
    };
  }

  function showActionModal(app) {
    const overlay = $("#modalOverlay");
    const modal = $("#modal");
    const cmd = app.brew || app.installCommand;
    const url = isPaidApp(app) ? getBuyUrl(app) : (app.downloadUrl || app.homepage || app.github);

    modal.innerHTML = `
      <button class="modal-close" data-action="close-modal">✕</button>
      <div class="modal-icon">${renderIcon(app)}</div>
      <h3>${app.name}</h3>
      <p>${app.subtitle}</p>
      ${cmd ? `<div class="modal-brew-command" data-copy="${cmd}">$ ${cmd}</div>` : ""}
      <div class="modal-actions">
        ${cmd ? `<button class="btn-primary" data-copy="${cmd}">Copy Command</button>` : ""}
        <a class="btn-secondary" href="${url}" target="_blank" rel="noopener">${isPaidApp(app) ? `Buy (${app.price})` : "Open Link"}</a>
      </div>
    `;

    overlay.style.display = "flex";
    requestAnimationFrame(() => overlay.classList.add("visible"));

    overlay.onclick = (e) => {
      if (e.target === overlay || e.target.closest("[data-action='close-modal']")) closeModal();
      const copyEl = e.target.closest("[data-copy]");
      if (copyEl) navigator.clipboard?.writeText(copyEl.dataset.copy).then(showToast);
    };
  }

  function closeModal() {
    const overlay = $("#modalOverlay");
    overlay.classList.remove("visible");
    setTimeout(() => { overlay.style.display = "none"; }, 250);
  }

  function showToast() {
    const toast = $("#brewToast");
    toast.classList.add("visible");
    setTimeout(() => toast.classList.remove("visible"), 1800);
  }

  function syncToolbar() {
    $$(".toolbar-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === currentTab));
    $("#topBarTitle").textContent = currentApp
      ? (data.apps.find((a) => a.id === currentApp)?.name || "App")
      : (data.store?.name || "Appétit");
    $("#mobileBackBtn").classList.toggle("hidden", !currentApp);
  }

  function bindCarousel() {
    const track = $(".carousel-track");
    if (!track) return;
    const slides = $$(".featured-banner", track);
    const dots = $$(".carousel-dot");
    if (slides.length <= 1) return;
    let idx = 0;
    const go = (i) => {
      idx = ((i % slides.length) + slides.length) % slides.length;
      track.style.transform = `translateX(-${idx * 100}%)`;
      dots.forEach((d, j) => d.classList.toggle("active", j === idx));
    };
    dots.forEach((d) => d.addEventListener("click", (e) => { e.stopPropagation(); go(+d.dataset.slide); }));
    carouselTimer = setInterval(() => go(idx + 1), 5000);
  }

  function bindContentEvents() {
    $$("[data-app]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-action='get']") || e.target.closest("[data-action='save']") || e.target.closest("a")) return;
        navigate(currentView, el.dataset.app);
      });
    });

    $$("[data-action='get']").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const app = data.apps.find((a) => a.id === btn.dataset.app);
        if (app) showActionModal(app);
      });
    });

    $$("[data-action='save']").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleSaved(btn.dataset.app);
        showToast();
        navigate(currentView, currentApp, true);
      });
    });

    $$("[data-copy]").forEach((el) => {
      el.addEventListener("click", () => navigator.clipboard?.writeText(el.dataset.copy).then(showToast));
    });

    $$(".category-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        $("#contentScroll").innerHTML = renderCategoriesTab(chip.dataset.cat);
        bindContentEvents();
      });
    });

    const inlineInput = $("#inlineSearchInput");
    if (inlineInput) {
      inlineInput.addEventListener("input", () => {
        const val = inlineInput.value;
        const pos = inlineInput.selectionStart;
        $("#contentScroll").innerHTML = renderSearchTab(val);
        bindContentEvents();
        const next = $("#inlineSearchInput");
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    bindCarousel();
  }

  function navigate(view, appId = null, fromHash = false) {
    if (carouselTimer) { clearInterval(carouselTimer); carouselTimer = null; }
    const scroll = $("#contentScroll");
    scroll.scrollTop = 0;

    if (view === "github") {
      window.open(data.store?.github || "https://github.com", "_blank", "noopener");
      return;
    }

    currentView = view || "discover";
    currentApp = appId || null;

    if (currentApp) {
      scroll.innerHTML = renderAppDetail(currentApp);
    } else if (currentView === "categories") {
      currentTab = "categories";
      scroll.innerHTML = renderCategoriesTab("all");
    } else if (currentView === "search") {
      currentTab = "search";
      scroll.innerHTML = renderSearchTab("");
    } else if (currentView === "saved") {
      currentTab = "saved";
      scroll.innerHTML = renderSavedTab();
    } else if (currentView === "discover") {
      currentTab = "discover";
      scroll.innerHTML = renderDiscover();
    } else {
      currentTab = "categories";
      scroll.innerHTML = renderCategoriesTab(currentView);
    }

    if (!fromHash) {
      suppressHash = true;
      location.hash = currentApp ? `#/${currentView}/${currentApp}` : `#/${currentView}`;
      suppressHash = false;
    }

    buildSidebar();
    syncToolbar();
    bindContentEvents();
  }

  async function init() {
    try {
      const resp = await fetch("apps.json?v=" + Math.floor(Date.now() / 300000));
      data = await resp.json();
    } catch {
      $("#contentScroll").innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load apps.json</h3></div>`;
      return;
    }

    syncProfileUI();

    $("#sidebarNav").addEventListener("click", (e) => {
      const item = e.target.closest(".nav-item");
      if (!item) return;
      navigate(item.dataset.view);
      $("#sidebar").classList.remove("open");
      $("#sidebarOverlay").classList.remove("open");
    });

    $("#sidebarOverlay").addEventListener("click", () => {
      $("#sidebar").classList.remove("open");
      $("#sidebarOverlay").classList.remove("open");
    });

    $("#mobileBackBtn").addEventListener("click", () => navigate(currentView));
    $("#profileBtn").addEventListener("click", showProfileModal);

    $$(".toolbar-btn").forEach((btn) => {
      btn.addEventListener("click", () => navigate(btn.dataset.tab));
    });

    const themeBtn = $("#themeToggle");
    const updateLabel = () => {
      themeBtn.querySelector(".theme-label").textContent =
        document.documentElement.getAttribute("data-theme") === "dark" ? "Light Mode" : "Dark Mode";
    };
    updateLabel();
    themeBtn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
      updateLabel();
    });

    window.addEventListener("hashchange", () => {
      if (suppressHash) return;
      const parts = location.hash.replace(/^#\/?/, "").split("/");
      navigate(parts[0] || "discover", parts[1] || null, true);
    });

    const parts = location.hash.replace(/^#\/?/, "").split("/");
    navigate(parts[0] || "discover", parts[1] || null, true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
