import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { IPC_CHANNELS } from "../src/shared/ipc-types";

describe("preload sandbox compatibility", () => {
  it("keeps all IPC channel strings synchronized with src/shared/ipc-types.ts", () => {
    const preloadSrc = fs.readFileSync(
      path.resolve("src/preload/index.ts"),
      "utf8"
    );
    for (const channel of Object.values(IPC_CHANNELS)) {
      expect(preloadSrc).toContain(`"${channel}"`);
    }
  });

  it("never emits relative require() calls in compiled dist/preload/index.js", () => {
    const compiledPath = path.resolve("dist/preload/index.js");
    if (!fs.existsSync(compiledPath)) {
      return;
    }
    const compiled = fs.readFileSync(compiledPath, "utf8");
    const requires = Array.from(compiled.matchAll(/require\((["'])(.+?)\1\)/g)).map(
      (m) => m[2]
    );
    expect(requires).toEqual(["electron"]);
  });
});
