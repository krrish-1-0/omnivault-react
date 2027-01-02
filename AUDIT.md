# Phase 1: Audit — OmniVault Drive (`omnivault-react`)

**Date:** 2027-01-02  
**Audited URL:** `http://127.0.0.1:4186/?vault=audit-preview-readonly` (isolated read-only vault key; production `vault=default` untouched)  
**Baseline Screenshots:** `_audit/before/mobile-360.png`, `_audit/before/tablet-768.png`, `_audit/before/desktop-1440.png`

## 1. Tech Stack & Architecture
- **Framework:** React `19.0.0` + TypeScript `~5.7.2` + Vite `6.1.0` + Tailwind CSS `4.1.0` (`@tailwindcss/vite`) + `lucide-react` `^0.475.0`.
- **Production Bundle (Before):**
  - `dist/index.html`: `2.63 kB`
  - `dist/assets/index-*.css`: `51.20 kB` (`10.31 kB` gzip)
  - `dist/assets/index-*.js`: `423.26 kB` (`119.63 kB` gzip — single monolithic chunk)

## 2. Complete Feature, Storage & API Inventory (Must Preserve 100%)
- **Storage & Sync (DO NOT ALTER KEYS OR SCHEMA):**
  - IndexedDB: `omnivault_react_db`, version `1`, store `workspace`, key `root_v4`
  - `localStorage` fallback: `omnivault_react_workspace_v4`
  - Cross-tab sync: `BroadcastChannel('omnivault_react_live_sync')`
  - Cloud sync API: `https://omnivault-sync.krrishkaptan.workers.dev/state?vault=<key>`
- **Views & Navigation:** My Drive (`all`), Folder hierarchy (`folder:<id>`), Recent, Pinned, Starred, Insights, Trash.
- **Core Features:**
  - Full-height collapsible Sidebar with folder tree, drag-and-drop reparenting/item moving, inline folder create/rename/delete, theme toggle (`dark`/`light`), Backup menu (ZIP export, JSON backup export/import), Sync modal, Help modal.
  - HeaderBar with global search (`/` shortcut), Command Palette trigger (`Ctrl+K`), Return to Profiles Hub link (`https://my-website-profiles.vercel.app`), Cloudflare sync status pill & manual sync button, Grid/List view switcher, New dropdown (Note, Checklist, CSV, Sketchpad, Templates, Upload).
  - QuickCapture bar with Enter-to-save, Web Speech API voice dictation, file upload, sketchpad, templates, and mobile search.
  - DriveFolderView with drop-target breadcrumbs, folder color/icon picker, home folders-only toggle, auto-arrange unfiled items.
  - ItemCard (Grid & List modes) with one-click Copy, Pin, Star, Move to Folder, Duplicate, Trash/Restore/Delete, inline checklist toggling, tag filtering.
  - Bulk Selection Bar (ZIP export, Move to folder, Trash/Restore, Clear).
  - Modals: `ItemEditorModal` (Markdown preview/edit, serif/mono modes, CSV viewer, version history), `CommandPaletteModal`, `SketchpadModal`, `TemplatesModal`, `ShareModal` (URL hash sharing + vault link), `HelpModal`.
  - Global drag-and-drop file upload overlay + toast notifications.

## 3. Baseline Lighthouse Scores & Core Web Vitals
| Category / Metric | Baseline | Target | Status |
|---|---|---|---|
| Performance | **93** | 90+ | Pass (improvable) |
| Accessibility | **100** | 95+ | Pass |
| Best Practices | **100** | 95+ | Pass |
| SEO | **91** | 95+ | **FAIL (`robots-txt`)** |
| First Contentful Paint (FCP) | `2.0 s` | < 1.8 s | Needs work |
| Largest Contentful Paint (LCP) | `2.0 s` | < 2.5 s | Pass |
| Total Blocking Time (TBT) | `230 ms` | < 200 ms | Needs work |
| Cumulative Layout Shift (CLS) | `0` | < 0.1 | Pass |

## 4. Specific Defects Identified
1. **SEO Failure (`robots-txt`):** Missing `public/robots.txt` and `public/sitemap.xml`; SPA catch-all serves `index.html` for `/robots.txt`, dropping SEO to `91`. Missing `canonical`, `og:image`, `twitter:image`, and `mobile-web-app-capable`.
2. **Design System Violation (`src/index.css`):** Uses banned generic AI purple/indigo-cyan gradient (`linear-gradient(135deg, #5b5ef4 0%, #7c3aed 55%, #0ea5e9 100%)`) and dual radial ambient glows. Needs a full visual redesign into a distinct, calm **Deep Productivity** palette.
3. **Render-Blocking Fonts & Monolith JS Bundle:** `index.html` loads 3 Google Font families synchronously in `<head>` (`render-blocking-insight` fail), and `src/App.tsx` eagerly imports all modals and `InsightsView` into a single `423 kB` JS bundle (`unused-javascript` + `TBT 230ms`).
4. **Security & Cache Headers (`vercel.json`):** Lacks `Strict-Transport-Security`, `Permissions-Policy`, `Referrer-Policy`, `X-Content-Type-Options`, and immutable caching for `/assets/*`.
5. **Accessibility Polish:** Several icon-only buttons (`HeaderBar`, `QuickCapture`, bulk bar) rely on `title` without explicit `aria-label`; modals lack `role="dialog"` / `aria-modal="true"`; Grid/List toggles lack `aria-pressed`.
