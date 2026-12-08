import { app, ipcMain, shell, type IpcMainInvokeEvent } from "electron";
import {
  IPC_CHANNELS,
  type DesktopNavigateAction,
  type DesktopUiState,
  type DesktopVersionInfo,
  type ExamFocusOptions,
  type ExamFocusResult,
  type ExportPdfOptions,
  type ExportPdfResult,
  type GoogleAuthResult,
  type UpdateStatusState,
} from "../shared/ipc-types";
import type { DesktopAppConfig } from "./config";
import type { DesktopGoogleAuthService } from "./google-auth";
import { isSafeExternalUrl, isTrustedIpcSender } from "./security";
import type { DesktopUpdater } from "./updater";
import type { WindowManager } from "./window-manager";

export function registerIpcHandlers(options: {
  config: DesktopAppConfig;
  windowManager: WindowManager;
  googleAuth: DesktopGoogleAuthService;
  updater: DesktopUpdater;
}): void {
  const { config, windowManager, googleAuth, updater } = options;

  const assertTrustedSender = (
    event: IpcMainInvokeEvent,
    allowBundledRenderer = false
  ): void => {
    const senderUrl = event.senderFrame?.url;
    if (
      !isTrustedIpcSender(
        senderUrl,
        config.trustedOrigins,
        windowManager.getRendererDir(),
        allowBundledRenderer
      )
    ) {
      throw new Error("Unauthorized IPC sender origin.");
    }
  };

  ipcMain.handle(
    IPC_CHANNELS.GET_VERSION,
    (event): DesktopVersionInfo => {
      assertTrustedSender(event, true);
      return {
        version: app.getVersion(),
        electron: process.versions.electron,
        platform: process.platform,
      };
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.GOOGLE_AUTH,
    async (event): Promise<GoogleAuthResult> => {
      assertTrustedSender(event, false);
      return googleAuth.start({
        baseOrigin: config.baseOrigin,
        openBrowser: async (url: string) => {
          if (!isSafeExternalUrl(url)) {
            throw new Error("Refusing to open non-HTTP auth URL.");
          }
          await shell.openExternal(url);
        },
        onFocusDesktopWindow: () => windowManager.focusMainWindow(),
      });
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.SET_EXAM_FOCUS,
    (event, payload: ExamFocusOptions): ExamFocusResult => {
      assertTrustedSender(event, false);
      const active = windowManager.setExamFocusMode(
        Boolean(payload?.active),
        typeof payload?.examTitle === "string" ? payload.examTitle : undefined
      );
      return { active };
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.EXPORT_PDF,
    async (event, payload?: ExportPdfOptions): Promise<ExportPdfResult> => {
      assertTrustedSender(event, false);
      const suggested =
        typeof payload?.suggestedFileName === "string"
          ? payload.suggestedFileName
          : undefined;
      return windowManager.exportCurrentPageToPdf(suggested);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.CHECK_UPDATES,
    async (
      event
    ): Promise<{ status: UpdateStatusState; message?: string }> => {
      assertTrustedSender(event, false);
      return updater.checkForUpdates(true);
    }
  );

  ipcMain.handle(IPC_CHANNELS.INSTALL_UPDATE, (event): void => {
    assertTrustedSender(event, false);
    updater.installDownloadedUpdate();
  });

  ipcMain.handle(
    IPC_CHANNELS.OPEN_EXTERNAL,
    async (event, url: unknown): Promise<boolean> => {
      assertTrustedSender(event, true);
      if (typeof url !== "string" || !isSafeExternalUrl(url)) {
        return false;
      }
      await shell.openExternal(url);
      return true;
    }
  );

  ipcMain.handle(IPC_CHANNELS.RETRY_LOAD, async (event): Promise<void> => {
    assertTrustedSender(event, true);
    await windowManager.retryLastUrl();
  });

  ipcMain.handle(
    IPC_CHANNELS.SYNC_THEME,
    (event, isDark: unknown): void => {
      assertTrustedSender(event, true);
      windowManager.syncNativeTitlebarTheme(Boolean(isDark));
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.GET_UI_STATE,
    (event): DesktopUiState => {
      assertTrustedSender(event, false);
      return windowManager.getUiState();
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.SET_FONT_SCALE,
    (event, scale: unknown): DesktopUiState => {
      assertTrustedSender(event, false);
      return windowManager.setFontScale(
        typeof scale === "number" ? scale : 1.0
      );
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.NAVIGATE_ACTION,
    (event, action: DesktopNavigateAction): void => {
      assertTrustedSender(event, false);
      if (action && typeof action === "object" && "type" in action) {
        windowManager.handleNavigateAction(action);
      }
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.TOGGLE_FULLSCREEN,
    (event): boolean => {
      assertTrustedSender(event, false);
      return windowManager.toggleFullscreen();
    }
  );

  ipcMain.handle(IPC_CHANNELS.OPEN_APP_MENU, (event): void => {
    assertTrustedSender(event, false);
    windowManager.popupAppMenu();
  });
}
