# DESIGN.md | Jalantara Visual System (Topographic Monolith)

## Design Read
Original civic road-damage reporting and public-works tracking platform for Banjarbaru and Kalimantan Selatan. Built around a **Topographic Monolith** visual language: full-bleed dark-graphite 3D contour terrain & illuminated arterial road network, draggable Before/After asphalt proof slider, and live OpenStreetMap public explorer with ultra-minimal copy.

Dial: `ENERGY 3 / RHYTHM 3 / MOTION 2` (Landing Page 3D Topographic Monolith), `ENERGY 2 / RHYTHM 2 / MOTION 1` (Citizen & Admin workspaces).

## Core Identity & Rationale (R-31)
- **Color:** Deep Slate Graphite (`#11151C`), Chalk Paper (`#F6F6F3`), Warm Survey Stone (`#F5F4EF`), Road-Marking Amber (`#F2B705`), and Asphalt Navy (`#0E223D`) combine geospatial clarity on the landing page with outdoor-legible civic workspaces.
- **Typography:** `Inter Tight` (tight-tracked architectural grotesk for headlines), `Geist` (crisp UI controls, navigation, and forms), and `IBM Plex Mono` (coordinates, tabular metrics, and report IDs).
- **3D Centerpiece (Three.js):** Procedural 3D elevation relief mesh with a custom GLSL topographic contour-line shader, illuminated arterial road network hugging the elevation field, and interactive luminous vertical status spires (`Rusak`, `Dikerjakan`, `Selesai`) with camera orbit filtering and explicit `Jeda 3D` / `Putar 3D` controls.
- **Visual Proof First:** An interactive draggable Before/After road-surface slider communicates Jalantara's entire loop in two seconds without walls of prose.
- **Accessibility:** WCAG 2.2 AA contrast across all light and dark surfaces, `>= 44px` interactive controls, adaptive `:focus-visible` outlines, keyboard-operable range slider, and clean `prefers-reduced-motion: reduce` support.
