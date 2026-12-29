import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { createBanjarbaruInstances } from "./instancing";
import { createProceduralPbrPack, enhanceCityMaterials } from "./pbrTextures";
import { createPlanarReflection } from "./planarReflection";
import { createPostPipeline } from "./postprocessing";
import { cameraAt } from "./route";

async function loadAsset(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.arrayBuffer();
}

export async function createCity(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) throw new Error("WebGL 2 unavailable");

  const [geometry, skyFile] = await Promise.all([
    loadAsset("/art/banjarbaru.glb", signal),
    loadAsset("/art/banjarbaru-sky.hdr", signal),
  ]);
  const skyData = new HDRLoader().parse(skyFile);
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
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const texture of textures) {
    texture.anisotropy = Math.min(4, maxAnisotropy);
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(57, 1, 0.17, 1800);

  const sky = new THREE.DataTexture(skyData.data, skyData.width, skyData.height, THREE.RGBAFormat, skyData.type);
  sky.colorSpace = THREE.LinearSRGBColorSpace;
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.minFilter = THREE.LinearFilter;
  sky.magFilter = THREE.LinearFilter;
  sky.flipY = true;
  sky.needsUpdate = true;

  // Generate GGX mipmapped specular IBL from the HDR equirectangular sky.
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const pmremTarget = pmrem.fromEquirectangular(sky);
  pmrem.dispose();

  scene.background = sky;
  scene.backgroundIntensity = 0.92;
  scene.backgroundRotation.y = 2.45;
  scene.environment = pmremTarget.texture;
  scene.environmentIntensity = 0.9;
  scene.environmentRotation.y = 2.45;

  // Warm golden-morning directional sun + tropical hemisphere shadow bounce.
  const sunlight = new THREE.DirectionalLight(0xffe4bc, 2.35);
  sunlight.position.set(275, 310, 215);
  sunlight.target.position.set(0, 0, -200);
  sunlight.castShadow = true;
  const initWidth = canvas.clientWidth || 1024;
  const initHeight = canvas.clientHeight || 576;
  const isMobileInit = initWidth < 750;
  const shadowResolution = isMobileInit ? 2048 : 4096;
  sunlight.shadow.mapSize.setScalar(Math.min(shadowResolution, renderer.capabilities.maxTextureSize));
  Object.assign(sunlight.shadow.camera, {
    left: -275,
    right: 275,
    top: 259,
    bottom: -259,
    near: 30,
    far: 1100,
  });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.normalBias = 0.04;
  sunlight.shadow.bias = -0.00012;

  const hemiLight = new THREE.HemisphereLight(0xcce6ff, 0x56644a, 0.42);
  scene.add(model.scene, sunlight, sunlight.target, hemiLight);

  const haze = new THREE.FogExp2(0xcbd8dc, 0.00128);
  scene.fog = haze;

  // 1. Procedural PBR textures & per-role material upgrades.
  const pbrPack = createProceduralPbrPack(maxAnisotropy);
  const materialUpgrades = enhanceCityMaterials(model.scene, pbrPack, maxAnisotropy);

  // 2. Procedural GPU instancing (streetlamps, studs, bollards, tufts, shrubs, palms, cones, motes).
  const instances = createBanjarbaruInstances({ dense: !isMobileInit });
  scene.add(instances.group);

  // Bake static shadows once after adding both city meshes and instanced poles/palms.
  renderer.shadowMap.needsUpdate = true;

  // 3. Masked Fresnel planar wet-asphalt & plaza reflections.
  const reflection = createPlanarReflection({
    modelRoot: model.scene,
    rippleNormal: pbrPack.textures.waterRippleNormal,
    fogColor: haze.color,
    fogDensity: haze.density,
    width: initWidth,
    height: initHeight,
  });
  scene.add(reflection.group);

  // 4. HDR post-processing: selective emissive bloom + cinematic color grading.
  const initPixelRatio = computePixelRatio(initWidth, initHeight);
  const post = createPostPipeline(renderer, scene, camera, initWidth, initHeight, initPixelRatio);

  function computePixelRatio(width: number, height: number) {
    const safeArea = Math.max(1, width * height);
    const resolutionScale = Math.sqrt(1700000 / safeArea);
    return Math.min(window.devicePixelRatio || 1, 1.5, resolutionScale);
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 72 : 57;
    camera.updateProjectionMatrix();
    const pixelRatio = computePixelRatio(width, height);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    reflection.resize(width, height, width < 750);
    post.resize(width, height, pixelRatio);
  }

  function draw(progress: number, time = 0) {
    const { position, target } = cameraAt(progress);
    if (camera.aspect < 1) {
      // Keep the monument in the portrait crop during the opening descent.
      target.x += 63 * (1 - THREE.MathUtils.smoothstep(progress, 0, 0.12));
    }
    haze.density = 0.00128 - 0.00062 * THREE.MathUtils.smoothstep(progress, 0.86, 1);
    camera.position.copy(position);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    instances.update(progress, time);
    reflection.render(renderer, scene, camera, progress, time);
    post.render(progress);
  }

  function dispose() {
    post.dispose();
    reflection.dispose();
    instances.dispose();
    materialUpgrades.dispose();
    pbrPack.dispose();
    pmremTarget.dispose();
    sky.dispose();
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
