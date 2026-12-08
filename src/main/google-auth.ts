import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import type { GoogleAuthResult } from "../shared/ipc-types";

const MAX_BODY_BYTES = 16 * 1024;
const AUTH_TIMEOUT_MS = 3 * 60 * 1000;

export interface ParsedOAuthCallback {
  state: string;
  idToken?: string;
  accessToken?: string;
  error?: string;
}

export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function verifyOAuthState(expected: string, received: string): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function parseOAuthCallbackBody(
  rawBody: string,
  contentType: string | undefined
): ParsedOAuthCallback {
  const ct = (contentType || "").toLowerCase();

  if (ct.includes("application/json")) {
    const data = JSON.parse(rawBody) as Record<string, unknown>;
    return {
      state: typeof data.state === "string" ? data.state : "",
      idToken: typeof data.idToken === "string" && data.idToken ? data.idToken : undefined,
      accessToken:
        typeof data.accessToken === "string" && data.accessToken
          ? data.accessToken
          : undefined,
      error: typeof data.error === "string" && data.error ? data.error : undefined,
    };
  }

  const params = new URLSearchParams(rawBody);
  const idToken = params.get("idToken")?.trim() || undefined;
  const accessToken = params.get("accessToken")?.trim() || undefined;
  const error = params.get("error")?.trim() || undefined;

  return {
    state: params.get("state")?.trim() || "",
    idToken,
    accessToken,
    error,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderAuthCompletionHtml(
  success: boolean,
  detailMessage?: string
): string {
  const heading = success
    ? "সাইন-ইন সম্পন্ন হয়েছে!"
    : "সাইন-ইন সম্পন্ন করা যায়নি";
  const subtext = success
    ? "আপনি এখন এই ব্রাউজার ট্যাবটি বন্ধ করে মেধাবী ডেস্কটপ অ্যাপে ফিরে যেতে পারেন।"
    : detailMessage || "আবার চেষ্টা করতে মেধাবী ডেস্কটপ অ্যাপে ফিরে যান।";
  const badgeColor = success ? "#10B981" : "#EF4444";
  const symbol = success ? "✓" : "!";

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>মেধাবী ডেস্কটপ — অথেনটিকেশন</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      background: #090D16;
      color: #F1F5F9;
      padding: 24px;
    }
    .card {
      max-width: 420px;
      width: 100%;
      background: #131B2E;
      border: 1px solid #233152;
      border-radius: 20px;
      padding: 34px 28px;
      text-align: center;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.05), 0 24px 60px rgba(0, 0, 0, 0.55);
    }
    .badge {
      width: 56px;
      height: 56px;
      margin: 0 auto 16px;
      border-radius: 50%;
      background: ${badgeColor}22;
      color: ${badgeColor};
      border: 2px solid ${badgeColor};
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 26px;
      font-weight: 800;
    }
    h1 { font-size: 20px; margin: 0 0 8px; }
    p { font-size: 14px; color: #94A3B8; line-height: 1.6; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">${symbol}</div>
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(subtext)}</p>
  </div>
</body>
</html>`;
}

export interface SystemGoogleAuthOptions {
  baseOrigin: string;
  openBrowser: (url: string) => Promise<void>;
  onFocusDesktopWindow: () => void;
  timeoutMs?: number;
}

export class DesktopGoogleAuthService {
  private activeCancel: ((reason: string) => void) | null = null;

  public cancelActive(reason = "Sign-in cancelled."): void {
    if (this.activeCancel) {
      const fn = this.activeCancel;
      this.activeCancel = null;
      fn(reason);
    }
  }

  public start(options: SystemGoogleAuthOptions): Promise<GoogleAuthResult> {
    this.cancelActive("Superseded by a new Google sign-in request.");

    return new Promise<GoogleAuthResult>((resolve) => {
      const expectedState = generateOAuthState();
      let settled = false;
      let timer: NodeJS.Timeout | null = null;

      const server = http.createServer((req, res) => {
        const reqUrl = new URL(req.url || "/", "http://127.0.0.1");

        if (req.method !== "POST" || reqUrl.pathname !== "/callback") {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Not found");
          return;
        }

        let bodyBytes = 0;
        const chunks: Buffer[] = [];

        req.on("data", (chunk: Buffer) => {
          bodyBytes += chunk.length;
          if (bodyBytes > MAX_BODY_BYTES) {
            res.writeHead(413, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("Payload too large");
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });

        req.on("end", () => {
          try {
            const rawBody = Buffer.concat(chunks).toString("utf8");
            const parsed = parseOAuthCallbackBody(
              rawBody,
              req.headers["content-type"]
            );

            if (!verifyOAuthState(expectedState, parsed.state)) {
              res.writeHead(403, { "Content-Type": "text/html; charset=utf-8" });
              res.end(
                renderAuthCompletionHtml(
                  false,
                  "সিকিউরিটি স্টেট যাচাই ব্যর্থ হয়েছে। ডেস্কটপ অ্যাপ থেকে আবার চেষ্টা করুন।"
                )
              );
              return;
            }

            if (parsed.error || (!parsed.idToken && !parsed.accessToken)) {
              const errMsg =
                parsed.error || "Google credential missing from browser callback.";
              res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
              res.end(renderAuthCompletionHtml(false, errMsg));
              finish({ success: false, error: errMsg });
              return;
            }

            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end(renderAuthCompletionHtml(true));
            finish({
              success: true,
              idToken: parsed.idToken,
              accessToken: parsed.accessToken,
            });
          } catch {
            res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
            res.end(
              renderAuthCompletionHtml(false, "Invalid authentication payload.")
            );
            finish({ success: false, error: "Invalid authentication payload." });
          }
        });
      });

      const finish = (result: GoogleAuthResult) => {
        if (settled) return;
        settled = true;
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        this.activeCancel = null;
        try {
          server.close();
        } catch {
          // ignore
        }
        options.onFocusDesktopWindow();
        resolve(result);
      };

      this.activeCancel = (reason: string) => {
        finish({ success: false, error: reason });
      };

      server.on("error", (err) => {
        finish({
          success: false,
          error: `Local auth listener failed: ${err.message}`,
        });
      });

      server.listen(0, "127.0.0.1", () => {
        const addr = server.address() as AddressInfo | null;
        if (!addr || !addr.port) {
          finish({ success: false, error: "Unable to allocate localhost port." });
          return;
        }

        const timeout = options.timeoutMs ?? AUTH_TIMEOUT_MS;
        timer = setTimeout(() => {
          finish({
            success: false,
            error: "Google sign-in timed out. Please try again.",
          });
        }, timeout);

        const authUrl = `${options.baseOrigin}/desktop-auth?port=${addr.port}&state=${expectedState}`;
        options.openBrowser(authUrl).catch((err) => {
          finish({
            success: false,
            error: `Could not open system browser: ${
              err instanceof Error ? err.message : String(err)
            }`,
          });
        });
      });
    });
  }
}
