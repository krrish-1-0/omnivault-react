# OmniVault React v4 — Universal Auto-Saving Workspace

OmniVault is a 100% client-side, zero-backend universal workspace built with **React 19, TypeScript, Vite, and Tailwind CSS**.

## Features
- **Instant Auto-Save & Live Cross-Tab Sync:** Auto-saves every edit, checklist toggle, CSV cell, folder, and preference to `IndexedDB` + `localStorage` fallback, with live sync across open browser tabs via `BroadcastChannel`.
- **Quick Capture & Voice Dictation:** Type notes, URLs, code, CSV, or `- [ ]` tasks, or dictate with Voice-to-Text (`SpeechRecognition`).
- **Smart Auto-Categorization:** Automatically sorts items into 8 categories (*Notes, Data/CSV, Code, Tasks, Media, Slides/PDF, Links, Finance*).
- **Built-in Sketchpad:** Draw diagrams on an HTML5 canvas with brush sizes, eraser, undo, and save directly as PNG.
- **Interactive CSV Spreadsheet Editor:** Edit cells inline, add rows/columns, and sort columns.
- **Full-Screen Markdown Editor:** Formatting toolbar, Split Live Preview, Zen Focus Mode, Read Aloud (TTS), Version History snapshots, and Recoverable Trash Bin.
- **10-Format Universal Exporter:** Export to PDF, PPTX, CSV, DOC, MD, TXT, HTML, JSON, Original Binary, and Bulk/Workspace ZIP.
- **Universal `#share=` Links & JSON Backup/Restore.**

## Development
```bash
npm install
npm run dev
npm run build
```
