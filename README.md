# SlowRead

A calm, distraction-free **RSVP (Rapid Serial Visual Presentation) Progressive Web App** designed for **kids, beginner readers, and readers with dyslexia (Legasthenie / LRS)** — as well as anyone who wants to read one word at a time at their own pace on phones and tablets (optimized for landscape mode).

**Live App:** https://silidev.github.io/SlowRead/

> **Kurzbeschreibung (Deutsch):** SlowRead ist eine kostenlose, offlinefähige Lese-App (PWA) für **Kinder**, **Leseanfänger** und Menschen mit **Legasthenie (LRS)**. Sie zeigt jeweils ein einzelnes Wort ruhig in der Bildschirmmitte an – bis hinunter zu **1 Wort pro Minute** oder komplett **manuell Wort für Wort** per Tippen.

## Why SlowRead? (Kids & Dyslexia / Kinder & Legasthenie)
Most RSVP apps are built purely for high-speed reading. SlowRead focuses on calm, accessible reading support:
- **1 WPM to 1000 WPM:** Slow all the way down to 1 word per minute for kids learning to read or readers with dyslexia, or speed up as much as you like.
- **Manual Word-by-Word Stepping:** Pause and tap forward/backward one word at a time — with an optional **rolling average WPM** display (configurable window in Advanced settings) to track reading progress gently.
- **Word-Length Slowdown:** Adjustable `0%–100%` slider gives longer words proportionally more time.
- **Auto-Shrink Long Words:** Automatically scales down long words so nothing is ever clipped horizontally.
- **Dyslexia-Friendly Display:** Single-word focus eliminates line-skipping and visual crowding; includes OpenDyslexic-friendly font, optional ORP anchor letter, high-contrast & sepia themes, punctuation/paragraph pauses, and sentence context when paused.
- **Offline Library & Backups:** Stores books and per-book reading positions permanently in **IndexedDB** (with clipboard paste, `.txt`, `.md`, and `.epub` import) plus full JSON backup & restore (Merge or Replace).
- **Bilingual UI:** English and German (`auto`, `en`, `de`).

## Development

```bash
npm install
npm run dev
npm test
npm run build
```
