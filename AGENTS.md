# AGENTS.md — Helium Tools Design & Motion Engineering Rules

## Repo Architecture
- **`heliumtools-pages/`** is the deployed Cloudflare Pages static suite (27 zero-dependency HTML/CSS/JS pages, clean pretty URLs via `_redirects` & `_headers`).
- **`src/`** holds the legacy TypeScript/Vite captions build (`src/motionTokens.ts` exports shared motion tokens for any TS/React code).
- Run `node scripts/verify-suite.mjs` after every edit to validate syntax, links, JSON-LD, icons, and rules.

## Aesthetic & Anti-Slop Rules
- **Dark mode**: pure OLED `#000000` background, `#0A0A0A` elevated surfaces, `1px` hairline borders (`rgba(255, 255, 255, 0.08)`), `10px–14px` squircle corners.
- **Light mode**: keep crisp white/subtle neutral surfaces synchronized with the Cobalt accent.
- **Typography**: `Bricolage Grotesque` / `Inter` / `JetBrains Mono` for specs & keyboard shortcuts.
- **Icons**: Google Material Symbols Rounded only. **Never** install or use `lucide-react` / Lucide icons.
- **Zero AI clichés**: no neon glow blobs, no cursor spotlights, no emoji bullets, no AI sparkle icons (`auto_awesome`), no humans/faces in illustrations, no em dashes (`—`) outside `captions.html`.

## Motion Ruleset ("macOS Smoothness")
1. **Real curves only**: **never** use CSS `ease-in` for UI interactions.
   - Drawers / sheets / toasts: `cubic-bezier(0.32, 0.72, 0, 1)` (`SHEET_EASE`).
   - Entering / switching UI elements (tabs, buttons, popovers): `cubic-bezier(0.22, 1, 0.36, 1)` (`FAST_EASE`).
2. **Speed creates perceived quality**: keep UI transitions under `300ms` (`150–200ms` on tabs, buttons, popovers; `360–420ms` only for sheets, modals, and toasts).
3. **Springs for interruptible states**: use `UI_SPRING = { type: "spring", stiffness: 320, damping: 30 }` in Motion/React or velocity-friendly transitions for tabs/morphs.
4. **Compositor properties only**: animate `transform`, `opacity`, and `clip-path` only — never `width`, `height`, `padding`, or `margin`.
5. **Craft details**: never animate from `scale(0)` (start from `scale(0.95)` + `opacity: 0`), add subtle press scale (`scale(0.98)`) on buttons, honor `prefers-reduced-motion: reduce`, and keep high-frequency/keyboard actions instant.

## Visual Verification
Before declaring UI changes complete, capture and inspect desktop (`1440px`) and mobile (`390px`) screenshots via Edge CDP across `/`, `/explore`, and `/captions`, checking header wrapping/truncation, OLED border contrast, and spacing rhythm.
