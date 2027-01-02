# Phase 2: Research — OmniVault Drive (`omnivault-react`)

**Date:** 2027-01-02  
**Category:** Deep Productivity Tools — Personal AI Prompt Library, Cloud Drive & PKM Workspace

## 1. Domain UX & Workflow Best Practices
- **10-second capture / 60-second retrieval:** Leading personal knowledge management (PKM) systems prioritize an instant capture landing spot (quick bar + voice + drag-and-drop) paired with sub-minute retrieval via keyboard-first search (`/`, `Ctrl+K`) and lightweight folder/tag organization rather than deep folder nesting.  
  *Source:* [Atlas Workspace — Personal Knowledge Management (2026): The Practical Guide](https://www.atlasworkspace.ai/blog/personal-knowledge-management)
- **Personal AI Prompt Library Ergonomics:** High-reuse prompt libraries focus on one-click copy, clear length/character indicators, scannable folder groupings, template galleries, and fast filtering without decorative chrome competing with prompt content.  
  *Source:* [Prompt Architects — How to Build a Personal AI Prompt Library (2026)](https://prompt-architects.com/blog/16-build-personal-ai-prompt-library)
- **Local-First + Cloud Sync Transparency:** Users trust local-first workspaces (IndexedDB + `localStorage` fallback + BroadcastChannel + Cloudflare KV sync) when sync state (`Saved`, `Saving`, `Offline`, `Retry Sync`) is unmistakably legible, high-contrast, and never loses edits.  
  *Source:* [Obsibrain — Knowledge Management Best Practices](https://www.obsibrain.com/blog/knowledge-management-best-practices/)

## 2. Visual Identity & Design System Direction
Per `design-contract.md` (**Deep Productivity Tools** family):
- **Eliminate generic AI purple/indigo-cyan neon gradients:** The current stylesheet (`linear-gradient(135deg, #5b5ef4 0%, #7c3aed 55%, #0ea5e9 100%)` + dual radial ambient glows) reads as generic AI-tool styling and reduces visual calm during long reading/editing sessions.
- **New Distinct Identity — Architectural Carbon & Warm Copper-Amber (Dark) / Studio Parchment & Deep Ink (Light):**
  - **Dark Mode (Default):** Deep Carbon Charcoal (`#0e0f11`), Slate-Carbon Sidebar (`#131518`), Crisp Surface Cards (`#171a1e`), Hairline 1px borders (`rgba(255,255,255,0.08)`), Primary Accent **Warm Copper-Amber** (`#d97706` / `#f59e0b` with dark ink `#0e0f11` on solid primary CTAs for > 8:1 WCAG AAA contrast!), and zero decorative radial background glows.
  - **Light Mode:** Editorial Studio Parchment (`#f7f6f2`), Pure White Sidebar & Cards (`#ffffff`), Ink Text (`#18181b`), Deep Burnished Copper Accent (`#b45309` with `#ffffff` ink for > 5.0:1 contrast).
  - **Typography:** Non-blocking Google Fonts (`Plus Jakarta Sans` / `Inter` + `Newsreader` + `JetBrains Mono` loaded with `display=optional` and async media swap) so first paint is never blocked and CLS stays `0`.

## 3. Performance, Accessibility, SEO & Security Best Practices
- **React + Vite Core Web Vitals & INP:** Use `React.lazy` + `Suspense` for heavy on-demand modals (`ItemEditorModal`, `SketchpadModal`, `TemplatesModal`, `ShareModal`, `HelpModal`, `CommandPaletteModal`, `InsightsView`) and `useDeferredValue` for search filtering so initial JS evaluation and TBT stay minimal and typing stays < 200ms INP.  
  *Source:* [DEV Community — Core Web Vitals & INP Optimization for React Apps (2026)](https://dev.to/stacknotice/core-web-vitals-inp-optimization-for-react-apps-2026-2m12)
- **Accessibility (WCAG 2.2 AA):** Explicit `aria-label` on every icon-only button (`HeaderBar` sidebar toggle, grid/list view switches, `QuickCapture` voice/upload/sketch/template buttons, `ItemCard` action buttons, `DriveFolderView` toolbar controls), `role="dialog"` + `aria-modal="true"` on modals, `>= 4.5:1` contrast across muted text and status pills, and `44x44px` minimum mobile tap targets.
- **SEO & Security Hardening:** Add `canonical`, `og:image` (`og-card.svg`), `robots.txt`, `sitemap.xml`, `mobile-web-app-capable`, `Strict-Transport-Security`, `Permissions-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, and immutable caching on `/assets/*` in `vercel.json`.
