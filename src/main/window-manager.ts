import fs from "node:fs";
import path from "node:path";
import {
  app,
  BrowserWindow,
  dialog,
  screen,
  shell,
  nativeImage,
} from "electron";
import { APP_TITLE, type DesktopAppConfig } from "./config";
import {
  isAllowedPermission,
  isSafeExternalUrl,
  isTrustedAppNavigation,
} from "./security";
import {
  clampWindowBounds,
  MIN_WINDOW_HEIGHT,
  MIN_WINDOW_WIDTH,
  readDesktopState,
  writeDesktopState,
  type DesktopState,
} from "./state-store";
import type { ExportPdfResult } from "../shared/ipc-types";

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

  private createSplashWindow(): void {
    this.splashWindow = new BrowserWindow({
      width: 420,
      height: 300,
      frame: false,
      resizable: false,
      movable: true,
      center: true,
      show: true,
      backgroundColor: "#0F172A",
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

    const win = new BrowserWindow({
      title: APP_TITLE,
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      minWidth: MIN_WINDOW_WIDTH,
      minHeight: MIN_WINDOW_HEIGHT,
      show: false,
      backgroundColor: "#0F172A",
      autoHideMenuBar: false,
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

    // Fallback reveal so slow connections still transition cleanly
    const revealFallback = setTimeout(revealMainWindow, 6000);
    win.once("show", () => clearTimeout(revealFallback));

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
    });

    // Offline fallback on main-frame load failure
    win.webContents.on(
      "did-fail-load",
      (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
        // -3 = ERR_ABORTED (normal redirect or cancellation)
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
    return this.examFocusActive;
  }

  public toggleFullscreen(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    this.mainWindow.setFullScreen(!this.mainWindow.isFullScreen());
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
