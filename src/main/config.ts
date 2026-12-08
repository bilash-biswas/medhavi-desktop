export const PRODUCTION_APP_URL = "https://medhavi-nine.vercel.app";
export const DEV_DEFAULT_APP_URL = "http://localhost:3000";
export const GITHUB_REPO_URL = "https://github.com/bilash-biswas/medhavi-desktop";
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases/latest`;
export const APP_ID = "bd.medhavi.desktop";
export const APP_TITLE = "মেধাবী (Medhavi)";

export interface DesktopAppConfig {
  targetUrl: string;
  baseOrigin: string;
  trustedOrigins: string[];
  isDev: boolean;
}

function parseOriginOrNull(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Resolves the target Medhavi web URL and strict origin allowlist.
 * Custom local URLs are only permitted when unpackaged / dev mode is enabled.
 */
export function resolveDesktopConfig(
  isPackaged: boolean,
  env: NodeJS.ProcessEnv = process.env
): DesktopAppConfig {
  const isDev = !isPackaged && env.MEDHAVI_DESKTOP_DEV === "1";
  const trustedSet = new Set<string>([new URL(PRODUCTION_APP_URL).origin]);

  let targetUrl = PRODUCTION_APP_URL;

  if (!isPackaged) {
    const customUrl = env.MEDHAVI_DESKTOP_URL?.trim();
    if (customUrl) {
      const customOrigin = parseOriginOrNull(customUrl);
      if (customOrigin) {
        targetUrl = customUrl.replace(/\/$/, "");
        trustedSet.add(customOrigin);
      }
    } else if (isDev) {
      targetUrl = DEV_DEFAULT_APP_URL;
      trustedSet.add(new URL(DEV_DEFAULT_APP_URL).origin);
    }
  }

  const baseOrigin = new URL(targetUrl).origin;
  trustedSet.add(baseOrigin);

  return {
    targetUrl,
    baseOrigin,
    trustedOrigins: Array.from(trustedSet),
    isDev,
  };
}
