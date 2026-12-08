import fs from "node:fs";
import path from "node:path";

const srcDir = path.resolve("src/renderer");
const outDir = path.resolve("dist/renderer");

fs.mkdirSync(outDir, { recursive: true });

if (fs.existsSync(srcDir)) {
  for (const entry of fs.readdirSync(srcDir)) {
    const srcPath = path.join(srcDir, entry);
    const destPath = path.join(outDir, entry);
    if (fs.statSync(srcPath).isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log("Copied renderer HTML assets to dist/renderer");
