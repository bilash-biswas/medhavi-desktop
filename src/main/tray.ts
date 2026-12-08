import fs from "node:fs";
import path from "node:path";
import { Menu, Tray, app, nativeImage } from "electron";
import type { WindowManager } from "./window-manager";
import type { DesktopUpdater } from "./updater";

export class DesktopTray {
  private tray: Tray | null = null;
  private readonly assetsDir: string;
  private readonly windowManager: WindowManager;
  private readonly updater: DesktopUpdater;

  constructor(options: {
    assetsDir: string;
    windowManager: WindowManager;
    updater: DesktopUpdater;
  }) {
    this.assetsDir = options.assetsDir;
    this.windowManager = options.windowManager;
    this.updater = options.updater;
  }

  public init(): void {
    const iconCandidate = path.join(this.assetsDir, "tray-icon.png");
    const fallbackIcon = path.join(this.assetsDir, "icon.png");
    const iconFile = fs.existsSync(iconCandidate) ? iconCandidate : fallbackIcon;

    if (!fs.existsSync(iconFile)) return;

    const image = nativeImage
      .createFromPath(iconFile)
      .resize({ width: 18, height: 18 });
    this.tray = new Tray(image);
    this.tray.setToolTip("মেধাবী (Medhavi) — BCS & Govt Job Prep");

    this.tray.on("click", () => {
      this.windowManager.focusMainWindow();
    });

    this.rebuildMenu();
  }

  public rebuildMenu(): void {
    if (!this.tray) return;

    const menu = Menu.buildFromTemplate([
      {
        label: "Open Medhavi",
        click: () => this.windowManager.focusMainWindow(),
      },
      { type: "separator" },
      {
        label: "Dashboard",
        click: () => this.windowManager.navigateToPath("/dashboard"),
      },
      {
        label: "Daily Challenge",
        click: () => this.windowManager.navigateToPath("/daily"),
      },
      {
        label: "Question Bank",
        click: () => this.windowManager.navigateToPath("/question-bank"),
      },
      {
        label: "Timed Mock Exams",
        click: () => this.windowManager.navigateToPath("/exams"),
      },
      { type: "separator" },
      {
        label: "Keep Running in Tray on Close",
        type: "checkbox",
        checked: this.windowManager.getMinimizeToTray(),
        click: (menuItem) => {
          this.windowManager.setMinimizeToTray(menuItem.checked);
          this.rebuildMenu();
        },
      },
      {
        label: "Check for Updates...",
        click: () => {
          void this.updater.checkForUpdates(true);
        },
      },
      { type: "separator" },
      {
        label: "Quit Medhavi",
        click: () => {
          this.windowManager.markQuitting();
          app.quit();
        },
      },
    ]);

    this.tray.setContextMenu(menu);
  }

  public destroy(): void {
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
    }
  }
}
