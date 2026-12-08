import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const electronPath = require("electron");

const isDev = process.argv.includes("--dev");
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

if (isDev) {
  env.MEDHAVI_DESKTOP_DEV = "1";
  if (!env.MEDHAVI_DESKTOP_URL) {
    env.MEDHAVI_DESKTOP_URL = "http://localhost:3000";
  }
}

const child = spawn(electronPath, ["."], {
  stdio: "inherit",
  env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
