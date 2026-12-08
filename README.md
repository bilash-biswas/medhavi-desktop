# Medhavi Desktop (মেধাবী ডেস্কটপ)

> **"Practice. Improve. Succeed."**
> *Official cross-platform Electron desktop application for **Medhavi (মেধাবী)** — Bangladesh's BCS, Bank & Government Job preparation platform.*

[![Release](https://img.shields.io/badge/Release-v1.1.0-4F46E5)](https://github.com/bilash-biswas/medhavi-desktop/releases/latest)
[![Electron](https://img.shields.io/badge/Electron-35-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20macOS%20%7C%20Linux-10B981)](#download--installation)
[![CI](https://github.com/bilash-biswas/medhavi-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/bilash-biswas/medhavi-desktop/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B.svg)](LICENSE)

---

## 📖 Overview

**Medhavi Desktop** brings the complete **[Medhavi (মেধাবী)](https://medhavi-nine.vercel.app)** competitive exam preparation ecosystem to Windows, macOS, and Linux in a distraction-free, native desktop experience engineered for long BCS, Bank, Primary, and NTRCA study sessions.

Built on a **Hybrid Live Shell** architecture, the desktop app stays 100% synced in real time with your Firebase account, Question Bank (10th–50th BCS), Practice Engine, Timed Mock Exams, Analytics, Live Quiz Rooms, and Admin Console—while adding desktop-exclusive UX, typography, Exam Focus Mode, PDF scorecards, and automatic updates.

---

## 📥 Download & Installation

Download the latest **`v1.1.0`** release directly from GitHub Releases or via the official **[Medhavi Download Hub](https://medhavi-nine.vercel.app/download)**:

| Platform | Package | Size | Download |
| :--- | :--- | :---: | :--- |
| **Windows 10 / 11 (64-bit)** | **NSIS Setup Installer** *(Recommended — shortcuts + auto-updates)* | `~88 MB` | [Download Medhavi-Setup-1.1.0.exe](https://github.com/bilash-biswas/medhavi-desktop/releases/latest/download/Medhavi-Setup-1.1.0.exe) |
| **Windows 10 / 11 (64-bit)** | **Portable Executable** *(Zero install — ideal for USB / shared PCs)* | `~81 MB` | [Download Medhavi-Portable-1.1.0.exe](https://github.com/bilash-biswas/medhavi-desktop/releases/latest/download/Medhavi-Portable-1.1.0.exe) |
| **Linux (x64)** | **AppImage** *(Universal portable Linux app)* | `~95 MB` | [Download Medhavi-1.1.0.AppImage](https://github.com/bilash-biswas/medhavi-desktop/releases/latest/download/Medhavi-1.1.0.AppImage) |
| **All Platforms & Checksums** | GitHub Releases (`.exe`, `.AppImage`, `.deb`, `.dmg`, `latest.yml`) | — | [View Latest Release →](https://github.com/bilash-biswas/medhavi-desktop/releases/latest) |

> [!TIP]
> **Windows SmartScreen Notice (উইন্ডোজ ইনস্টলেশন গাইড):**
> Because Medhavi Desktop is a free community release without a paid Windows EV code-signing certificate, Windows may show *"Windows protected your PC"* on first launch. Click **More info** → **Run anyway** to install cleanly without Administrator privileges. Future updates install automatically.

---

## ✨ Desktop Highlights (`v1.1.0`)

### 1. 🎨 Scholarly Indigo & Obsidian Desktop Design System
- **Elevated Dark Mode (`#090D16` Obsidian + `#131B2E` Midnight Cards)**: High-contrast, glare-free surfaces with rich Indigo (`#6366F1`) and Emerald (`#10B981`) accents designed for multi-hour reading.
- **Warm Paper Light Mode (`#F6F8FC` + `#FFFFFF`)**: Clean layered elevation and crisp slate contrast.
- **Comfort Study Typography Scale**: Pairs **Plus Jakarta Sans** + **Hind Siliguri** with optical Bengali sizing (`14px` navigation/controls, `15.2px` options, `17px` MCQ stems, `1.12em` KaTeX formulas) and tabular numerals for timers and scores.

### 2. 🪟 Modern Frameless 44px Integrated Titlebar
- Replaces the traditional OS menu bar with a sleek **Shadow-DOM integrated titlebar** synced in real time to Windows Light/Dark native window controls (`titleBarOverlay`).
- **Quick Study Dock**: 1-click navigation to Dashboard, Question Bank, Practice, Mock Exams, and Daily Challenge from any screen.
- **Live Reading Scale (`A-` / `100%` / `A+`)**: Adjusts text scale between `85%` and `125%` and persists your preference locally.
- **Auto-Hides Cleanly** during Fullscreen Exam Focus Mode and PDF exports.

### 3. 🎯 Exam Focus Mode & Accidental-Close Guard
- Enter **Fullscreen Focus Mode** (`F11` or the in-exam **Focus Mode** button) during Timed Mock Exams (`/exams`).
- Blocks accidental `Ctrl+R` / `F5` reloads and shows a native confirmation prompt before closing an active timed exam.

### 4. 📄 One-Click A4 PDF Scorecard Export
- Save any attempt scorecard & mathematical explanation sheet as a clean, print-optimized A4 PDF (`Ctrl+Shift+P` or **Save PDF** on `/results/[attemptId]`) with sidebars and titlebar automatically hidden.

### 5. 🔐 System-Browser Google Sign-In
- Avoids Google's embedded-webview OAuth restriction by launching the user's real browser to `https://medhavi-nine.vercel.app/desktop-auth` and completing a single-use `127.0.0.1` loopback POST handshake protected by a 32-byte timing-safe CSRF `state` token.

### 6. 🔔 System Tray, Native Alerts & Auto-Updates
- **System Tray Launcher**: Quick jump to any study section plus optional *"Keep Running in Tray on Close"*.
- **Native Windows Toast Alerts**: Real-time streak & admin announcements via `AppUserModelId` (`bd.medhavi.desktop`).
- **Offline Auto-Reconnect**: Branded bilingual offline screen automatically reloads once internet connectivity returns.
- **Zero-Cost Auto-Updates**: Powered by `electron-updater` + GitHub Releases (exam-safe — never interrupts an active mock exam).

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+1` – `Ctrl+5` | Jump to Dashboard, Question Bank, Practice, Mock Exams, or Daily Challenge |
| `F11` *(macOS: `Ctrl+Cmd+F`)* | Toggle Fullscreen Focus Mode |
| `Ctrl+Shift+P` | Export current page / scorecard as A4 PDF |
| `Ctrl+Shift+=` / `Ctrl+Shift+-` | Increase / decrease Comfort Study reading text size |
| `Alt+Left` / `Alt+Right` | Navigate Back / Forward |
| `Ctrl+R` | Reload *(disabled during active Exam Focus Mode)* |

---

## 🛡️ Security Architecture

- **Strict Electron Hardening**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `allowRunningInsecureContent: false`.
- **Self-Contained Sandboxed Preload**: Zero relative `require()` calls in compiled `dist/preload/index.js` (verified by automated regression tests).
- **Origin & IPC Validation**: Strict origin allowlist (`https://medhavi-nine.vercel.app` in packaged builds), per-handler `senderFrame.url` verification, `http:`/`https:`-only `shell.openExternal()`, and minimal Chromium permissions (`notifications`, `clipboard-sanitized-write`).

---

## 🗂️ Project Structure

```text
medhavi-desktop/
├── .github/workflows/
│   ├── ci.yml                     # Typecheck, lint, unit tests, build
│   └── release.yml                # Tag-triggered Win/macOS/Linux GitHub Releases
├── assets/
│   ├── icon.ico                   # 7-frame Windows icon (16px–256px)
│   ├── icon.png                   # 512x512 app icon
│   └── tray-icon.png              # 32x32 system tray icon
├── scripts/
│   ├── copy-renderer.mjs          # Copies CSS/JS/HTML renderer assets into dist/
│   ├── generate-icons.mjs         # Generates .ico/.png assets from source logo
│   └── launch-electron.mjs        # Clean dev/prod Electron launcher
├── src/
│   ├── main/                      # WindowManager, Security, GoogleAuth, IPC, Tray, Menu, Updater, StateStore
│   ├── preload/index.ts           # Hardened contextBridge exposing window.medhaviDesktop
│   ├── renderer/                  # desktop-theme.css, desktop-chrome.js, splash.html, offline.html
│   └── shared/ipc-types.ts        # Shared TypeScript IPC contract
├── tests/                         # 18 Vitest unit tests (security, OAuth loopback, state-store, preload sandbox)
├── electron-builder.yml           # NSIS, Portable, DMG, AppImage, DEB packaging config
└── package.json
```

---

## 🛠️ Local Development & Packaging

### Prerequisites
- Node.js `20+` or `22+`

### Install & Run
```bash
git clone https://github.com/bilash-biswas/medhavi-desktop.git
cd medhavi-desktop
npm install

npm run dev        # Launches against local Next.js server (http://localhost:3000)
npm start          # Launches against live production (https://medhavi-nine.vercel.app)
```

### Verify & Build Installers
```bash
npm run typecheck  # TypeScript check
npm run lint       # ESLint (main, preload, renderer chrome, tests, scripts)
npm test           # Runs all 18 Vitest unit tests
npm run build      # Compiles TypeScript and copies renderer assets
npm run dist:win   # Builds Windows NSIS Setup + Portable .exe into release/
```

### Publish a New Multi-OS Release
Update `version` in `package.json`, commit, and push a version tag:
```bash
git tag -a v1.1.1 -m "Medhavi Desktop v1.1.1"
git push origin v1.1.1
```
GitHub Actions ([release.yml](.github/workflows/release.yml)) automatically prepares the GitHub Release and uploads Windows, macOS, and Linux installers plus auto-update metadata.

---

## 🌐 Medhavi Ecosystem

- **Web Platform (Next.js 16 + Firebase)**: [bilash-biswas/studyhub](https://github.com/bilash-biswas/studyhub) — [medhavi-nine.vercel.app](https://medhavi-nine.vercel.app)
- **Android Mobile App (Flutter)**: [bilash-biswas/medhavi-mobile](https://github.com/bilash-biswas/medhavi-mobile)
- **Desktop App (Electron)**: [bilash-biswas/medhavi-desktop](https://github.com/bilash-biswas/medhavi-desktop)

---

## 📄 License

[MIT License](LICENSE) — free to use for personal, academic, and non-commercial educational purposes.
