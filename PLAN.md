# Phase 3: Plan — OmniVault Drive (`omnivault-react`)

**Date:** 2027-01-02  
**Branch Strategy:** Backup on `backup-before-redesign`, build on `redesign-2027`.

## 1. Visual Identity & Design System Overhaul (Full Redesign)
Replacing the banned generic purple/indigo-cyan gradient and dual radial glows with a calm, high-precision **Architectural Carbon & Warm Copper** identity tailored to long-form prompt curation, reading, and filing:

| Token | Dark Mode (Default) | Light Mode (`html.light`) |
|---|---|---|
| Canvas (`--bg-app`) | `#0d0e11` (Deep Carbon) | `#f6f5f0` (Studio Parchment) |
| Sidebar (`--bg-sidebar`) | `#121418` | `#ffffff` |
| Surface (`--bg-surface`) | `#17191e` | `#ffffff` |
| Elevated (`--bg-elevated`) | `#1d2026` | `#ffffff` |
| Hairline Border (`--border-subtle`) | `rgba(255, 255, 255, 0.08)` | `rgba(24, 24, 27, 0.09)` |
| Primary Text (`--text-primary`) | `#f4f4f5` (Zinc 100) | `#18181b` (Zinc 900) |
| Secondary Text (`--text-secondary`) | `#c4c4cc` | `#3f3f46` |
| Muted Text (`--text-muted`) | `#9496a1` (>= 5.8:1 on `#17191e`) | `#52525b` (>= 6.7:1 on `#ffffff`) |
| Primary Accent (`--accent`) | `#f59e0b` (Warm Amber-Copper) | `#b45309` (Burnished Copper) |
| Primary CTA Fill (`--accent-solid`) | `#f59e0b` with `#0d0e11` ink (> 9.5:1 AAA) | `#b45309` with `#ffffff` ink (> 5.0:1 AA) |
| Ambient Glow | Removed (clean flat architectural canvas) | Removed |

- **Typography:** Non-blocking Google Fonts (`Inter`, `Newsreader`, `JetBrains Mono` with `display=optional` and async `<link media="print" onload="this.media='all'">`).
- **Spacing & Density:** Strict 4px grid, crisp 1px borders, subtle `tabular-nums`, refined radius hierarchy (`10px` controls, `12px` cards, `16px` modals), no flashy hover lift shadows.

## 2. Prioritized Improvements (Ranked by Visitor Benefit)
1. **Full Visual Redesign & Contrast Elevation (`src/index.css`, `HeaderBar.tsx`, `Sidebar.tsx`, `QuickCapture.tsx`, `DriveFolderView.tsx`, `ItemCard.tsx`):**
   - Replace generic purple/blue neon gradients and ambient blobs with the Architectural Carbon & Warm Copper system.
   - Ensure all muted labels, sync status pills, badges, and buttons meet WCAG 2.2 AA (`>= 4.5:1` text, `>= 3:1` UI).
2. **Performance & Bundle Splitting (`index.html`, `src/App.tsx`, `vite.config.ts`):**
   - Make Google Fonts completely non-render-blocking (`display=optional` + async print swap).
   - Lazy-load heavy on-demand modals and views (`ItemEditorModal`, `SketchpadModal`, `TemplatesModal`, `ShareModal`, `HelpModal`, `CommandPaletteModal`, `InsightsView`) via `React.lazy` + `Suspense` to cut initial JS parse/TBT and speed up LCP.
   - Use `useDeferredValue` on `searchQuery` for snappy INP while typing.
3. **Accessibility Audit Fixes (`HeaderBar.tsx`, `QuickCapture.tsx`, `DriveFolderView.tsx`, `Sidebar.tsx`, `Modals.tsx`):**
   - Add explicit `aria-label` to every icon-only button (sidebar toggle, grid/list toggle, voice dictation, upload, sketchpad, templates, folder actions, clear selection).
   - Add `role="dialog"` and `aria-modal="true"` to modals, `aria-pressed` on view mode buttons, and `>= 44px` touch targets on mobile.
4. **SEO, PWA & Security Hardening (`index.html`, `public/og-card.svg`, `public/robots.txt`, `public/sitemap.xml`, `vercel.json`):**
   - Add `canonical`, `og:image`, `twitter:image`, `mobile-web-app-capable`, `robots.txt`, and `sitemap.xml`.
   - Harden `vercel.json` with `Strict-Transport-Security`, `Permissions-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, and immutable caching on `/assets/*`.

## 3. Strict Data & Feature Preservation Guarantee
- **Zero changes** to IndexedDB (`omnivault_react_db`, v1, store `workspace`, key `root_v4`), `localStorage` fallback (`omnivault_react_workspace_v4`), BroadcastChannel (`omnivault_react_live_sync`), or Cloudflare Workers KV API (`omnivault-sync.krrishkaptan.workers.dev/state`).
- **All features preserved:** My Drive folder hierarchy & breadcrumbs, drag-and-drop items/folders, auto-arrange unfiled, Quick Capture + voice dictation + file drop/upload, Grid/List view toggle, Pin/Star/Trash/Restore/Duplicate/Copy/Move/Bulk Actions, ZIP & JSON backup export/import, Command Palette (`Ctrl+K`), Item Editor (Markdown/Code/CSV/Checklist/Version History), Sketchpad, Templates, Share/Sync modal, Insights view, Dark/Light theme toggle, and Return to Profiles Hub link.
