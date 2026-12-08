import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type {
  DesktopNavigateAction,
  DesktopUiState,
  DesktopVersionInfo,
  ExamFocusOptions,
  ExamFocusResult,
  ExportPdfOptions,
  ExportPdfResult,
  GoogleAuthResult,
  MedhaviDesktopAPI,
  UpdateStatusPayload,
  UpdateStatusState,
} from "../shared/ipc-types";

// Keep channel literals inline so compiled dist/preload/index.js has zero relative
// require() calls and runs cleanly under Electron sandbox: true.
const CHANNELS = {
  GET_VERSION: "medhavi:get-version",
  GOOGLE_AUTH: "medhavi:google-auth",
  SET_EXAM_FOCUS: "medhavi:set-exam-focus",
  EXPORT_PDF: "medhavi:export-pdf",
  CHECK_UPDATES: "medhavi:check-updates",
  INSTALL_UPDATE: "medhavi:install-update",
  UPDATE_STATUS: "medhavi:update-status",
  OPEN_EXTERNAL: "medhavi:open-external",
  RETRY_LOAD: "medhavi:retry-load",
  SYNC_THEME: "medhavi:sync-theme",
  GET_UI_STATE: "medhavi:get-ui-state",
  SET_FONT_SCALE: "medhavi:set-font-scale",
  UI_STATE_CHANGED: "medhavi:ui-state-changed",
  NAVIGATE_ACTION: "medhavi:navigate-action",
  TOGGLE_FULLSCREEN: "medhavi:toggle-fullscreen",
  OPEN_APP_MENU: "medhavi:open-app-menu",
} as const;

const desktopApi: MedhaviDesktopAPI = {
  isDesktop: true,
  platform: process.platform,

  getVersion: (): Promise<DesktopVersionInfo> =>
    ipcRenderer.invoke(CHANNELS.GET_VERSION),

  signInWithGoogle: (): Promise<GoogleAuthResult> =>
    ipcRenderer.invoke(CHANNELS.GOOGLE_AUTH),

  setExamFocusMode: (options: ExamFocusOptions): Promise<ExamFocusResult> =>
    ipcRenderer.invoke(CHANNELS.SET_EXAM_FOCUS, options),

  exportPdf: (options?: ExportPdfOptions): Promise<ExportPdfResult> =>
    ipcRenderer.invoke(CHANNELS.EXPORT_PDF, options ?? {}),

  checkForUpdates: (): Promise<{ status: UpdateStatusState; message?: string }> =>
    ipcRenderer.invoke(CHANNELS.CHECK_UPDATES),

  installUpdate: (): Promise<void> =>
    ipcRenderer.invoke(CHANNELS.INSTALL_UPDATE),

  onUpdateStatus: (callback: (payload: UpdateStatusPayload) => void) => {
    const listener = (
      _event: IpcRendererEvent,
      payload: UpdateStatusPayload
    ) => {
      callback(payload);
    };
    ipcRenderer.on(CHANNELS.UPDATE_STATUS, listener);
    return () => {
      ipcRenderer.removeListener(CHANNELS.UPDATE_STATUS, listener);
    };
  },

  openExternal: (url: string): Promise<boolean> =>
    ipcRenderer.invoke(CHANNELS.OPEN_EXTERNAL, url),

  retryLoad: (): Promise<void> => ipcRenderer.invoke(CHANNELS.RETRY_LOAD),

  syncTheme: (isDark: boolean): Promise<void> =>
    ipcRenderer.invoke(CHANNELS.SYNC_THEME, Boolean(isDark)),

  getUiState: (): Promise<DesktopUiState> =>
    ipcRenderer.invoke(CHANNELS.GET_UI_STATE),

  setFontScale: (scale: number): Promise<DesktopUiState> =>
    ipcRenderer.invoke(CHANNELS.SET_FONT_SCALE, scale),

  onUiStateChanged: (callback: (state: DesktopUiState) => void) => {
    const listener = (_event: IpcRendererEvent, state: DesktopUiState) => {
      callback(state);
    };
    ipcRenderer.on(CHANNELS.UI_STATE_CHANGED, listener);
    return () => {
      ipcRenderer.removeListener(CHANNELS.UI_STATE_CHANGED, listener);
    };
  },

  navigate: (action: DesktopNavigateAction): Promise<void> =>
    ipcRenderer.invoke(CHANNELS.NAVIGATE_ACTION, action),

  toggleFullscreen: (): Promise<boolean> =>
    ipcRenderer.invoke(CHANNELS.TOGGLE_FULLSCREEN),

  openAppMenu: (): Promise<void> =>
    ipcRenderer.invoke(CHANNELS.OPEN_APP_MENU),
};

contextBridge.exposeInMainWorld("medhaviDesktop", desktopApi);
