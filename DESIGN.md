---
title: The Winchester Grimoire — Indie Horror & Leather Journal Design Contract
palette:
  background: "#080605"
  surface: "#110c09"
  parchment: "#e6d4b1"
  ink_light: "#ede1cd"
  ink_amber: "#e6b422"
  ink_sepia: "#1d140d"
  accent_blood: "#8b0000"
  accent_blood_bright: "#c92a2a"
  accent_dean_blue: "#5cacee"
typography:
  display: "Cinzel Decorative, Georgia, serif"
  editorial: "IM Fell English, Georgia, serif"
  typewriter: "Courier Prime, Courier New, monospace"
  handwritten: "Caveat, cursive"
---

# DESIGN.md — The Winchester Grimoire

## Visual World & Grounding
Rooted directly in `huntersjournal.neocities.org`, `waywardson.online`, `horrorgifs`, `funch.neocities.org`, and `crybaby.moe`:
- **Zero SaaS Chrome:** No Lucide icon libraries, no floating status/telemetry pills, no rounded pill tabs, no exposed AI sliders/checkboxes on the main desk.
- **Sharp Artifact Geometry (`0px` radius):** Raw `1px solid #8b0000` dark translucent journal cards with folded dark paper corners and blurred bloodstains, `2px inset #8b0000` section dividers (`waywardson.online`), and plain uppercase `'Courier Prime'` navigation links that reveal `1px dashed #e6b422` borders on hover (`huntersjournal.neocities.org`).
- **Tactile Physical Props:** Real yellowed parchment replies taped into the dark leather journal, 3-ring brass binder clippings, a 2-page open parchment grimoire with brass clasps, and a 3D-tilting replica of Dean Winchester's homemade perfboard EMF meter.

## Accessibility & Craft Floor
- Body & parchment contrast ≥ 4.5:1 (`#ede1cd` on `#110c09`, `#1d140d` on `#e6d4b1`).
- Honor `@media (prefers-reduced-motion: reduce)` across all horror atmosphere animations.
- Mobile inputs ≥ `16px` font-size to prevent iOS zoom; zero horizontal overflow at `375px` and `1440px`.

## Learned Taste Rules
- **Never use Mirror80 / clean architectural / graph-paper styling** — keep the UI strictly dark gothic horror, aged leather, and yellowed vintage parchment.
- **No decorative clutter:** Do not add peeking vinyl records, bottom 88×31 badge strips, fake visitor hit counters (`SOULS LOGGED`), `Salt & Burn Log` buttons, `Full Codex` shortcut buttons, or character subtitle/classification lines inside selector plaques.
- **No AI/developer metadata on messages:** Omit `HUNTER DISPATCH // TYPEWRITER`, `FIELD TRANSCRIPT //`, and `TOK/S` telemetry pills from the main interface.
- **Authentic physical props over generic widgets:** The EMF meter must look and behave like Dean's real soldered perfboard prop (green PCB, 5 top red LEDs, red-wound antenna, copper coil, yellow-to-red `LOW`/`DANGER` dial, center-pivoting spring needle).
