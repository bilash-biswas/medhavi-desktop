import path from "node:path";
import { app } from "electron";
import { APP_ID, resolveDesktopConfig } from "./config";
import { DesktopGoogleAuthService } from "./google-auth";
import { registerIpcHandlers } from "./ipc-handlers";
import { buildAppMenu } from "./menu";
import { DesktopTray } from "./tray";
import { DesktopUpdater } from "./updater";
import { WindowManager } from "./window-manager";

// Set Windows AppUserModelId for crisp notifications & taskbar grouping
if (process.platform === "win32") {
  app.setAppUserModelId(APP_ID);
}

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
}

const config = resolveDesktopConfig(app.isPackaged);
const googleAuth = new DesktopGoogleAuthService();

let windowManager: WindowManager | null = null;
let tray: DesktopTray | null = null;
let updater: DesktopUpdater | null = null;

app.on("second-instance", () => {
  windowManager?.focusMainWindow();
});

app.whenReady().then(() => {
  const rendererDir = path.join(__dirname, "../renderer");
  const preloadPath = path.join(__dirname, "../preload/index.js");
  const assetsDir = path.join(__dirname, "../../assets");

  windowManager = new WindowManager({
    config,
    rendererDir,
    preloadPath,
    assetsDir,
    onExamFocusChanged: (active) => {
      if (!active) {
        updater?.notifyPendingUpdateIfReady();
      }
    },
  });

  updater = new DesktopUpdater({
    getWindow: () => windowManager?.getMainWindow() ?? null,
    isExamFocusActive: () => windowManager?.isExamFocusActive() ?? false,
  });

  registerIpcHandlers({
    config,
    windowManager,
    googleAuth,
    updater,
  });

  buildAppMenu({
    windowManager,
    updater,
    isDev: config.isDev,
  });

  windowManager.createWindows();

  tray = new DesktopTray({
    assetsDir,
    windowManager,
    updater,
  });
  tray.init();

  updater.init();

  app.on("activate", () => {
    if (!windowManager?.getMainWindow()) {
      windowManager?.createWindows();
    } else {
      windowManager?.focusMainWindow();
    }
  });
});

app.on("before-quit", () => {
  googleAuth.cancelActive("Application is closing.");
  windowManager?.markQuitting();
  tray?.destroy();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
