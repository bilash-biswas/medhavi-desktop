export const IPC_CHANNELS = {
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

export interface DesktopVersionInfo {
  version: string;
  electron: string;
  platform: NodeJS.Platform;
}

export interface GoogleAuthResult {
  success: boolean;
  idToken?: string;
  accessToken?: string;
  error?: string;
}

export interface ExamFocusOptions {
  active: boolean;
  examTitle?: string;
}

export interface ExamFocusResult {
  active: boolean;
}

export interface ExportPdfOptions {
  suggestedFileName?: string;
}

export interface ExportPdfResult {
  saved: boolean;
  filePath?: string;
  cancelled?: boolean;
  error?: string;
}

export type UpdateStatusState =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "downloaded"
  | "error";

export interface UpdateStatusPayload {
  status: UpdateStatusState;
  version?: string;
  percent?: number;
  message?: string;
}

export interface MedhaviDesktopAPI {
  readonly isDesktop: true;
  readonly platform: NodeJS.Platform;
  getVersion(): Promise<DesktopVersionInfo>;
  signInWithGoogle(): Promise<GoogleAuthResult>;
  setExamFocusMode(options: ExamFocusOptions): Promise<ExamFocusResult>;
  exportPdf(options?: ExportPdfOptions): Promise<ExportPdfResult>;
  checkForUpdates(): Promise<{ status: UpdateStatusState; message?: string }>;
  installUpdate(): Promise<void>;
  onUpdateStatus(callback: (payload: UpdateStatusPayload) => void): () => void;
  openExternal(url: string): Promise<boolean>;
  retryLoad(): Promise<void>;
}
