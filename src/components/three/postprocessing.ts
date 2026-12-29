import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

export interface ColorGradeParams {
  exposure: number;
  contrast: number;
  saturation: number;
  vibrance: number;
  temperature: number;
  tint: number;
  vignette: number;
  bloomStrength: number;
}

export interface PostPipelineHandle {
  active: boolean;
  render: (progress: number) => void;
  resize: (width: number, height: number, pixelRatio: number) => void;
  dispose: () => void;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes smooth, bounded cinematic color-grading parameters for a given
 * scroll progress along the Banjarbaru 3D journey.
 */
export function colorGradeAt(progress: number): ColorGradeParams {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));

  // Transition 1: Opening aerial (0.0) -> Street-level golden corridor (0.35..0.75)
  const street = smoothstep(0.14, 0.36, p);
  // Transition 2: Balai Kota approach -> Top-down cartographic map finish (0.85..1.0)
  const topDown = smoothstep(0.84, 0.99, p);

  const exposure = lerp(lerp(1.0, 1.02, street), 0.99, topDown);
  const contrast = lerp(lerp(1.08, 1.1, street), 1.05, topDown);
  const saturation = lerp(lerp(1.08, 1.09, street), 1.03, topDown);
  const vibrance = lerp(lerp(0.16, 0.17, street), 0.1, topDown);
  const temperature = lerp(lerp(0.06, 0.068, street), 0.025, topDown);
  const tint = lerp(lerp(0.006, 0.008, street), 0.0, topDown);
  const vignette = lerp(lerp(0.15, 0.2, street), 0.04, topDown);
  const bloomStrength = lerp(lerp(0.24, 0.28, street), 0.11, topDown);

  return {
    exposure,
    contrast,
    saturation,
    vibrance,
    temperature,
    tint,
    vignette,
    bloomStrength,
  };
}

/**
 * Display-space (post-OutputPass) cinematic color grading shader.
 * Applies exposure trim, white balance (temperature/tint), Jalantara pine/gold
 * lift-gamma-gain split toning, perceptual vibrance + saturation, soft S-curve
 * contrast, and radial vignette.
 */
export const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.02 },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.06 },
    uVibrance: { value: 0.15 },
    uTemperature: { value: 0.055 },
    uTint: { value: 0.008 },
    uVignette: { value: 0.18 },
    uShadowTint: { value: new THREE.Color(0x0f2d2c) },
    uHighlightTint: { value: new THREE.Color(0xfff1d0) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVibrance;
    uniform float uTemperature;
    uniform float uTint;
    uniform float uVignette;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = clamp(texel.rgb * uExposure, 0.0, 1.0);

      // Subtle temperature & tint white balance.
      col.r += uTemperature * 0.12;
      col.b -= uTemperature * 0.10;
      col.g += uTint * 0.08;

      // Lift / gamma / gain with gentle pine shadow lift and warm morning highlights.
      float y = luma(col);
      float shadowWeight = 1.0 - smoothstep(0.0, 0.55, y);
      float highlightWeight = smoothstep(0.45, 1.0, y);

      vec3 lifted = col + (uShadowTint - vec3(0.08)) * shadowWeight * 0.08;
      vec3 gained = lifted * mix(vec3(1.0), uHighlightTint, highlightWeight * 0.08);
      col = pow(clamp(gained, 0.0, 1.0), vec3(0.985));

      // Perceptual vibrance (boosts muted colors more than already saturated ones).
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      float gray = luma(col);
      float vibAmt = uVibrance * (1.0 - sat);
      col = mix(vec3(gray), col, uSaturation + vibAmt);

      // Soft filmic S-curve contrast around mid-gray.
      vec3 centered = col - 0.5;
      col = clamp(centered * uContrast + 0.5, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.12);

      // Subtle radial vignette.
      vec2 d = vUv - 0.5;
      float vig = 1.0 - smoothstep(0.32, 0.92, dot(d, d) * 2.2) * uVignette;
      col *= vig;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  pixelRatio: number,
): PostPipelineHandle {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const isMobile = safeW < 750;

  let composer: EffectComposer | undefined;
  let renderTarget: THREE.WebGLRenderTarget | undefined;
  let bloomPass: UnrealBloomPass | undefined;
  let gradePass: ShaderPass | undefined;
  let active = false;

  try {
    const maxSamples = renderer.capabilities.maxSamples ?? 0;
    const samples = Math.min(isMobile ? 0 : 2, maxSamples);

    renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.round(safeW * pixelRatio)),
      Math.max(1, Math.round(safeH * pixelRatio)),
      {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        samples,
      },
    );

    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(safeW, safeH);

    const renderPass = new RenderPass(scene, camera);
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(safeW, safeH),
      0.24,
      0.4,
      1.75,
    );
    const outputPass = new OutputPass();
    gradePass = new ShaderPass(ColorGradingShader);

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);
    composer.addPass(gradePass);
    active = true;
  } catch {
    renderTarget?.dispose();
    composer?.dispose();
    composer = undefined;
    renderTarget = undefined;
    bloomPass = undefined;
    gradePass = undefined;
    active = false;
  }

  function render(progress: number) {
    if (!active || !composer || !bloomPass || !gradePass) {
      renderer.render(scene, camera);
      return;
    }
    const g = colorGradeAt(progress);
    bloomPass.strength = g.bloomStrength;
    gradePass.uniforms.uExposure.value = g.exposure;
    gradePass.uniforms.uContrast.value = g.contrast;
    gradePass.uniforms.uSaturation.value = g.saturation;
    gradePass.uniforms.uVibrance.value = g.vibrance;
    gradePass.uniforms.uTemperature.value = g.temperature;
    gradePass.uniforms.uTint.value = g.tint;
    gradePass.uniforms.uVignette.value = g.vignette;
    composer.render();
  }

  function resize(nextWidth: number, nextHeight: number, nextPixelRatio: number) {
    if (!active || !composer || !bloomPass) return;
    const w = Math.max(1, Math.round(nextWidth));
    const h = Math.max(1, Math.round(nextHeight));
    composer.setPixelRatio(nextPixelRatio);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }

  function dispose() {
    bloomPass?.dispose();
    composer?.dispose();
    renderTarget?.dispose();
  }

  return { active, render, resize, dispose };
}
