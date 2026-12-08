import fs from "node:fs";
import path from "node:path";
import {
  app,
  BrowserWindow,
  dialog,
  Menu,
  nativeImage,
  screen,
  shell,
} from "electron";
import { APP_TITLE, type DesktopAppConfig } from "./config";
import {
  isAllowedPermission,
  isSafeExternalUrl,
  isTrustedAppNavigation,
  isTrustedOrigin,
} from "./security";
import {
  clampFontScale,
  clampWindowBounds,
  MIN_WINDOW_HEIGHT,
  MIN_WINDOW_WIDTH,
  readDesktopState,
  writeDesktopState,
  type DesktopState,
} from "./state-store";
import {
  IPC_CHANNELS,
  type DesktopNavigateAction,
  type DesktopUiState,
  type ExportPdfResult,
} from "../shared/ipc-types";

export const TITLEBAR_HEIGHT = 44;

export const TITLEBAR_THEMES = {
  dark: {
    color: "#090D16",
    symbolColor: "#CBD5E1",
  },
  light: {
    color: "#FFFFFF",
    symbolColor: "#334155",
  },
} as const;

export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private splashWindow: BrowserWindow | null = null;
  private readonly config: DesktopAppConfig;
  private readonly rendererDir: string;
  private readonly preloadPath: string;
  private readonly stateFilePath: string;
  private readonly iconPath: string;
  private state: DesktopState;
  private examFocusActive = false;
  private activeExamTitle = "";
  private isQuitting = false;
  private saveBoundsTimer: NodeJS.Timeout | null = null;
  private lastKnownUrl: string;
  private cachedThemeCss: string | null = null;
  private cachedChromeScript: string | null = null;
  private onExamFocusChanged?: (active: boolean) => void;

  constructor(options: {
    config: DesktopAppConfig;
    rendererDir: string;
    preloadPath: string;
    assetsDir: string;
    onExamFocusChanged?: (active: boolean) => void;
  }) {
    this.config = options.config;
    this.rendererDir = options.rendererDir;
    this.preloadPath = options.preloadPath;
    this.stateFilePath = path.join(app.getPath("userData"), "desktop-state.json");
    this.iconPath = path.join(
      options.assetsDir,
      process.platform === "win32" ? "icon.ico" : "icon.png"
    );
    this.state = readDesktopState(this.stateFilePath);
    this.lastKnownUrl = options.config.targetUrl;
    this.onExamFocusChanged = options.onExamFocusChanged;
  }

  public getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  public getRendererDir(): string {
    return this.rendererDir;
  }

  public isExamFocusActive(): boolean {
    return this.examFocusActive;
  }

  public getMinimizeToTray(): boolean {
    return this.state.minimizeToTray;
  }

  public setMinimizeToTray(enabled: boolean): void {
    this.state.minimizeToTray = enabled;
    writeDesktopState(this.stateFilePath, this.state);
  }

  public getFontScale(): number {
    return this.state.fontScale;
  }

  public setFontScale(nextScale: number): DesktopUiState {
    this.state.fontScale = clampFontScale(nextScale);
    writeDesktopState(this.stateFilePath, this.state);
    this.broadcastUiState();
    return this.getUiState();
  }

  public getUiState(): DesktopUiState {
    const win = this.mainWindow;
    let currentPath = "/";
    if (win && !win.isDestroyed()) {
      try {
        const parsed = new URL(win.webContents.getURL());
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          currentPath = parsed.pathname || "/";
        }
      } catch {
        // keep default
      }
    }

    return {
      fontScale: this.state.fontScale,
      isFullScreen: Boolean(win && !win.isDestroyed() && win.isFullScreen()),
      examFocusActive: this.examFocusActive,
      canGoBack: Boolean(
        win && !win.isDestroyed() && win.webContents.navigationHistory.canGoBack()
      ),
      canGoForward: Boolean(
        win && !win.isDestroyed() && win.webContents.navigationHistory.canGoForward()
      ),
      currentPath,
      version: app.getVersion(),
    };
  }

  public broadcastUiState(): void {
    const win = this.mainWindow;
    if (!win || win.isDestroyed()) return;
    win.webContents.send(IPC_CHANNELS.UI_STATE_CHANGED, this.getUiState());
  }

  public syncNativeTitlebarTheme(isDark: boolean): void {
    const win = this.mainWindow;
    if (!win || win.isDestroyed()) return;
    const palette = isDark ? TITLEBAR_THEMES.dark : TITLEBAR_THEMES.light;
    win.setBackgroundColor(palette.color);
    if (process.platform === "win32" && typeof win.setTitleBarOverlay === "function") {
      try {
        win.setTitleBarOverlay({
          color: palette.color,
          symbolColor: palette.symbolColor,
          height: TITLEBAR_HEIGHT,
        });
      } catch {
        // Ignore on unsupported OS builds
      }
    }
  }

  public markQuitting(): void {
    this.isQuitting = true;
  }

  public createWindows(): BrowserWindow {
    this.createSplashWindow();
    const win = this.createMainWindow();
    this.configureSessionPermissions(win);
    void this.loadAppUrl(this.config.targetUrl);
    return win;
  }

  private loadDesktopCss(): string {
    if (this.cachedThemeCss === null) {
      const cssPath = path.join(this.rendererDir, "desktop-theme.css");
      this.cachedThemeCss = fs.existsSync(cssPath)
        ? fs.readFileSync(cssPath, "utf8")
        : "";
    }
    return this.cachedThemeCss;
  }

  private loadDesktopChromeScript(): string {
    if (this.cachedChromeScript === null) {
      const scriptPath = path.join(this.rendererDir, "desktop-chrome.js");
      this.cachedChromeScript = fs.existsSync(scriptPath)
        ? fs.readFileSync(scriptPath, "utf8")
        : "";
    }
    return this.cachedChromeScript;
  }

  private async applyDesktopDesignSystem(win: BrowserWindow): Promise<void> {
    if (win.isDestroyed()) return;
    const url = win.webContents.getURL();
    if (!isTrustedOrigin(url, this.config.trustedOrigins)) return;

    const css = this.loadDesktopCss();
    if (css) {
      await win.webContents.insertCSS(css, { cssOrigin: "author" }).catch(() => {});
    }

    const script = this.loadDesktopChromeScript();
    if (script) {
      await win.webContents.executeJavaScript(script, true).catch(() => {});
    }

    this.broadcastUiState();
  }

  private createSplashWindow(): void {
    this.splashWindow = new BrowserWindow({
      width: 460,
      height: 320,
      frame: false,
      resizable: false,
      movable: true,
      center: true,
      show: true,
      backgroundColor: "#090D16",
      skipTaskbar: false,
      icon: this.loadAppIcon(),
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    const splashFile = path.join(this.rendererDir, "splash.html");
    void this.splashWindow.loadFile(splashFile);
    this.splashWindow.on("closed", () => {
      this.splashWindow = null;
    });
  }

  private createMainWindow(): BrowserWindow {
    const displays = screen.getAllDisplays().map((d) => d.workArea);
    const bounds = clampWindowBounds(this.state.windowBounds, displays);
    const useHiddenTitlebar =
      process.platform === "win32" || process.platform === "darwin";

    const win = new BrowserWindow({
      title: APP_TITLE,
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      minWidth: MIN_WINDOW_WIDTH,
      minHeight: MIN_WINDOW_HEIGHT,
      show: false,
      backgroundColor: TITLEBAR_THEMES.dark.color,
      autoHideMenuBar: true,
      ...(useHiddenTitlebar
        ? {
            titleBarStyle: "hidden" as const,
            ...(process.platform === "win32"
              ? {
                  titleBarOverlay: {
                    color: TITLEBAR_THEMES.dark.color,
                    symbolColor: TITLEBAR_THEMES.dark.symbolColor,
                    height: TITLEBAR_HEIGHT,
                  },
                }
              : {}),
          }
        : {}),
      icon: this.loadAppIcon(),
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false,
        spellcheck: true,
      },
    });

    this.mainWindow = win;

    if (bounds.isMaximized) {
      win.maximize();
    }

    const revealMainWindow = () => {
      if (this.splashWindow && !this.splashWindow.isDestroyed()) {
        this.splashWindow.close();
      }
      if (!win.isDestroyed() && !win.isVisible()) {
        win.show();
      }
    };

    win.once("ready-to-show", revealMainWindow);
    const revealFallback = setTimeout(revealMainWindow, 6000);
    win.once("show", () => clearTimeout(revealFallback));

    // Inject Scholarly Indigo & Obsidian Desktop Design System on every document load
    win.webContents.on("dom-ready", () => {
      void this.applyDesktopDesignSystem(win);
    });

    win.webContents.on("did-navigate-in-page", () => {
      this.broadcastUiState();
    });

    win.on("enter-full-screen", () => this.broadcastUiState());
    win.on("leave-full-screen", () => this.broadcastUiState());

    // Persist window bounds safely
    const scheduleSave = () => {
      if (this.saveBoundsTimer) clearTimeout(this.saveBoundsTimer);
      this.saveBoundsTimer = setTimeout(() => {
        if (!win.isDestroyed() && !win.isFullScreen()) {
          const isMaximized = win.isMaximized();
          const currentBounds = isMaximized
            ? win.getNormalBounds()
            : win.getBounds();
          this.state.windowBounds = {
            width: currentBounds.width,
            height: currentBounds.height,
            x: currentBounds.x,
            y: currentBounds.y,
            isMaximized,
          };
          writeDesktopState(this.stateFilePath, this.state);
        }
      }, 400);
    };

    win.on("resize", scheduleSave);
    win.on("move", scheduleSave);
    win.on("maximize", scheduleSave);
    win.on("unmaximize", scheduleSave);

    // Navigation & popup hardening
    win.webContents.on("will-navigate", (event, targetUrl) => {
      if (
        !isTrustedAppNavigation(
          targetUrl,
          this.config.trustedOrigins,
          this.rendererDir
        )
      ) {
        event.preventDefault();
        if (isSafeExternalUrl(targetUrl)) {
          void shell.openExternal(targetUrl);
        }
      }
    });

    win.webContents.setWindowOpenHandler(({ url }) => {
      if (isSafeExternalUrl(url)) {
        void shell.openExternal(url);
      }
      return { action: "deny" };
    });

    // Track last successful Medhavi URL for seamless offline retry
    win.webContents.on("did-navigate", (_event, url) => {
      if (
        isTrustedAppNavigation(url, this.config.trustedOrigins, this.rendererDir) &&
        !url.startsWith("file:")
      ) {
        this.lastKnownUrl = url;
      }
      this.broadcastUiState();
    });

    // Offline fallback on main-frame load failure
    win.webContents.on(
      "did-fail-load",
      (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
        if (!isMainFrame || errorCode === -3) return;
        if (validatedURL.startsWith("file:")) return;
        revealMainWindow();
        const offlineFile = path.join(this.rendererDir, "offline.html");
        void win.loadFile(offlineFile);
      }
    );

    // Guard accidental reloads during an active timed exam
    win.webContents.on("before-input-event", (event, input) => {
      if (!this.examFocusActive || input.type !== "keyDown") return;
      const key = input.key.toLowerCase();
      const isReload =
        key === "f5" || ((input.control || input.meta) && key === "r");
      if (isReload) {
        event.preventDefault();
      }
    });

    // Guard close during active timed exam or minimize-to-tray
    win.on("close", (event) => {
      if (this.examFocusActive) {
        event.preventDefault();
        const result = dialog.showMessageBoxSync(win, {
          type: "warning",
          title: "Active Timed Exam — Medhavi",
          message: "আপনার মডেল টেস্ট এখনো চলছে!",
          detail: this.activeExamTitle
            ? `"${this.activeExamTitle}" সাবমিট না করে বের হলে অসাবমিট করা উত্তর হারিয়ে যেতে পারে। আপনি কি নিশ্চিত?`
            : "সাবমিট না করে অ্যাপ বন্ধ করলে অসাবমিট করা উত্তর হারিয়ে যেতে পারে। আপনি কি নিশ্চিত?",
          buttons: ["Continue Exam", "Close Anyway"],
          defaultId: 0,
          cancelId: 0,
        });
        if (result === 1) {
          this.examFocusActive = false;
          this.activeExamTitle = "";
          if (win.isFullScreen()) {
            win.setFullScreen(false);
          }
          this.isQuitting = true;
          win.close();
        }
        return;
      }

      if (this.state.minimizeToTray && !this.isQuitting) {
        event.preventDefault();
        win.hide();
      }
    });

    win.on("closed", () => {
      this.mainWindow = null;
      this.examFocusActive = false;
    });

    return win;
  }

  private configureSessionPermissions(win: BrowserWindow): void {
    win.webContents.session.setPermissionRequestHandler(
      (webContents, permission, callback) => {
        const origin = webContents.getURL();
        callback(
          isAllowedPermission(permission, origin, this.config.trustedOrigins)
        );
      }
    );
  }

  private loadAppIcon() {
    try {
      if (fs.existsSync(this.iconPath)) {
        return nativeImage.createFromPath(this.iconPath);
      }
    } catch {
      // Fallback to default icon
    }
    return undefined;
  }

  public async loadAppUrl(url: string): Promise<void> {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    await this.mainWindow.loadURL(url);
  }

  public async retryLastUrl(): Promise<void> {
    await this.loadAppUrl(this.lastKnownUrl || this.config.targetUrl);
  }

  public navigateToPath(routePath: string): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    const cleanPath = routePath.startsWith("/") ? routePath : `/${routePath}`;
    this.focusMainWindow();
    void this.mainWindow.loadURL(`${this.config.baseOrigin}${cleanPath}`);
  }

  public handleNavigateAction(action: DesktopNavigateAction): void {
    const win = this.mainWindow;
    if (!win || win.isDestroyed()) return;

    switch (action.type) {
      case "back":
        if (win.webContents.navigationHistory.canGoBack()) {
          win.webContents.navigationHistory.goBack();
        }
        break;
      case "forward":
        if (win.webContents.navigationHistory.canGoForward()) {
          win.webContents.navigationHistory.goForward();
        }
        break;
      case "reload":
        if (!this.examFocusActive) {
          win.webContents.reload();
        }
        break;
      case "path":
        if (
          typeof action.path === "string" &&
          action.path.startsWith("/") &&
          !action.path.startsWith("//")
        ) {
          this.navigateToPath(action.path);
        }
        break;
    }
  }

  public popupAppMenu(): void {
    const win = this.mainWindow;
    if (!win || win.isDestroyed()) return;
    const appMenu = Menu.getApplicationMenu();
    if (appMenu) {
      appMenu.popup({ window: win, x: 14, y: TITLEBAR_HEIGHT });
    }
  }

  public focusMainWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    if (this.mainWindow.isMinimized()) {
      this.mainWindow.restore();
    }
    if (!this.mainWindow.isVisible()) {
      this.mainWindow.show();
    }
    this.mainWindow.focus();
  }

  public setExamFocusMode(active: boolean, examTitle?: string): boolean {
    this.examFocusActive = Boolean(active);
    this.activeExamTitle = active ? (examTitle || "").slice(0, 120) : "";

    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.setFullScreen(this.examFocusActive);
    }

    this.onExamFocusChanged?.(this.examFocusActive);
    this.broadcastUiState();
    return this.examFocusActive;
  }

  public toggleFullscreen(): boolean {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return false;
    const next = !this.mainWindow.isFullScreen();
    this.mainWindow.setFullScreen(next);
    this.broadcastUiState();
    return next;
  }

  public async exportCurrentPageToPdf(
    suggestedFileName?: string
  ): Promise<ExportPdfResult> {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      return { saved: false, error: "Main window is not available." };
    }

    const safeBaseName = (
      suggestedFileName ||
      `Medhavi-Report-${new Date().toISOString().slice(0, 10)}.pdf`
    )
      .replace(/[<>:"/\\|?*]+/g, "-")
      .replace(/\.pdf$/i, "");

    const defaultPath = path.join(
      app.getPath("documents"),
      `${safeBaseName}.pdf`
    );

    const { canceled, filePath } = await dialog.showSaveDialog(this.mainWindow, {
      title: "Save Medhavi PDF",
      defaultPath,
      filters: [{ name: "PDF Document", extensions: ["pdf"] }],
    });

    if (canceled || !filePath) {
      return { saved: false, cancelled: true };
    }

    try {
      const pdfBuffer = await this.mainWindow.webContents.printToPDF({
        printBackground: true,
        pageSize: "A4",
        preferCSSPageSize: false,
      });
      fs.writeFileSync(filePath, pdfBuffer);
      return { saved: true, filePath };
    } catch (err) {
      return {
        saved: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  public async clearBrowserCache(): Promise<void> {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    await this.mainWindow.webContents.session.clearCache();
    this.mainWindow.webContents.reloadIgnoringCache();
  }
}
