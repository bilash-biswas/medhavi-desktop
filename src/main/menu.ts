import {
  Menu,
  app,
  dialog,
  shell,
  type MenuItemConstructorOptions,
} from "electron";
import { GITHUB_RELEASES_URL, GITHUB_REPO_URL } from "./config";
import type { WindowManager } from "./window-manager";
import type { DesktopUpdater } from "./updater";

export function buildAppMenu(options: {
  windowManager: WindowManager;
  updater: DesktopUpdater;
  isDev: boolean;
}): void {
  const { windowManager, updater, isDev } = options;
  const isMac = process.platform === "darwin";

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: "about" as const },
              { type: "separator" as const },
              {
                label: "Check for Updates...",
                click: () => void updater.checkForUpdates(true),
              },
              { type: "separator" as const },
              { role: "hide" as const },
              { role: "hideOthers" as const },
              { role: "unhide" as const },
              { type: "separator" as const },
              {
                label: "Quit Medhavi",
                accelerator: "Cmd+Q",
                click: () => {
                  windowManager.markQuitting();
                  app.quit();
                },
              },
            ],
          },
        ]
      : []),
    {
      label: "File",
      submenu: [
        {
          label: "Export Current Page as PDF...",
          accelerator: "CmdOrCtrl+Shift+P",
          click: () => void windowManager.exportCurrentPageToPdf(),
        },
        { type: "separator" },
        {
          label: "Clear Cache & Reload",
          click: () => void windowManager.clearBrowserCache(),
        },
        { type: "separator" },
        isMac
          ? { role: "close" }
          : {
              label: "Exit",
              accelerator: "Alt+F4",
              click: () => {
                windowManager.markQuitting();
                app.quit();
              },
            },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "Study",
      submenu: [
        {
          label: "Dashboard",
          accelerator: "CmdOrCtrl+1",
          click: () => windowManager.navigateToPath("/dashboard"),
        },
        {
          label: "Question Bank",
          accelerator: "CmdOrCtrl+2",
          click: () => windowManager.navigateToPath("/question-bank"),
        },
        {
          label: "Practice Mode",
          accelerator: "CmdOrCtrl+3",
          click: () => windowManager.navigateToPath("/practice"),
        },
        {
          label: "Timed Mock Exams",
          accelerator: "CmdOrCtrl+4",
          click: () => windowManager.navigateToPath("/exams"),
        },
        {
          label: "Daily Challenge",
          accelerator: "CmdOrCtrl+5",
          click: () => windowManager.navigateToPath("/daily"),
        },
        { type: "separator" },
        {
          label: "Back",
          accelerator: "Alt+Left",
          click: () => {
            const win = windowManager.getMainWindow();
            if (win?.webContents.navigationHistory.canGoBack()) {
              win.webContents.navigationHistory.goBack();
            }
          },
        },
        {
          label: "Forward",
          accelerator: "Alt+Right",
          click: () => {
            const win = windowManager.getMainWindow();
            if (win?.webContents.navigationHistory.canGoForward()) {
              win.webContents.navigationHistory.goForward();
            }
          },
        },
      ],
    },
    {
      label: "View",
      submenu: [
        {
          label: "Reload",
          accelerator: "CmdOrCtrl+R",
          click: () => {
            if (!windowManager.isExamFocusActive()) {
              windowManager.getMainWindow()?.webContents.reload();
            }
          },
        },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        {
          label: "Increase Reading Text Size",
          accelerator: "CmdOrCtrl+Shift+=",
          click: () =>
            windowManager.setFontScale(windowManager.getFontScale() + 0.05),
        },
        {
          label: "Decrease Reading Text Size",
          accelerator: "CmdOrCtrl+Shift+-",
          click: () =>
            windowManager.setFontScale(windowManager.getFontScale() - 0.05),
        },
        {
          label: "Reset Reading Text Size (100%)",
          click: () => windowManager.setFontScale(1.0),
        },
        { type: "separator" },
        {
          label: "Toggle Fullscreen (Focus Mode)",
          accelerator: isMac ? "Ctrl+Cmd+F" : "F11",
          click: () => windowManager.toggleFullscreen(),
        },
        ...(isDev
          ? [{ type: "separator" as const }, { role: "toggleDevTools" as const }]
          : []),
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "Check for Updates...",
          click: () => void updater.checkForUpdates(true),
        },
        {
          label: "Desktop Releases (GitHub)",
          click: () => void shell.openExternal(GITHUB_RELEASES_URL),
        },
        {
          label: "Source Repository",
          click: () => void shell.openExternal(GITHUB_REPO_URL),
        },
        { type: "separator" },
        {
          label: "About Medhavi Desktop",
          click: () => {
            const win = windowManager.getMainWindow();
            const opts = {
              type: "info" as const,
              title: "About Medhavi Desktop",
              message: `মেধাবী (Medhavi) Desktop v${app.getVersion()}`,
              detail: `BCS, Bank & Govt Job Preparation Platform\nElectron ${process.versions.electron} • Chromium ${process.versions.chrome} • Node ${process.versions.node}`,
              buttons: ["OK"],
            };
            if (win && !win.isDestroyed()) {
              void dialog.showMessageBox(win, opts);
            } else {
              void dialog.showMessageBox(opts);
            }
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
