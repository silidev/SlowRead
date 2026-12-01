# AGENTS.md — SlowRead

## Locations & Deployment
- Local repo: `L:\Dropbox\Prog\antigravity\SlowRead`
- GitHub repo: `https://github.com/silidev/SlowRead` (public, `gh` account `silidev`)
- Live PWA: `https://silidev.github.io/SlowRead/`
- Deployment: GitHub Actions `.github/workflows/deploy.yml` on push to `main` (`build_type: workflow`; `vite.config.ts` uses `base: './'`).
- Always push to `origin/main` after every change, because testing takes place in the published live PWA, and explicitly inform the user that the changes have been pushed.

## Product & UX Invariants
- Public repo: all tracked files/docs/comments in English; app UI is bilingual DE/EN (`auto`, `de`, `en` in `src/i18n/`).
- Target keywords to preserve in `index.html`, `vite.config.ts`, `README.md`, `src/i18n/{de,en}.ts`, and GitHub topics: kids / Kinder, dyslexia / Legasthenie / LRS.
- Speed range: `1–1000 WPM` (`1 WPM` required for beginner readers).
- Word-length timing (`src/engine/timing.ts`): `wordLengthWeight` (`0–100%`, slider + numeric value underneath in `src/ui/settingsModal.ts`), normalized to 5 letters (`ratio = clamp(letterCount, 1, 20) / 5`, `factor = max(0.4, 1 + (weight/100) * (ratio - 1))`).
- Manual stepping rolling WPM (`src/engine/manualPace.ts`): computed over `manualWpmWindowSec` (`5–300 s`, default `30 s`), configured under `#settings-advanced`, shown in `#manual-wpm-badge` while paused; cleared on play or book switch.
- Next-word button (`#btn-next-word` / `.ctrl-btn-next-word`): must remain 2× size (`112×92 px`, compact landscape `104×76 px`) and anchored flush right in `.controls-row`.
- Auto-shrink (`src/ui/fitText.ts`): shrinks long words to prevent clipping; with ORP enabled (`grid-template-columns: 1fr auto 1fr`), both halves must fit inside `50%` of usable stage width.
- Android standalone PWA viewport: do not use `100dvh` on `#app` or `.reader-shell` (Chromium WebAPKs can compute `100dvh` taller than the visible window above the 3-button nav bar, clipping the bottom controls). Keep `#app` as `position: fixed; inset: 0; height: 100%` and `.reader-shell` as `height: 100%`.

## Persistence
- IndexedDB: DB `slowread-db`, store `books` (`src/storage/db.ts`) — stores books and `currentIndex`.
- `localStorage`: keys `slowread-settings`, `slowread-active-book-id` (`src/storage/settings.ts`).
- Backup JSON (`src/storage/backup.ts`): `schemaVersion: 1`, includes `settings` + `books`; restore modes `merge` (newer `updatedAt` wins per `id`) and `replace`.
- Offline `.epub` import: `src/importers/epubImporter.ts` (`fflate` + `DOMParser`).

## Environment & Test Quirks
- Shell: Windows PowerShell 5.1 (no `&&`; use `;` or `if ($?)`).
- `tsconfig.json` excludes `@types/node`; `tests/assert.ts` derives paths from `import.meta.url` (do not import `node:path` or `node:url` in `tests/`).
- Commands: `npm test` (Vitest), `npm run build` (`tsc --noEmit && vite build`).
- Chrome `DevToolsActivePort` is not enabled by default on this host.
