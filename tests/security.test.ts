import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, it, expect } from "vitest";
import {
  PRODUCTION_APP_URL,
  resolveDesktopConfig,
} from "../src/main/config";
import {
  isAllowedPermission,
  isBundledRendererUrl,
  isSafeExternalUrl,
  isTrustedAppNavigation,
  isTrustedIpcSender,
  isTrustedOrigin,
} from "../src/main/security";

const RENDERER_DIR = path.resolve("dist/renderer");

describe("resolveDesktopConfig", () => {
  it("forces production URL and ignores custom env overrides when packaged", () => {
    const cfg = resolveDesktopConfig(true, {
      MEDHAVI_DESKTOP_DEV: "1",
      MEDHAVI_DESKTOP_URL: "http://evil.local:9999",
    });
    expect(cfg.targetUrl).toBe(PRODUCTION_APP_URL);
    expect(cfg.isDev).toBe(false);
    expect(cfg.trustedOrigins).toEqual(["https://medhavi-nine.vercel.app"]);
  });

  it("allows localhost target in unpackaged dev mode", () => {
    const cfg = resolveDesktopConfig(false, {
      MEDHAVI_DESKTOP_DEV: "1",
    });
    expect(cfg.targetUrl).toBe("http://localhost:3000");
    expect(cfg.isDev).toBe(true);
    expect(cfg.trustedOrigins).toContain("http://localhost:3000");
    expect(cfg.trustedOrigins).toContain("https://medhavi-nine.vercel.app");
  });
});

describe("security origin & navigation guards", () => {
  const trusted = ["https://medhavi-nine.vercel.app"];

  it("permits only exact allowlisted origins", () => {
    expect(isTrustedOrigin("https://medhavi-nine.vercel.app/dashboard", trusted)).toBe(true);
    expect(isTrustedOrigin("https://medhavi-nine.vercel.app.evil.com/", trusted)).toBe(false);
    expect(isTrustedOrigin("http://medhavi-nine.vercel.app/", trusted)).toBe(false);
    expect(isTrustedOrigin("javascript:alert(1)", trusted)).toBe(false);
  });

  it("allows bundled renderer HTML files inside dist/renderer only", () => {
    const offlineUrl = pathToFileURL(path.join(RENDERER_DIR, "offline.html")).href;
    const outsideUrl = pathToFileURL(path.resolve("package.json")).href;

    expect(isBundledRendererUrl(offlineUrl, RENDERER_DIR)).toBe(true);
    expect(isBundledRendererUrl(outsideUrl, RENDERER_DIR)).toBe(false);
    expect(isTrustedAppNavigation(offlineUrl, trusted, RENDERER_DIR)).toBe(true);
    expect(isTrustedAppNavigation(outsideUrl, trusted, RENDERER_DIR)).toBe(false);
  });

  it("restricts external URL opening strictly to http and https", () => {
    expect(isSafeExternalUrl("https://github.com/bilash-biswas/medhavi-desktop")).toBe(true);
    expect(isSafeExternalUrl("http://localhost:3000/desktop-auth")).toBe(true);
    expect(isSafeExternalUrl("file:///C:/Windows/System32/calc.exe")).toBe(false);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("ms-msdt:/id")).toBe(false);
  });

  it("validates IPC senders and denies privileged actions from offline.html", () => {
    const offlineUrl = pathToFileURL(path.join(RENDERER_DIR, "offline.html")).href;

    expect(
      isTrustedIpcSender("https://medhavi-nine.vercel.app/login", trusted, RENDERER_DIR, false)
    ).toBe(true);
    expect(isTrustedIpcSender(offlineUrl, trusted, RENDERER_DIR, false)).toBe(false);
    expect(isTrustedIpcSender(offlineUrl, trusted, RENDERER_DIR, true)).toBe(true);
    expect(isTrustedIpcSender("https://attacker.example/app", trusted, RENDERER_DIR, true)).toBe(
      false
    );
  });

  it("blocks camera/mic/geolocation permissions even for trusted origins", () => {
    expect(
      isAllowedPermission("notifications", "https://medhavi-nine.vercel.app", trusted)
    ).toBe(true);
    expect(
      isAllowedPermission("media", "https://medhavi-nine.vercel.app", trusted)
    ).toBe(false);
    expect(
      isAllowedPermission("geolocation", "https://medhavi-nine.vercel.app", trusted)
    ).toBe(false);
    expect(
      isAllowedPermission("notifications", "https://attacker.example", trusted)
    ).toBe(false);
  });
});
