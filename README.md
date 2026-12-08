# Medhavi Desktop (মেধাবী ডেস্কটপ)

Official cross-platform **Electron + TypeScript** desktop application for **[Medhavi (মেধাবী)](https://medhavi-nine.vercel.app)** — BCS, Bank & Government Job preparation platform for Bangladesh.

## Highlights

- **Hybrid Live Shell**: Always runs the latest production Medhavi web app (`https://medhavi-nine.vercel.app`) with full Timed Mock Exams (`/exams`), KaTeX math, Bengali typography (`Hind Siliguri`), Live Quiz, and Admin Console (`/admin`).
- **System-Browser Google OAuth**: Securely completes Firebase Google Sign-In in the user's real browser via `/desktop-auth` and a one-time `127.0.0.1` loopback POST callback with cryptographic `state` verification.
- **Exam Focus Mode & Close Guard**: Fullscreen exam mode (`F11` or in-exam toggle) that blocks accidental reload (`Ctrl+R`/`F5`) and prompts before closing an active timed exam.
- **One-Click A4 PDF Export**: Export scorecards & solutions via `Ctrl+Shift+P` or the in-app **Save PDF** button.
- **System Tray & Native Shortcuts**: Quick launch to Dashboard (`Ctrl+1`), Question Bank (`Ctrl+2`), Practice (`Ctrl+3`), Mock Exams (`Ctrl+4`), and Daily Challenge (`Ctrl+5`).
- **\$0 Auto-Updates**: Powered by `electron-updater` and GitHub Releases (`bilash-biswas/medhavi-desktop`).
- **Hardened Security**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict origin allowlisting, IPC sender validation, and external URL filtering.

## Development

```bash
npm install
npm run dev        # Launches against http://localhost:3000
npm start          # Launches against https://medhavi-nine.vercel.app
```

## Verification & Packaging

```bash
npm run typecheck
npm run lint
npm test
npm run dist:win   # Outputs Windows NSIS Setup + Portable .exe to release/
```

## Automated Multi-OS Releases

Push a version tag (e.g. `git tag v1.0.0 && git push origin v1.0.0`) to trigger `.github/workflows/release.yml`, which builds and uploads Windows (`.exe` NSIS + Portable), macOS (`.dmg` + `.zip`), and Linux (`.AppImage` + `.deb`) plus auto-updater manifests to GitHub Releases.
