import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import {
  IPC_CHANNELS,
  type DesktopVersionInfo,
  type ExamFocusOptions,
  type ExamFocusResult,
  type ExportPdfOptions,
  type ExportPdfResult,
  type GoogleAuthResult,
  type MedhaviDesktopAPI,
  type UpdateStatusPayload,
  type UpdateStatusState,
} from "../shared/ipc-types";

const desktopApi: MedhaviDesktopAPI = {
  isDesktop: true,
  platform: process.platform,

  getVersion: (): Promise<DesktopVersionInfo> =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_VERSION),

  signInWithGoogle: (): Promise<GoogleAuthResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.GOOGLE_AUTH),

  setExamFocusMode: (options: ExamFocusOptions): Promise<ExamFocusResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_EXAM_FOCUS, options),

  exportPdf: (options?: ExportPdfOptions): Promise<ExportPdfResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_PDF, options ?? {}),

  checkForUpdates: (): Promise<{ status: UpdateStatusState; message?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.CHECK_UPDATES),

  installUpdate: (): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.INSTALL_UPDATE),

  onUpdateStatus: (callback: (payload: UpdateStatusPayload) => void) => {
    const listener = (
      _event: IpcRendererEvent,
      payload: UpdateStatusPayload
    ) => {
      callback(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.UPDATE_STATUS, listener);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.UPDATE_STATUS, listener);
    };
  },

  openExternal: (url: string): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.OPEN_EXTERNAL, url),

  retryLoad: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.RETRY_LOAD),
};

contextBridge.exposeInMainWorld("medhaviDesktop", desktopApi);
