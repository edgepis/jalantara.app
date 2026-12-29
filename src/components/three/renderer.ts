import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { dynamicFov } from "./motion";
import { createBanjarbaruInstances } from "./instancing";
import { createProceduralPbrPack, enhanceCityMaterials } from "./pbrTextures";
import { createPlanarReflection } from "./planarReflection";
import { createPostPipeline } from "./postprocessing";
import { cameraAt } from "./route";
import { createGoldenHourSky, GOLDEN_HOUR_SUN_DIR } from "./sky";

async function loadAsset(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.arrayBuffer();
}

export async function createCity(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) throw new Error("WebGL 2 unavailable");

  const geometry = await loadAsset("/art/banjarbaru.glb", signal);
  const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(geometry, "");

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.MeshStandardMaterial>();
  const textures = new Set<THREE.Texture>();
  model.scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of [object.material].flat() as THREE.MeshStandardMaterial[]) {
      materials.add(material);
      if (material.map) textures.add(material.map);
      if (material.normalMap) textures.add(material.normalMap);
    }
    object.receiveShadow = true;
    object.castShadow = !/^(Roads|Parkland|Antasari|Murjani)/.test(object.name);
  });

  function disposeModel() {
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    const decodedImages = new Set<ImageBitmap>();
    for (const tex of textures) {
      if (tex.image instanceof ImageBitmap) decodedImages.add(tex.image);
      tex.dispose();
    }
    for (const image of decodedImages) image.close();
  }

  if (signal.aborted) {
    disposeModel();
    signal.throwIfAborted();
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const texture of textures) {
    texture.anisotropy = Math.min(4, maxAnisotropy);
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(57, 1, 0.17, 1800);

  // Procedural golden-hour HDR equirectangular sky aligned 1:1 with directional sun.
  const goldenSky = createGoldenHourSky(512, 256);

  // Generate GGX mipmapped specular IBL from the golden-hour HDR sky.
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const pmremTarget = pmrem.fromEquirectangular(goldenSky.texture);
  pmrem.dispose();

  scene.background = goldenSky.texture;
  scene.backgroundIntensity = 1.0;
  scene.backgroundRotation.y = 0;
  scene.environment = pmremTarget.texture;
  scene.environmentIntensity = 1.05;
  scene.environmentRotation.y = 0;

  // Low-angle West-Northwest golden-hour sun casting long dramatic shadows eastward.
  const sunlight = new THREE.DirectionalLight(0xffa04f, 2.75);
  sunlight.target.position.set(0, 0, -200);
  sunlight.position.copy(sunlight.target.position).addScaledVector(GOLDEN_HOUR_SUN_DIR, 480);
  sunlight.castShadow = true;
  const initWidth = canvas.clientWidth || 1024;
  const initHeight = canvas.clientHeight || 576;
  const isMobileInit = initWidth < 750;
  const shadowResolution = isMobileInit ? 2048 : 4096;
  sunlight.shadow.mapSize.setScalar(Math.min(shadowResolution, renderer.capabilities.maxTextureSize));
  Object.assign(sunlight.shadow.camera, {
    left: -320,
    right: 320,
    top: 280,
    bottom: -280,
    near: 40,
    far: 1150,
  });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.normalBias = 0.055;
  sunlight.shadow.bias = -0.00018;

  // Twilight lavender-peach sky bounce with cool slate-plum ground fill for warm-vs-cool depth.
  const hemiLight = new THREE.HemisphereLight(0xd8b4b8, 0x352c40, 0.58);
  scene.add(model.scene, sunlight, sunlight.target, hemiLight);

  const fogAerial = new THREE.Color(0xdfa984);
  const fogStreet = new THREE.Color(0xd4916a);
  const fogTopDown = new THREE.Color(0xd9b59a);
  const haze = new THREE.FogExp2(0xdfa680, 0.00128);
  scene.fog = haze;

  // 1. Procedural PBR textures & per-role material upgrades.
  const pbrPack = createProceduralPbrPack(maxAnisotropy);
  const materialUpgrades = enhanceCityMaterials(model.scene, pbrPack, maxAnisotropy);

  // 2. Procedural GPU instancing (streetlamps + cones, studs, bollards, tufts, shrubs, palms, shafts, motes).
  const instances = createBanjarbaruInstances({ dense: !isMobileInit });
  scene.add(instances.group);

  // Bake static shadows once after adding both city meshes and instanced poles/palms.
  renderer.shadowMap.needsUpdate = true;

  // 3. Masked Fresnel planar wet-asphalt & plaza reflections with sunset glitter.
  const reflection = createPlanarReflection({
    modelRoot: model.scene,
    rippleNormal: pbrPack.textures.waterRippleNormal,
    fogColor: haze.color,
    fogDensity: haze.density,
    sunDir: GOLDEN_HOUR_SUN_DIR,
    sunColor: new THREE.Color(0xffaa52),
    width: initWidth,
    height: initHeight,
  });
  scene.add(reflection.group);

  // 4. HDR post-processing: selective emissive bloom + cinematic color grading.
  let currentWidth = Math.max(1, initWidth);
  let currentHeight = Math.max(1, initHeight);
  let baseFov = currentWidth / currentHeight < 1 ? 72 : 57;
  let basePixelRatio = computePixelRatio(currentWidth, currentHeight);
  let activePixelRatio = basePixelRatio;
  let emaMs = 12;
  let wasMoving = false;
  const post = createPostPipeline(renderer, scene, camera, currentWidth, currentHeight, basePixelRatio);

  function computePixelRatio(width: number, height: number) {
    const safeArea = Math.max(1, width * height);
    const resolutionScale = Math.sqrt(1700000 / safeArea);
    return Math.min(window.devicePixelRatio || 1, 1.5, resolutionScale);
  }

  function applyPixelRatio(scale: number) {
    const nextRatio = Math.max(0.65, basePixelRatio * scale);
    if (Math.abs(nextRatio - activePixelRatio) < 0.02) return;
    activePixelRatio = nextRatio;
    renderer.setPixelRatio(activePixelRatio);
    renderer.setSize(currentWidth, currentHeight, false);
    post.resize(currentWidth, currentHeight, activePixelRatio);
  }

  function resize() {
    currentWidth = Math.max(1, canvas.clientWidth);
    currentHeight = Math.max(1, canvas.clientHeight);
    camera.aspect = currentWidth / currentHeight;
    baseFov = camera.aspect < 1 ? 72 : 57;
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
    basePixelRatio = computePixelRatio(currentWidth, currentHeight);
    activePixelRatio = basePixelRatio;
    renderer.setPixelRatio(activePixelRatio);
    renderer.setSize(currentWidth, currentHeight, false);
    reflection.resize(currentWidth, currentHeight, currentWidth < 750);
    post.resize(currentWidth, currentHeight, activePixelRatio);
  }

  const sunWorld = new THREE.Vector3();
  const sunNdc = new THREE.Vector3();
  const sunScreenPos = new THREE.Vector2(0.25, 0.78);
  const camForward = new THREE.Vector3();

  function draw(
    progress: number,
    time = 0,
    options?: { velocity?: number; moving?: boolean },
  ) {
    const velocity = options?.velocity ?? 0;
    const moving = options?.moving ?? false;
    const settledEdge = wasMoving && !moving;
    wasMoving = moving;

    const nextFov = dynamicFov(baseFov, moving ? velocity : 0);
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    let reflectionRefreshMs = 0;
    if (moving) {
      if (emaMs >= 24) {
        reflectionRefreshMs = 70;
        applyPixelRatio(0.82);
      } else if (emaMs >= 14) {
        reflectionRefreshMs = 36;
        applyPixelRatio(1);
      } else {
        applyPixelRatio(1);
      }
    } else if (settledEdge || Math.abs(activePixelRatio - basePixelRatio) >= 0.02) {
      applyPixelRatio(1);
    }

    const { position, target } = cameraAt(progress);
    if (camera.aspect < 1) {
      // Keep the monument in the portrait crop during the opening descent.
      target.x += 63 * (1 - THREE.MathUtils.smoothstep(progress, 0, 0.12));
    }
    const streetFogT = THREE.MathUtils.smoothstep(progress, 0.14, 0.34);
    const topDownFogT = THREE.MathUtils.smoothstep(progress, 0.84, 1.0);
    haze.color.copy(fogAerial).lerp(fogStreet, streetFogT).lerp(fogTopDown, topDownFogT);
    haze.density =
      THREE.MathUtils.lerp(0.00124, 0.00142, streetFogT) * (1 - topDownFogT) +
      0.00055 * topDownFogT;

    camera.position.copy(position);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    // Project distant golden-hour sun position into screen space for subtle veiling glare.
    camera.getWorldDirection(camForward);
    const forwardSun = THREE.MathUtils.smoothstep(camForward.dot(GOLDEN_HOUR_SUN_DIR), 0.12, 0.88);
    const sunGlare = forwardSun * (1 - THREE.MathUtils.smoothstep(progress, 0.80, 0.92)) * 0.72;
    if (sunGlare > 0.001) {
      sunWorld.copy(camera.position).addScaledVector(GOLDEN_HOUR_SUN_DIR, 900);
      sunNdc.copy(sunWorld).project(camera);
      sunScreenPos.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
    }

    const frameStart = performance.now();
    instances.update(progress, time);
    reflection.render(renderer, scene, camera, progress, time, reflectionRefreshMs);
    post.render(progress, sunScreenPos, sunGlare);
    if (moving) {
      const elapsedMs = performance.now() - frameStart;
      emaMs = emaMs * 0.8 + Math.min(elapsedMs, 80) * 0.2;
    }
  }

  function dispose() {
    post.dispose();
    reflection.dispose();
    instances.dispose();
    materialUpgrades.dispose();
    pbrPack.dispose();
    pmremTarget.dispose();
    goldenSky.dispose();
    disposeModel();
    sunlight.shadow.dispose();
    renderer.dispose();
  }

  if (signal.aborted) {
    dispose();
    signal.throwIfAborted();
  }

  return { resize, draw, dispose };
}
