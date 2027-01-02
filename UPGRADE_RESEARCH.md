# Deep Competitor Research & Upgrade Plan — `omnivault-react`

**Brand Family:** Deep Productivity  
**Purpose:** Calm, local-first auto-saving personal knowledge vault and structured notes workspace.  
**Branch:** `upgrade` (branched fresh from `main`; `main` untouched)

## 1. Top 5 Competitors Studied
1. **Obsidian**
2. **Notion**
3. **Bear Notes**
4. **Apple Notes**
5. **Standard Notes**

## 2. Key Patterns Adopted (Original Implementation)
- **Keyboard-first velocity** (inspired by Linear, Raycast, Excalidraw): Instant `Ctrl+K` / `Cmd+K` Command Palette with action search and cross-studio app switching.
- **Distraction-free focus** (inspired by Readwise Reader, Lichess, Calm): One-tap / `Alt+F` Fullscreen Zen Mode and clean viewport ergonomics.
- **Resilient local-first feedback** (inspired by LocalSend, PairDrop, Obsidian): Automatic online/offline status notifications so users know local data stays safe.
- **Accessibility & Technical SEO** (WCAG 2.2 AA): Skip-to-content navigation, high-contrast `:focus-visible` rings, `prefers-reduced-motion`, canonical tags, OpenGraph/Twitter metadata, JSON-LD schema, `robots.txt`, `sitemap.xml`, and HSTS + tailored `Permissions-Policy` headers.

## 3. Upgrades Shipped in This Repo
- Ctrl+K Command Palette
- Zen Writing Mode (Alt+F)
- Offline-safe connection status toast
- Full SEO + JSON-LD + HSTS
