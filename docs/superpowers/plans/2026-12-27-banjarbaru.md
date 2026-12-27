# Banjarbaru 3D Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a reversible scroll journey through central Banjarbaru on the existing Indonesian landing page.

**Architecture:** Author a compact local city asset in metres, with east along X, up along Y and north along negative Z. Drive a perspective camera from the sticky section's scroll progress. Keep reports server-fetched and separate from the illustrative scene.

**Tech Stack:** Blender, OpenStreetMap, Three.js, Next.js App Router, GSAP, React Leaflet.

**Spec:** [Menyusuri Banjarbaru](../specs/2026-12-27-banjarbaru-design.md)

## Global Constraints

Use one northbound route of about 430 m, labelled illustrative, with OpenStreetMap attribution.
Use the same model for the static fallback and avoid generated image backdrops.
Respect reduced motion, existing account roles, and private initial photos.
Aim for 30 fps on a mid-range phone. Browser emulation only verifies layout and functionality.

## Review Focus

- Reverse scrolling must reproduce the same camera pose.
- Missing WebGL or model data must leave an actionable page.
- Direct #peta links must survive asynchronous loading.
- Empty, filtered and failed data require distinct actions.
- Map interaction must not change counts or prevent page scrolling.

## Task 1 — City and camera

Files: public/art/banjarbaru.glb, src/components/three/route.ts, tests/route.test.ts.
Interface: cameraAt(progress: number) returns position and target in Three.js metres.

- [x] Assert initial altitude, return path, no below-ground samples, near-ground section and north-up finish. Run npm test before implementing and verify missing module.
- [x] Build the curve and model roads, buildings, landscape and street details along the two OSM ways. Check scene bounds and attribution.
- [x] Run npm test and commit only the task files.

## Task 2 — Interactive journey

Files: replace TopographicTerrainStage.tsx with src/components/three/Journey.tsx and renderer.ts, update MonolithLandingShell.tsx, MonolithHeader.tsx, monolith.css and public/art/banjarbaru.webp.
Interface: Journey renders the hero, links and controls and loads the scene asynchronously.

- [x] Check the old page lacks the journey controls. Implement on-demand rendering with resource cleanup and reversible native scrolling.
- [x] Capture the opening frame for fallback. Verify WebGL disabled, missing asset and reduced motion in Chromium.
- [x] Check route landmarks, reverse motion, account menus and direct #peta navigation on narrow and wide viewports. Commit the journey.

## Task 3 — Public map and completion

Files: src/app/page.tsx, src/components/PublicMapExplorer.tsx, src/components/monolith/BeforeAfterAsphaltSlider.tsx and landing styles.
Interface: use existing reports and regionNames props. Keep selection local to the public explorer.

- [x] Verify current error state lacks retry. Use one server read and render recovery, empty and no-match states.
- [x] Fit filtered points and expose the synchronized list, individual selection, reset view and public detail links. Disable wheel zoom.
- [x] Test the filtered list with fixtures, actual unconfigured backend, photo controls and keyboard shortcuts. Run npm test, npm run lint, npm run build and git diff --check. Commit the finishing changes.
