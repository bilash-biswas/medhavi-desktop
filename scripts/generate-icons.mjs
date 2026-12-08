import fs from "node:fs";
import path from "node:path";

/**
 * Generates a PNG-encoded Windows .ico file from one or more PNG buffers.
 * Modern Windows (Vista through Windows 11) natively supports PNG-compressed ICO frames.
 */
function buildIcoFromPngBuffers(frames) {
  const count = frames.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const frame of frames) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 0);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 1);
    entry.writeUInt8(0, 2); // palette count
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(frame.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += frame.data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...frames.map((f) => f.data)]);
}

const sourcePng =
  process.argv[2] || path.resolve("../Vercel/public/images/icon-512.png");
const assetsDir = path.resolve("assets");
fs.mkdirSync(assetsDir, { recursive: true });

if (!fs.existsSync(sourcePng)) {
  console.error(`Source PNG not found: ${sourcePng}`);
  process.exit(1);
}

const icon512 = fs.readFileSync(sourcePng);
fs.writeFileSync(path.join(assetsDir, "icon.png"), icon512);

// If pre-resized frames exist under assets/.frames, pack all sizes into icon.ico; otherwise wrap 256/512 PNG.
const framesDir = path.join(assetsDir, ".frames");
const frames = [];
for (const size of [16, 24, 32, 48, 64, 128, 256]) {
  const framePath = path.join(framesDir, `icon-${size}.png`);
  if (fs.existsSync(framePath)) {
    frames.push({ size, data: fs.readFileSync(framePath) });
  }
}

if (frames.length === 0) {
  frames.push({ size: 256, data: icon512 });
}

const icoBuffer = buildIcoFromPngBuffers(frames);
fs.writeFileSync(path.join(assetsDir, "icon.ico"), icoBuffer);

const tray32 = path.join(framesDir, "icon-32.png");
if (fs.existsSync(tray32)) {
  fs.copyFileSync(tray32, path.join(assetsDir, "tray-icon.png"));
} else {
  fs.copyFileSync(sourcePng, path.join(assetsDir, "tray-icon.png"));
}

console.log(
  `Generated assets/icon.png, assets/icon.ico (${frames.length} frame(s)), and assets/tray-icon.png`
);
