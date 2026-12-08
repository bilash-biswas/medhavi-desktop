import path from "node:path";
import { pathToFileURL } from "node:url";

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(["https:", "http:"]);
const ALLOWED_PERMISSIONS = new Set([
  "notifications",
  "clipboard-sanitized-write",
]);

/**
 * Returns true if the URL's origin is strictly within the trusted Medhavi allowlist.
 */
export function isTrustedOrigin(
  urlStr: string | undefined | null,
  trustedOrigins: readonly string[]
): boolean {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr);
    return trustedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

/**
 * Returns true if the URL points to one of our bundled local renderer HTML screens
 * (splash.html / offline.html) inside the allowed renderer directory.
 */
export function isBundledRendererUrl(
  urlStr: string | undefined | null,
  rendererDir: string
): boolean {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "file:") return false;
    const baseDirUrl = pathToFileURL(path.resolve(rendererDir)).href;
    const normalizedBase = baseDirUrl.endsWith("/")
      ? baseDirUrl
      : `${baseDirUrl}/`;
    return parsed.href.toLowerCase().startsWith(normalizedBase.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Returns true if the main BrowserWindow is allowed to navigate directly to `urlStr`.
 */
export function isTrustedAppNavigation(
  urlStr: string | undefined | null,
  trustedOrigins: readonly string[],
  rendererDir: string
): boolean {
  return (
    isTrustedOrigin(urlStr, trustedOrigins) ||
    isBundledRendererUrl(urlStr, rendererDir)
  );
}

/**
 * Returns true only for safe http/https URLs suitable for shell.openExternal().
 */
export function isSafeExternalUrl(urlStr: string | undefined | null): boolean {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Validates that an IPC call originated from a trusted Medhavi page (or bundled offline page
 * for retry-load only when `allowBundledRenderer` is true).
 */
export function isTrustedIpcSender(
  senderUrl: string | undefined | null,
  trustedOrigins: readonly string[],
  rendererDir: string,
  allowBundledRenderer = false
): boolean {
  if (isTrustedOrigin(senderUrl, trustedOrigins)) {
    return true;
  }
  if (allowBundledRenderer && isBundledRendererUrl(senderUrl, rendererDir)) {
    return true;
  }
  return false;
}

/**
 * Restricts Chromium runtime permissions to a strict minimum for trusted origins only.
 */
export function isAllowedPermission(
  permission: string,
  requestingOrigin: string | undefined | null,
  trustedOrigins: readonly string[]
): boolean {
  if (!ALLOWED_PERMISSIONS.has(permission)) {
    return false;
  }
  return isTrustedOrigin(requestingOrigin, trustedOrigins);
}
