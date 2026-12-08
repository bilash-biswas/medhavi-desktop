(() => {
  if (window.__MEDHAVI_DESKTOP_CHROME__) return;
  window.__MEDHAVI_DESKTOP_CHROME__ = true;

  const api = window.medhaviDesktop;
  if (!api || api.isDesktop !== true) return;

  const htmlEl = document.documentElement;
  htmlEl.classList.add("medhavi-desktop-app");

  const SCALE_STEPS = [0.85, 0.9, 0.95, 1.0, 1.05, 1.1, 1.15, 1.2, 1.25];
  let uiState = {
    fontScale: 1.0,
    isFullScreen: false,
    examFocusActive: false,
    canGoBack: false,
    canGoForward: false,
    currentPath: window.location.pathname || "/",
    version: "1.1.0",
  };
  let updateReadyVersion = null;

  // Create Shadow DOM host directly on <html> so React 19's <body> tree is never disturbed
  const host = document.createElement("div");
  host.id = "medhavi-desktop-chrome-host";
  host.style.cssText =
    "position:fixed;top:0;left:0;right:0;z-index:2147483640;pointer-events:none;";
  htmlEl.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });

  const isMac = api.platform === "darwin";
  const rightSafeInset = api.platform === "win32" ? "144px" : "14px";
  const leftSafeInset = isMac ? "78px" : "10px";

  const quickLinks = [
    { path: "/dashboard", label: "ড্যাশবোর্ড", title: "Dashboard (Ctrl+1)" },
    { path: "/question-bank", label: "প্রশ্ন ব্যাংক", title: "Question Bank (Ctrl+2)" },
    { path: "/practice", label: "অনুশীলন", title: "Practice Mode (Ctrl+3)" },
    { path: "/exams", label: "মডেল টেস্ট", title: "Timed Mock Exams (Ctrl+4)" },
    { path: "/daily", label: "ডেইলি", title: "Daily Challenge (Ctrl+5)" },
  ];

  shadow.innerHTML = `
    <style>
      :host {
        all: initial;
        font-family: "Plus Jakarta Sans", "Hind Siliguri", "Segoe UI", system-ui, sans-serif;
      }
      .bar {
        pointer-events: auto;
        height: 44px;
        width: 100%;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 0 ${rightSafeInset} 0 ${leftSafeInset};
        -webkit-app-region: drag;
        user-select: none;
        background: #090D16;
        color: #E2E8F0;
        border-bottom: 1px solid #1E2A45;
        transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.2s ease, opacity 0.2s ease;
      }
      .bar.light {
        background: #FFFFFF;
        color: #0F172A;
        border-bottom-color: #E2E8F3;
      }
      .bar.hidden-fs {
        transform: translateY(-100%);
        opacity: 0;
        pointer-events: none;
      }
      .group {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .no-drag {
        -webkit-app-region: no-drag;
      }
      .brand {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 4px 10px 4px 6px;
        border-radius: 10px;
        font-weight: 700;
        font-size: 13px;
        letter-spacing: -0.01em;
      }
      .brand-mark {
        width: 24px;
        height: 24px;
        border-radius: 7px;
        background: linear-gradient(135deg, #6366F1, #4F46E5);
        color: #FFFFFF;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 3px 10px rgba(99, 102, 241, 0.45);
        flex-shrink: 0;
      }
      .brand-tag {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        padding: 2px 6px;
        border-radius: 6px;
        background: rgba(99, 102, 241, 0.18);
        color: #A5B4FC;
      }
      .bar.light .brand-tag {
        background: #EEF2FF;
        color: #4F46E5;
      }
      .icon-btn {
        appearance: none;
        border: 1px solid transparent;
        background: transparent;
        color: inherit;
        width: 29px;
        height: 29px;
        border-radius: 8px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        opacity: 0.85;
        transition: background-color 0.14s ease, opacity 0.14s ease, border-color 0.14s ease;
      }
      .icon-btn:hover:not(:disabled) {
        opacity: 1;
        background: rgba(148, 163, 184, 0.16);
      }
      .icon-btn:disabled {
        opacity: 0.28;
        cursor: default;
      }
      .divider {
        width: 1px;
        height: 18px;
        background: rgba(148, 163, 184, 0.22);
        margin: 0 2px;
      }
      .dock {
        display: flex;
        align-items: center;
        gap: 3px;
        padding: 3px;
        border-radius: 11px;
        background: rgba(148, 163, 184, 0.1);
        border: 1px solid rgba(148, 163, 184, 0.14);
      }
      .bar.light .dock {
        background: #F1F5FA;
        border-color: #E2E8F3;
      }
      .dock-btn {
        appearance: none;
        border: none;
        background: transparent;
        color: #94A3B8;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        padding: 4px 11px;
        border-radius: 8px;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.15s ease;
      }
      .bar.light .dock-btn {
        color: #475569;
      }
      .dock-btn:hover {
        color: #F8FAFC;
        background: rgba(99, 102, 241, 0.14);
      }
      .bar.light .dock-btn:hover {
        color: #1E293B;
        background: rgba(79, 70, 229, 0.08);
      }
      .dock-btn.active {
        background: linear-gradient(135deg, #6366F1, #4F46E5);
        color: #FFFFFF !important;
        box-shadow: 0 2px 8px rgba(79, 70, 229, 0.4);
      }
      .scale-pill {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 2px 4px;
        border-radius: 9px;
        background: rgba(148, 163, 184, 0.1);
        border: 1px solid rgba(148, 163, 184, 0.14);
      }
      .bar.light .scale-pill {
        background: #F1F5FA;
        border-color: #E2E8F3;
      }
      .scale-btn {
        appearance: none;
        border: none;
        background: transparent;
        color: inherit;
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 700;
        padding: 3px 6px;
        border-radius: 6px;
        cursor: pointer;
        opacity: 0.85;
      }
      .scale-btn:hover {
        opacity: 1;
        background: rgba(99, 102, 241, 0.18);
      }
      .scale-val {
        font-size: 11px;
        font-weight: 700;
        min-width: 34px;
        text-align: center;
        opacity: 0.9;
        font-variant-numeric: tabular-nums;
      }
      .action-pill {
        appearance: none;
        border: 1px solid rgba(148, 163, 184, 0.18);
        background: rgba(148, 163, 184, 0.1);
        color: inherit;
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 600;
        padding: 5px 10px;
        border-radius: 8px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .bar.light .action-pill {
        background: #F1F5FA;
        border-color: #E2E8F3;
      }
      .action-pill:hover {
        border-color: rgba(99, 102, 241, 0.5);
        background: rgba(99, 102, 241, 0.16);
      }
      .update-pill {
        display: none;
        appearance: none;
        border: 1px solid rgba(16, 185, 129, 0.45);
        background: rgba(16, 185, 129, 0.18);
        color: #34D399;
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 8px;
        cursor: pointer;
      }
      .bar.light .update-pill {
        color: #047857;
        background: #ECFDF5;
      }
      .update-pill.visible {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      @media (max-width: 1080px) {
        .dock { display: none; }
      }
      @media (max-width: 780px) {
        .brand-tag, .pdf-label { display: none; }
      }
    </style>

    <div class="bar" id="titlebar">
      <div class="group">
        <button class="icon-btn no-drag" id="btn-menu" title="Menu">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        <div class="brand">
          <span class="brand-mark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
          </span>
          <span>মেধাবী</span>
          <span class="brand-tag" id="ver-badge">Desktop</span>
        </div>
        <span class="divider"></span>
        <button class="icon-btn no-drag" id="btn-back" title="Back (Alt+Left)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <button class="icon-btn no-drag" id="btn-forward" title="Forward (Alt+Right)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
        <button class="icon-btn no-drag" id="btn-reload" title="Reload (Ctrl+R)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
        </button>
      </div>

      <div class="dock no-drag" id="study-dock">
        ${quickLinks
          .map(
            (item) =>
              `<button class="dock-btn" data-path="${item.path}" title="${item.title}">${item.label}</button>`
          )
          .join("")}
      </div>

      <div class="group no-drag">
        <button class="update-pill" id="btn-update" title="Install Downloaded Update">Update Ready</button>

        <div class="scale-pill" title="Reading Text Size">
          <button class="scale-btn" id="btn-scale-down" title="Decrease text size">A-</button>
          <span class="scale-val" id="scale-label">100%</span>
          <button class="scale-btn" id="btn-scale-up" title="Increase text size">A+</button>
        </div>

        <button class="action-pill" id="btn-pdf" title="Export Page as PDF (Ctrl+Shift+P)">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span class="pdf-label">PDF</span>
        </button>

        <button class="icon-btn" id="btn-fs" title="Toggle Focus Fullscreen (F11)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
        </button>
      </div>
    </div>
  `;

  const barEl = shadow.getElementById("titlebar");
  const backBtn = shadow.getElementById("btn-back");
  const forwardBtn = shadow.getElementById("btn-forward");
  const reloadBtn = shadow.getElementById("btn-reload");
  const menuBtn = shadow.getElementById("btn-menu");
  const scaleDownBtn = shadow.getElementById("btn-scale-down");
  const scaleUpBtn = shadow.getElementById("btn-scale-up");
  const scaleLabel = shadow.getElementById("scale-label");
  const pdfBtn = shadow.getElementById("btn-pdf");
  const fsBtn = shadow.getElementById("btn-fs");
  const updateBtn = shadow.getElementById("btn-update");
  const verBadge = shadow.getElementById("ver-badge");
  const dockButtons = Array.from(shadow.querySelectorAll(".dock-btn"));

  function applyThemeSync() {
    const isDark = htmlEl.classList.contains("dark");
    if (barEl) {
      barEl.classList.toggle("light", !isDark);
    }
    void api.syncTheme(isDark);
  }

  function renderUiState() {
    htmlEl.style.setProperty("--medhavi-scale", String(uiState.fontScale));
    htmlEl.classList.toggle("medhavi-fullscreen", Boolean(uiState.isFullScreen));

    if (barEl) {
      barEl.classList.toggle("hidden-fs", Boolean(uiState.isFullScreen));
    }
    if (backBtn) backBtn.disabled = !uiState.canGoBack;
    if (forwardBtn) forwardBtn.disabled = !uiState.canGoForward;
    if (reloadBtn) reloadBtn.disabled = Boolean(uiState.examFocusActive);
    if (scaleLabel) {
      scaleLabel.textContent = `${Math.round(uiState.fontScale * 100)}%`;
    }
    if (verBadge && uiState.version) {
      verBadge.textContent = `v${uiState.version}`;
    }

    const activePath = window.location.pathname || uiState.currentPath || "/";
    for (const btn of dockButtons) {
      const target = btn.getAttribute("data-path") || "";
      const isMatch =
        activePath === target ||
        (target !== "/dashboard" && activePath.startsWith(target));
      btn.classList.toggle("active", isMatch);
    }

    if (updateBtn) {
      if (updateReadyVersion) {
        updateBtn.textContent = `Update v${updateReadyVersion}`;
        updateBtn.classList.add("visible");
      } else {
        updateBtn.classList.remove("visible");
      }
    }
  }

  function stepFontScale(direction) {
    const current = uiState.fontScale;
    let nearestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < SCALE_STEPS.length; i++) {
      const diff = Math.abs(SCALE_STEPS[i] - current);
      if (diff < bestDiff) {
        bestDiff = diff;
        nearestIdx = i;
      }
    }
    const nextIdx = Math.min(
      SCALE_STEPS.length - 1,
      Math.max(0, nearestIdx + direction)
    );
    const nextScale = SCALE_STEPS[nextIdx];
    uiState = { ...uiState, fontScale: nextScale };
    renderUiState();
    void api.setFontScale(nextScale).then((confirmed) => {
      uiState = confirmed;
      renderUiState();
    });
  }

  menuBtn?.addEventListener("click", () => void api.openAppMenu());
  backBtn?.addEventListener("click", () => void api.navigate({ type: "back" }));
  forwardBtn?.addEventListener("click", () => void api.navigate({ type: "forward" }));
  reloadBtn?.addEventListener("click", () => void api.navigate({ type: "reload" }));
  scaleDownBtn?.addEventListener("click", () => stepFontScale(-1));
  scaleUpBtn?.addEventListener("click", () => stepFontScale(1));
  scaleLabel?.addEventListener("click", () => {
    uiState = { ...uiState, fontScale: 1.0 };
    renderUiState();
    void api.setFontScale(1.0);
  });
  pdfBtn?.addEventListener("click", () => void api.exportPdf());
  fsBtn?.addEventListener("click", () => void api.toggleFullscreen());
  updateBtn?.addEventListener("click", () => void api.installUpdate());

  for (const btn of dockButtons) {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-path");
      if (target) {
        void api.navigate({ type: "path", path: target });
      }
    });
  }

  // Watch dark/light mode toggles on <html>
  const themeObserver = new MutationObserver(() => applyThemeSync());
  themeObserver.observe(htmlEl, {
    attributes: true,
    attributeFilter: ["class"],
  });

  // Subscribe to Main Process UI & Updater broadcasts
  api.onUiStateChanged((nextState) => {
    uiState = nextState;
    renderUiState();
  });

  api.onUpdateStatus((payload) => {
    if (payload.status === "downloaded" && payload.version) {
      updateReadyVersion = payload.version;
      renderUiState();
    }
  });

  // Initial sync
  applyThemeSync();
  void api.getUiState().then((initial) => {
    uiState = initial;
    renderUiState();
  });
})();
