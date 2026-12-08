import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  clampFontScale,
  clampWindowBounds,
  DEFAULT_FONT_SCALE,
  DEFAULT_WINDOW_BOUNDS,
  MAX_FONT_SCALE,
  MIN_FONT_SCALE,
  MIN_WINDOW_HEIGHT,
  MIN_WINDOW_WIDTH,
  readDesktopState,
  writeDesktopState,
} from "../src/main/state-store";

describe("state-store window bounds, font scale & persistence", () => {
  const primaryDisplay = [{ x: 0, y: 0, width: 1920, height: 1040 }];

  it("enforces minimum dimensions", () => {
    const res = clampWindowBounds({ width: 300, height: 200 }, primaryDisplay);
    expect(res.width).toBe(MIN_WINDOW_WIDTH);
    expect(res.height).toBe(MIN_WINDOW_HEIGHT);
  });

  it("resets off-screen coordinates when a secondary monitor is disconnected", () => {
    const res = clampWindowBounds(
      { width: 1200, height: 800, x: 2500, y: 100 },
      primaryDisplay
    );
    expect(res.x).toBeUndefined();
    expect(res.y).toBeUndefined();
    expect(res.width).toBe(1200);
    expect(res.height).toBe(800);
  });

  it("preserves valid on-screen coordinates and maximized flag", () => {
    const res = clampWindowBounds(
      { width: 1400, height: 900, x: 100, y: 50, isMaximized: true },
      primaryDisplay
    );
    expect(res).toEqual({
      width: 1400,
      height: 900,
      x: 100,
      y: 50,
      isMaximized: true,
    });
  });

  it("clamps reading font scale safely in 5% increments", () => {
    expect(clampFontScale(undefined)).toBe(DEFAULT_FONT_SCALE);
    expect(clampFontScale(0.2)).toBe(MIN_FONT_SCALE);
    expect(clampFontScale(3.0)).toBe(MAX_FONT_SCALE);
    expect(clampFontScale(1.12)).toBe(1.1);
    expect(clampFontScale(1.15)).toBe(1.15);
  });

  it("round-trips state JSON safely and recovers from missing files", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "medhavi-desktop-test-"));
    const filePath = path.join(tmpDir, "desktop-state.json");

    const initial = readDesktopState(filePath);
    expect(initial.windowBounds).toEqual(DEFAULT_WINDOW_BOUNDS);
    expect(initial.fontScale).toBe(DEFAULT_FONT_SCALE);

    writeDesktopState(filePath, {
      windowBounds: { width: 1366, height: 768, x: 40, y: 40, isMaximized: false },
      minimizeToTray: true,
      fontScale: 1.15,
    });

    const loaded = readDesktopState(filePath);
    expect(loaded.minimizeToTray).toBe(true);
    expect(loaded.windowBounds.width).toBe(1366);
    expect(loaded.fontScale).toBe(1.15);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
