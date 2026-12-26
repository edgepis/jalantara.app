# DESIGN.md — Jalantara Visual System

## Design Read
Civic road-damage reporting platform and public-works operations workspace for Banjarbaru and Kalimantan Selatan citizens and officers, crafted in a **Civic Cartography** visual language.

Dial: `ENERGY 2 / RHYTHM 2 / MOTION 1`

## Core Identity & Rationale (R-31)
- **Color:** Asphalt Navy (`#0E223D`), Warm Survey Stone (`#F5F4EF`), Crisp Paper (`#FFFFFF`), and Road-Marking Amber (`#F2B705`) echo real Indonesian road signage and field survey maps while maximizing outdoor legibility on sunlit phones.
- **Typography:** `Plus Jakarta Sans` gives crisp geometric-humanist readability tailored to Indonesian copy and strong typographic hierarchy; `IBM Plex Mono` is reserved strictly for coordinates, report IDs, timestamps, and tabular counts (never decorative headings).
- **Layout:** Every screen centers on one primary job (explore/report on public home, track/fix on citizen pages, triage/update on admin workspace), using varied section compositions on the landing page without repetitive card grids or fake mockups.
- **Spacing & Surface:** Warm stone ground (`#F5F4EF`) with crisp bordered white surfaces (`#FFFFFF`) and restrained elevation (shadow reserved only for floating map overlays and popovers) keeps content grounded and scannable.
- **Status System:** Six semantic status badges pair text labels with distinct hue-and-dot markers synchronized 1:1 with OpenStreetMap markers so citizens and officers scan state without guessing.
- **Motion:** `MOTION 1` (purposeful hover, active, and disclosure transitions only; zero decorative loops; strict `prefers-reduced-motion: reduce` support).

## Verified WCAG 2.2 AA Token System
```css
:root {
  --ground: #F5F4EF;
  --surface: #FFFFFF;
  --surface-subtle: #ECEAE2;
  --ink: #0E223D;
  --ink-secondary: #334155;
  --ink-muted: #475569;
  --navy: #0E223D;
  --navy-mid: #163259;
  --navy-hover: #1B3D6E;
  --amber: #F2B705;
  --amber-hover: #DFA600;
  --link: #144587;
  --border-subtle: #D6D3C8;
  --border-control: #7A8BA0;
  --focus-light: #0E223D;
  --focus-dark: #F2B705;
  --danger: #B91C1C;
  --danger-ink: #991B1B;
  --danger-bg: #FEF2F2;
}
```

## Breakpoints & Accessibility Floor
- Three layout states: mobile (`< 640px`), tablet (`640px–1024px`), desktop (`> 1024px`), using `dvh` instead of `100vh`.
- Minimum `44px` touch targets on all interactive controls, base-layer `cursor: pointer`, visible high-contrast `:focus-visible` rings on both light (`15.97:1`) and dark (`8.78:1`) surfaces.
- Top-level semantic landmarks (`skip-link`, `<header>`, `<main id="main-content">`, `<footer>`), per-page `<title>`, and zero em dashes (`—`) in UI copy.
