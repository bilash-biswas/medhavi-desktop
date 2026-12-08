import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type {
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
};

contextBridge.exposeInMainWorld("medhaviDesktop", desktopApi);
