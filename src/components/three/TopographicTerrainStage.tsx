"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type TerrainFilter = "all" | "damaged" | "progress" | "completed";

type SpireSpec = {
  id: string;
  filterGroup: Exclude<TerrainFilter, "all">;
  x: number;
  z: number;
  color: number;
  height: number;
};

const SPIRE_SPECS: SpireSpec[] = [
  { id: "cobalt", filterGroup: "damaged", x: -1.15, z: -1.75, color: 0x3b82f6, height: 2.35 },
  { id: "amber", filterGroup: "damaged", x: -0.05, z: 0.95, color: 0xf2b705, height: 2.65 },
  { id: "violet", filterGroup: "progress", x: 3.1, z: -1.35, color: 0xa855f7, height: 2.45 },
  { id: "emerald", filterGroup: "completed", x: 4.35, z: 1.4, color: 0x10b981, height: 2.5 },
];

const CAMERA_VIEWS: Record<
  TerrainFilter,
  { azimuth: number; polar: number; radius: number; target: [number, number, number] }
> = {
  all: { azimuth: -0.22, polar: 0.98, radius: 11.4, target: [0.35, 0.2, 0.1] },
  damaged: { azimuth: -0.34, polar: 0.92, radius: 9.2, target: [-0.6, 0.45, -0.3] },
  progress: { azimuth: -0.08, polar: 0.9, radius: 9.0, target: [2.5, 0.45, -1.1] },
  completed: { azimuth: -0.02, polar: 0.92, radius: 9.2, target: [3.4, 0.45, 1.0] },
};

function terrainElevation(x: number, z: number) {
  const ridgeMain = 1.45 * Math.exp(-((x - 1.4) ** 2 + (z + 4.8) ** 2) / 14.5);
  const ridgeEast = 0.95 * Math.exp(-((x - 6.6) ** 2 + (z + 2.2) ** 2) / 16.0);
  const ridgeWest = 0.55 * Math.exp(-((x + 5.8) ** 2 + (z + 3.4) ** 2) / 18.0);
  const undulations =
    0.2 * Math.sin(x * 0.42 + 0.5) * Math.cos(z * 0.36 - 0.3) +
    0.09 * Math.sin(x * 0.85 - z * 0.68);
  return ridgeMain + ridgeEast + ridgeWest + undulations;
}

function createContourTerrainMaterial() {
  return new THREE.ShaderMaterial({
    transparent: false,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vElev;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vElev = position.y;
        vNormalDir = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vElev;
      void main() {
        vec3 baseBg = vec3(0.067, 0.082, 0.11); // #11151C
        vec3 ridgeCol = vec3(0.118, 0.145, 0.195);

        vec3 lightDir = normalize(vec3(-0.45, 0.85, 0.35));
        float diffuse = max(dot(normalize(vNormalDir), lightDir), 0.0);
        vec3 terrain = mix(baseBg, ridgeCol, 0.25 + 0.55 * diffuse + clamp(vElev * 0.22, 0.0, 0.42));

        // Crisp procedural anti-aliased topographic contour lines
        float minorCoord = vElev * 9.5;
        float minorDist = abs(fract(minorCoord - 0.5) - 0.5) / max(0.0005, fwidth(minorCoord));
        float minorLine = 1.0 - smoothstep(0.0, 1.35, minorDist);

        float majorCoord = vElev * 1.9;
        float majorDist = abs(fract(majorCoord - 0.5) - 0.5) / max(0.0005, fwidth(majorCoord));
        float majorLine = 1.0 - smoothstep(0.0, 1.45, majorDist);

        vec3 contourMinorColor = vec3(0.24, 0.29, 0.37);
        vec3 contourMajorColor = vec3(0.42, 0.48, 0.56);

        terrain = mix(terrain, contourMinorColor, minorLine * 0.34);
        terrain = mix(terrain, contourMajorColor, majorLine * 0.45);

        // Smooth edge vignette + left-side calm framing for typography legibility
        float radialFade = 1.0 - smoothstep(5.5, 11.8, length(vWorldPos.xz - vec2(1.1, -0.4)));
        float leftCalm = smoothstep(-6.2, -1.6, vWorldPos.x);
        float mask = clamp(radialFade * (0.35 + 0.65 * leftCalm), 0.0, 1.0);

        vec3 finalCol = mix(baseBg, terrain, mask);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

function createSpireBeamMaterial(colorHex: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float verticalFade = pow(1.0 - vUv.y, 1.65);
        float baseGlow = exp(-vUv.y * 5.2) * 0.55;
        float alpha = clamp((verticalFade * 0.85 + baseGlow) * uIntensity, 0.0, 1.0);
        vec3 col = mix(uColor, vec3(1.0, 0.99, 0.95), exp(-vUv.y * 8.0) * 0.65);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createArterialRibbon(points: Array<[number, number]>, color: number, radius: number, opacity: number) {
  const curvePoints = points.map(([x, z]) => new THREE.Vector3(x, terrainElevation(x, z) + 0.04, z));
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const geo = new THREE.TubeGeometry(curve, 64, radius, 6, false);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
  });
  return new THREE.Mesh(geo, mat);
}

function createCollectorStreet(points: Array<[number, number]>) {
  const curvePoints = points.map(([x, z]) => new THREE.Vector3(x, terrainElevation(x, z) + 0.025, z));
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const sampled = curve.getPoints(32);
  const geo = new THREE.BufferGeometry().setFromPoints(sampled);
  const mat = new THREE.LineBasicMaterial({
    color: 0x4b5a70,
    transparent: true,
    opacity: 0.48,
  });
  return new THREE.Line(geo, mat);
}

export default function TopographicTerrainStage({
  filter,
  paused,
}: {
  filter: TerrainFilter;
  paused: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(() => {
    if (typeof document === "undefined") return false;
    try {
      const probe = document.createElement("canvas");
      const ctx = probe.getContext("webgl2") || probe.getContext("webgl");
      if (!ctx) return true;
      ctx.getExtension("WEBGL_lose_context")?.loseContext();
      return false;
    } catch {
      return true;
    }
  });

  const filterRef = useRef<TerrainFilter>(filter);
  const pausedRef = useRef(paused);

  useEffect(() => {
    filterRef.current = filter;
  }, [filter]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (webglFailed) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      const id = requestAnimationFrame(() => setWebglFailed(true));
      return () => cancelAnimationFrame(id);
    }

    renderer.setClearColor(0x11151c, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    container.innerHTML = "";
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x11151c, 0.042);

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    renderer.setSize(width, height, false);

    // 1. Procedural 3D Elevation Terrain with Custom GLSL Contour Lines
    const terrainGeo = new THREE.PlaneGeometry(24, 18, 128, 96);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      posAttr.setY(i, terrainElevation(x, z));
    }
    terrainGeo.computeVertexNormals();
    const terrainMesh = new THREE.Mesh(terrainGeo, createContourTerrainMaterial());
    scene.add(terrainMesh);

    // 2. Primary Illuminated Arterial Road Network (Banjarbaru corridors)
    const primaryArteries: Array<Array<[number, number]>> = [
      // Main NW -> SE highway (A. Yani corridor)
      [
        [-5.2, -4.6],
        [-2.8, -2.9],
        [-1.15, -1.75],
        [0.45, -0.55],
        [2.3, 0.45],
        [4.35, 1.4],
        [7.4, 2.7],
      ],
      // Cross SW -> NE arterial (Trikora / Panglima Batur corridor)
      [
        [-3.4, 4.4],
        [-1.4, 2.3],
        [-0.05, 0.95],
        [1.4, -0.25],
        [3.1, -1.35],
        [5.6, -2.9],
        [8.4, -4.2],
      ],
      // North bypass curve
      [
        [-3.6, -0.6],
        [-1.15, -1.75],
        [1.1, -2.15],
        [3.1, -1.35],
        [5.4, -0.45],
        [7.8, 0.4],
      ],
      // South-east link road
      [
        [-0.05, 0.95],
        [1.8, 2.2],
        [4.35, 1.4],
        [6.1, -0.8],
      ],
    ];

    primaryArteries.forEach((pts, idx) => {
      const color = idx < 2 ? 0xf2b705 : 0xd6b05c;
      const radius = idx < 2 ? 0.036 : 0.022;
      const opacity = idx < 2 ? 0.88 : 0.56;
      scene.add(createArterialRibbon(pts, color, radius, opacity));
    });

    // 3. Secondary Urban Collector Street Grid
    const collectorStreets: Array<Array<[number, number]>> = [
      [[-4.2, -2.4], [-2.1, -0.8], [-0.4, 0.3], [1.6, 1.2], [3.6, 2.8]],
      [[-2.6, 2.8], [-0.9, 1.6], [0.8, 0.4], [2.8, -0.4], [5.2, -1.7]],
      [[-2.2, -4.1], [-0.5, -2.4], [0.9, -1.1], [2.4, 0.9], [3.9, 3.6]],
      [[0.4, -4.2], [1.6, -2.5], [2.5, -0.6], [3.7, 0.8], [5.6, 3.2]],
      [[2.4, -4.4], [3.8, -2.6], [4.9, -0.9], [6.4, 1.2]],
      [[-4.8, 0.8], [-2.5, 0.2], [-0.8, -0.4], [1.1, -1.2]],
      [[-1.6, 3.8], [0.6, 2.9], [2.9, 1.9], [5.5, 0.7], [7.9, -0.6]],
      [[-3.8, -3.5], [-1.8, -3.1], [0.6, -3.0], [3.4, -3.3], [6.2, -3.5]],
      [[1.2, 3.9], [2.6, 2.6], [3.8, 0.2], [4.8, -2.2]],
      [[-2.8, 1.2], [-1.4, -0.2], [-0.2, -2.0], [1.1, -3.6]],
    ];
    for (const street of collectorStreets) {
      scene.add(createCollectorStreet(street));
    }

    // 4. Four Luminous Vertical Light-Spire Survey Markers
    type SpireRuntime = {
      spec: SpireSpec;
      beamMat: THREE.ShaderMaterial;
      beamMesh: THREE.Mesh;
      coreMat: THREE.MeshBasicMaterial;
      innerRing: THREE.Mesh;
      outerRing: THREE.Mesh;
      outerRingMat: THREE.MeshBasicMaterial;
      phase: number;
    };

    const spireRuntimes: SpireRuntime[] = [];

    SPIRE_SPECS.forEach((spec, idx) => {
      const groundY = terrainElevation(spec.x, spec.z) + 0.04;
      const spireGroup = new THREE.Group();
      spireGroup.position.set(spec.x, groundY, spec.z);
      scene.add(spireGroup);

      // Soft tapered vertical light beam
      const beamGeo = new THREE.CylinderGeometry(0.014, 0.075, spec.height, 16, 1, true);
      beamGeo.translate(0, spec.height / 2, 0);
      const beamMat = createSpireBeamMaterial(spec.color);
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      spireGroup.add(beamMesh);

      // Bright razor-thin core filament
      const coreGeo = new THREE.CylinderGeometry(0.008, 0.022, spec.height * 0.82, 10);
      coreGeo.translate(0, (spec.height * 0.82) / 2, 0);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.82,
      });
      spireGroup.add(new THREE.Mesh(coreGeo, coreMat));

      // Ground survey node dot
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshBasicMaterial({ color: spec.color }),
      );
      spireGroup.add(dot);

      // Inner fixed survey ring
      const innerRingGeo = new THREE.RingGeometry(0.18, 0.25, 36);
      innerRingGeo.rotateX(-Math.PI / 2);
      const innerRing = new THREE.Mesh(
        innerRingGeo,
        new THREE.MeshBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
        }),
      );
      innerRing.position.y = 0.02;
      spireGroup.add(innerRing);

      // Outer pulsing radar ring
      const outerRingGeo = new THREE.RingGeometry(0.38, 0.43, 40);
      outerRingGeo.rotateX(-Math.PI / 2);
      const outerRingMat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.position.y = 0.025;
      spireGroup.add(outerRing);

      spireRuntimes.push({
        spec,
        beamMat,
        beamMesh,
        coreMat,
        innerRing,
        outerRing,
        outerRingMat,
        phase: idx * 1.55,
      });
    });

    // Camera orbit + smooth pointer parallax + drag state
    const currentOrbit = {
      azimuth: CAMERA_VIEWS.all.azimuth,
      polar: CAMERA_VIEWS.all.polar,
      radius: CAMERA_VIEWS.all.radius,
      target: new THREE.Vector3(...CAMERA_VIEWS.all.target),
    };
    const desiredTarget = new THREE.Vector3();

    let pointerX = 0;
    let pointerY = 0;
    let dragAzimuth = 0;
    let dragPolar = 0;
    let lastFilter: TerrainFilter = filterRef.current;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let inViewport = true;
    let pageVisible = true;
    let rafId = 0;
    let lastTime = performance.now();

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function onPointerDown(event: PointerEvent) {
      isDragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType !== "touch") {
        pointerX = event.clientX / Math.max(1, window.innerWidth) - 0.5;
        pointerY = event.clientY / Math.max(1, window.innerHeight) - 0.5;
      }
      if (!isDragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      dragAzimuth -= dx * 0.005;
      dragPolar = Math.max(-0.22, Math.min(0.2, dragPolar - dy * 0.0035));
    }

    function onPointerUp(event: PointerEvent) {
      isDragging = false;
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    }

    function onPointerLeave() {
      pointerX = 0;
      pointerY = 0;
    }

    const heroSection = container.closest("section") || container;
    canvas.addEventListener("pointerdown", onPointerDown);
    heroSection.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    heroSection.addEventListener("pointerleave", onPointerLeave);

    function updateScene(dt: number, elapsedSec: number) {
      const activeFilter = filterRef.current;
      if (activeFilter !== lastFilter) {
        lastFilter = activeFilter;
        dragAzimuth = 0;
        dragPolar = 0;
      }

      const view = CAMERA_VIEWS[activeFilter];
      const isStatic = pausedRef.current || prefersReduced;
      const drift = isStatic ? 0 : Math.sin(elapsedSec * 0.28) * 0.09;

      const desiredAzimuth = view.azimuth + dragAzimuth + drift - pointerX * 0.16;
      const desiredPolar = Math.max(0.66, Math.min(1.16, view.polar + dragPolar - pointerY * 0.08));
      const lerpAlpha = isStatic ? 0.24 : Math.min(1, dt * 4.2);

      currentOrbit.azimuth += (desiredAzimuth - currentOrbit.azimuth) * lerpAlpha;
      currentOrbit.polar += (desiredPolar - currentOrbit.polar) * lerpAlpha;
      currentOrbit.radius += (view.radius - currentOrbit.radius) * lerpAlpha;
      desiredTarget.set(view.target[0], view.target[1], view.target[2]);
      currentOrbit.target.lerp(desiredTarget, lerpAlpha);

      const sinP = Math.sin(currentOrbit.polar);
      camera.position.set(
        currentOrbit.target.x + currentOrbit.radius * sinP * Math.sin(currentOrbit.azimuth),
        currentOrbit.target.y + currentOrbit.radius * Math.cos(currentOrbit.polar),
        currentOrbit.target.z + currentOrbit.radius * sinP * Math.cos(currentOrbit.azimuth),
      );
      camera.lookAt(currentOrbit.target);

      spireRuntimes.forEach((item) => {
        const matched = activeFilter === "all" || item.spec.filterGroup === activeFilter;
        const targetIntensity = matched ? (activeFilter === "all" ? 1.0 : 1.32) : 0.24;
        const targetHeightScale = matched ? (activeFilter === "all" ? 1.0 : 1.24) : 0.58;

        item.beamMat.uniforms.uIntensity.value +=
          (targetIntensity - item.beamMat.uniforms.uIntensity.value) * 0.12;
        item.beamMesh.scale.y += (targetHeightScale - item.beamMesh.scale.y) * 0.12;
        item.coreMat.opacity += ((matched ? 0.85 : 0.22) - item.coreMat.opacity) * 0.12;

        if (isStatic) {
          item.outerRing.scale.setScalar(matched ? 1.15 : 0.85);
          item.outerRingMat.opacity = matched ? 0.48 : 0.12;
        } else {
          const pulseCycle = (elapsedSec * 0.55 + item.phase) % 1;
          const ringScale = 0.72 + pulseCycle * 1.15;
          item.outerRing.scale.setScalar(ringScale);
          item.outerRingMat.opacity = (1 - pulseCycle) * (matched ? 0.62 : 0.14);
        }
      });
    }

    function animate(now: number) {
      rafId = requestAnimationFrame(animate);
      if (!inViewport || !pageVisible) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      updateScene(dt, now * 0.001);
      renderer.render(scene, camera);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(200, Math.round(entry.contentRect.width));
      const h = Math.max(200, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inViewport = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    function onVisibilityChange() {
      pageVisible = document.visibilityState === "visible";
      if (pageVisible) lastTime = performance.now();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    updateScene(0.016, 0);
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("pointerdown", onPointerDown);
      heroSection.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      heroSection.removeEventListener("pointerleave", onPointerLeave);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [webglFailed]);

  if (webglFailed) {
    return (
      <div
        className="mono-terrain-fallback"
        role="img"
        aria-label="Ilustrasi peta kontur topografi dan jaringan jalan Banjarbaru"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className="mono-terrain-canvas"
      role="img"
      aria-label="Model 3D interaktif medan kontur topografi dan arteri jalan Banjarbaru dengan penanda status laporan"
    />
  );
}
