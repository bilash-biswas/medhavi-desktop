import { app, dialog, type BrowserWindow } from "electron";
import { autoUpdater } from "electron-updater";
import {
  IPC_CHANNELS,
  type UpdateStatusPayload,
  type UpdateStatusState,
} from "../shared/ipc-types";

export interface UpdaterControllerOptions {
  getWindow: () => BrowserWindow | null;
  isExamFocusActive: () => boolean;
}

export class DesktopUpdater {
  private readonly getWindow: () => BrowserWindow | null;
  private readonly isExamFocusActive: () => boolean;
  private initialized = false;
  private currentStatus: UpdateStatusState = "idle";
  private downloadedVersion: string | null = null;
  private manualCheckRequested = false;

  constructor(options: UpdaterControllerOptions) {
    this.getWindow = options.getWindow;
    this.isExamFocusActive = options.isExamFocusActive;
  }

  public init(): void {
    if (this.initialized || !app.isPackaged) return;
    this.initialized = true;

    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on("checking-for-update", () => {
      this.emit({ status: "checking" });
    });

    autoUpdater.on("update-available", (info) => {
      this.emit({
        status: "available",
        version: info.version,
        message: `New version v${info.version} is downloading in the background.`,
      });
    });

    autoUpdater.on("update-not-available", (info) => {
      this.emit({
        status: "not-available",
        version: info.version,
        message: "You are running the latest version of Medhavi Desktop.",
      });
      if (this.manualCheckRequested) {
        this.manualCheckRequested = false;
        const win = this.getWindow();
        if (win && !win.isDestroyed()) {
          void dialog.showMessageBox(win, {
            type: "info",
            title: "Medhavi Desktop Updates",
            message: "আপনার অ্যাপটি সম্পূর্ণ আপ-টু-ডেট আছে!",
            detail: `Current version: v${app.getVersion()}`,
            buttons: ["OK"],
          });
        }
      }
    });

    autoUpdater.on("download-progress", (progress) => {
      this.emit({
        status: "downloading",
        percent: Math.round(progress.percent),
      });
    });

    autoUpdater.on("update-downloaded", (info) => {
      this.downloadedVersion = info.version;
      this.manualCheckRequested = false;
      this.emit({
        status: "downloaded",
        version: info.version,
        percent: 100,
        message: `v${info.version} is ready to install.`,
      });

      if (!this.isExamFocusActive()) {
        this.promptInstall(info.version);
      }
    });

    autoUpdater.on("error", (err) => {
      const message = err?.message || "Update check failed.";
      this.emit({ status: "error", message });
      if (this.manualCheckRequested) {
        this.manualCheckRequested = false;
        const win = this.getWindow();
        if (win && !win.isDestroyed()) {
          void dialog.showMessageBox(win, {
            type: "warning",
            title: "Update Check Failed",
            message: "আপডেট যাচাই করা যায়নি।",
            detail: message,
            buttons: ["OK"],
          });
        }
      }
    });

    // Silent background check 5 seconds after startup
    setTimeout(() => {
      void this.checkForUpdates(false);
    }, 5000);
  }

  public async checkForUpdates(
    manual: boolean
  ): Promise<{ status: UpdateStatusState; message?: string }> {
    if (!app.isPackaged) {
      if (manual) {
        const win = this.getWindow();
        if (win && !win.isDestroyed()) {
          await dialog.showMessageBox(win, {
            type: "info",
            title: "Development Mode",
            message: "Auto-updates run in packaged GitHub Releases builds.",
            detail: `Current version: v${app.getVersion()}`,
            buttons: ["OK"],
          });
        }
      }
      return {
        status: "not-available",
        message: "Auto-updates are active in packaged builds only.",
      };
    }

    this.manualCheckRequested = manual;
    try {
      await autoUpdater.checkForUpdates();
      return { status: this.currentStatus };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.emit({ status: "error", message });
      return { status: "error", message };
    }
  }

  public installDownloadedUpdate(): void {
    if (!app.isPackaged || !this.downloadedVersion) return;
    autoUpdater.quitAndInstall(false, true);
  }

  public notifyPendingUpdateIfReady(): void {
    if (this.downloadedVersion && !this.isExamFocusActive()) {
      this.promptInstall(this.downloadedVersion);
    }
  }

  private promptInstall(version: string): void {
    const win = this.getWindow();
    if (!win || win.isDestroyed()) return;

    void dialog
      .showMessageBox(win, {
        type: "info",
        title: "Update Ready — Medhavi Desktop",
        message: `মেধাবী ডেস্কটপ v${version} ডাউনলোড সম্পন্ন হয়েছে।`,
        detail:
          "এখনই রিস্টার্ট করে আপডেট ইনস্টল করবেন? (পরে অ্যাপ বন্ধ করলে স্বয়ংক্রিয়ভাবে ইনস্টল হবে।)",
        buttons: ["Restart & Update", "Later"],
        defaultId: 0,
        cancelId: 1,
      })
      .then(({ response }) => {
        if (response === 0) {
          this.installDownloadedUpdate();
        }
      });
  }

  private emit(payload: UpdateStatusPayload): void {
    this.currentStatus = payload.status;
    const win = this.getWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.UPDATE_STATUS, payload);
    }
  }
}
