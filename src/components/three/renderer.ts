import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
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
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    const decodedImages = new Set<ImageBitmap>();
    for (const texture of textures) {
      if (texture.image instanceof ImageBitmap) decodedImages.add(texture.image);
      texture.dispose();
    }
    for (const image of decodedImages) image.close();
  }
  if (signal.aborted) {
    disposeModel();
    signal.throwIfAborted();
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  for (const texture of textures) {
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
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
  scene.background = sky;
  scene.backgroundIntensity = 1.04;
  scene.backgroundRotation.y = 2.45;
  scene.environment = sky;
  scene.environmentIntensity = 0.8;
  scene.environmentRotation.y = scene.backgroundRotation.y;

  const sunlight = new THREE.DirectionalLight(0xffead1, 2.25);
  sunlight.position.set(275, 345, 215);
  sunlight.target.position.set(0, 0, -200);
  sunlight.castShadow = true;
  const resolution = canvas.clientWidth < 750 ? 2048 : 4096;
  sunlight.shadow.mapSize.setScalar(Math.min(resolution, renderer.capabilities.maxTextureSize));
  Object.assign(sunlight.shadow.camera, {
    left: -275, right: 275, top: 259, bottom: -259, near: 30, far: 1100,
  });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.normalBias = 0.04;
  sunlight.shadow.bias = -0.00012;
  scene.add(model.scene, sunlight, sunlight.target);

  const haze = new THREE.FogExp2(0xc4d4dc, 0.00162);
  scene.fog = haze;

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 72 : 57;
    camera.updateProjectionMatrix();
    const resolutionScale = Math.sqrt(1700000 / (width * height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5, resolutionScale));
    renderer.setSize(width, height, false);
  }

  function draw(progress: number) {
    const { position, target } = cameraAt(progress);
    if (camera.aspect < 1) {
      // Keep the monument in the portrait crop during the opening descent.
      target.x += 63 * (1 - THREE.MathUtils.smoothstep(progress, 0, 0.12));
    }
    haze.density = 0.00162 - 0.0008 * THREE.MathUtils.smoothstep(progress, 0.86, 1);
    camera.position.copy(position);
    camera.lookAt(target);
    renderer.render(scene, camera);
  }

  function dispose() {
    disposeModel();
    sky.dispose();
    sunlight.shadow.dispose();
    renderer.dispose();
  }

  return { resize, draw, dispose };
}
