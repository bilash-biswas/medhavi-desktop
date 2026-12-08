import fs from "node:fs";
import path from "node:path";

export interface WindowBounds {
  width: number;
  height: number;
  x?: number;
  y?: number;
  isMaximized?: boolean;
}

export interface DesktopState {
  windowBounds: WindowBounds;
  minimizeToTray: boolean;
}

export interface DisplayWorkArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const DEFAULT_WINDOW_BOUNDS: WindowBounds = {
  width: 1280,
  height: 820,
  isMaximized: false,
};

export const MIN_WINDOW_WIDTH = 960;
export const MIN_WINDOW_HEIGHT = 640;

export const DEFAULT_DESKTOP_STATE: DesktopState = {
  windowBounds: { ...DEFAULT_WINDOW_BOUNDS },
  minimizeToTray: false,
};

/**
 * Ensures saved window bounds are visible on at least one currently connected monitor.
 */
export function clampWindowBounds(
  saved: Partial<WindowBounds> | undefined,
  displays: readonly DisplayWorkArea[]
): WindowBounds {
  const width = Math.max(
    MIN_WINDOW_WIDTH,
    typeof saved?.width === "number" && Number.isFinite(saved.width)
      ? Math.round(saved.width)
      : DEFAULT_WINDOW_BOUNDS.width
  );
  const height = Math.max(
    MIN_WINDOW_HEIGHT,
    typeof saved?.height === "number" && Number.isFinite(saved.height)
      ? Math.round(saved.height)
      : DEFAULT_WINDOW_BOUNDS.height
  );

  const isMaximized = Boolean(saved?.isMaximized);

  if (
    typeof saved?.x !== "number" ||
    typeof saved?.y !== "number" ||
    !Number.isFinite(saved.x) ||
    !Number.isFinite(saved.y) ||
    displays.length === 0
  ) {
    return { width, height, isMaximized };
  }

  const x = Math.round(saved.x);
  const y = Math.round(saved.y);

  // Check if at least a 120x80 corner of the window intersects a connected display
  const visibleOnAnyDisplay = displays.some((d) => {
    const overlapX = Math.min(x + width, d.x + d.width) - Math.max(x, d.x);
    const overlapY = Math.min(y + height, d.y + d.height) - Math.max(y, d.y);
    return overlapX >= 120 && overlapY >= 80;
  });

  if (!visibleOnAnyDisplay) {
    const primary = displays[0];
    return {
      width: Math.min(width, primary.width),
      height: Math.min(height, primary.height),
      isMaximized,
    };
  }

  return { width, height, x, y, isMaximized };
}

export function readDesktopState(filePath: string): DesktopState {
  try {
    if (!fs.existsSync(filePath)) {
      return {
        windowBounds: { ...DEFAULT_WINDOW_BOUNDS },
        minimizeToTray: false,
      };
    }
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<DesktopState>;
    return {
      windowBounds: {
        ...DEFAULT_WINDOW_BOUNDS,
        ...(parsed.windowBounds ?? {}),
      },
      minimizeToTray: Boolean(parsed.minimizeToTray),
    };
  } catch {
    return {
      windowBounds: { ...DEFAULT_WINDOW_BOUNDS },
      minimizeToTray: false,
    };
  }
}

export function writeDesktopState(filePath: string, state: DesktopState): void {
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tempPath = `${filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), "utf8");
    fs.renameSync(tempPath, filePath);
  } catch {
    // Non-fatal persistence failure
  }
}
