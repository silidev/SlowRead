# SlowRead — AGENTS.md

## Domain & Product Quirks
- **Kid-friendly RSVP:** Unlike typical speed readers that start at 150–200 WPM, SlowRead explicitly supports reading speeds down to **1 WPM** as well as manual word-by-word stepping (`stepBackward` / `stepForward`) while paused.
- **Word-length timing formula (`src/engine/timing.ts`):**
  - `wordLengthWeight` (`0`–`100` %) scales display duration proportionally to letter count relative to a 5-letter reference word (`ratio = clamp(letterCount, 1, 20) / 5`, `factor = max(0.4, 1 + (weight/100) * (ratio - 1))`).
  - Relative scaling is intentional so it works identically at 1 WPM and 600+ WPM.
- **Auto-shrink text fitting (`src/ui/fitText.ts`):**
  - When ORP is enabled, the anchor letter is locked to 50% horizontal center (`grid-template-columns: 1fr auto 1fr`), so both the left and right halves of the word must fit inside `50%` of the usable stage width. Long German compound words shrink dynamically to prevent horizontal clipping.

## Persistence Architecture
- **IndexedDB (`slowread-db`, store `books`):** Stores full book texts and persistent per-book reading positions (`currentIndex`). Avoids the ~5 MB `localStorage` limit.
- **localStorage (`slowread-settings`, `slowread-active-book-id`):** Stores lightweight settings synchronously so theme/font apply on first paint without flash.
- **Backup schema (`schemaVersion: 1`):** JSON exports include both `settings` and `books` (with positions). Restore supports `merge` (newer `updatedAt` wins per book ID) and `replace`.

## Hosting & PWA
- `vite.config.ts` uses `base: './'` so the built PWA works both at root and under a GitHub Pages subpath.
- Offline `.epub` import uses `fflate` + `DOMParser` completely client-side.
