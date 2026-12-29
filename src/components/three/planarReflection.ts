import * as THREE from "three";
import { GOLDEN_HOUR_SUN_DIR } from "./sky";

export interface PlanarReflectionOptions {
  modelRoot: THREE.Object3D;
  rippleNormal: THREE.Texture;
  fogColor: THREE.Color;
  fogDensity?: number;
  sunDir?: THREE.Vector3;
  sunColor?: THREE.Color;
  width?: number;
  height?: number;
}

export interface PlanarReflectionHandle {
  group: THREE.Group;
  resize: (width: number, height: number, isMobile: boolean) => void;
  render: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    progress: number,
    time: number,
    minRefreshMs?: number,
  ) => void;
  dispose: () => void;
}

const PLANE_Y = 0.036;
const CLIP_BIAS = 0.003;
const EPS = 1e-4;

const REFLECTION_VERTEX_SHADER = /* glsl */ `
  uniform mat4 uTextureMatrix;
  varying vec4 vReflectUv;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vReflectUv = uTextureMatrix * worldPosition;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const REFLECTION_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tReflection;
  uniform sampler2D tRippleNormal;
  uniform float uTime;
  uniform vec3 uCameraPos;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec4 uRectBounds; // minX, minZ, maxX, maxZ (zero span => corridor mesh, no rect fade)
  uniform float uEdgeFade;
  uniform float uBaseWetness;

  varying vec4 vReflectUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise2(p);
      p = p * 2.03 + vec2(17.1, 31.7);
      amp *= 0.5;
    }
    return v;
  }

  float puddlePool(vec2 xz, vec2 center, vec2 radii) {
    vec2 d = (xz - center) / radii;
    float dist = length(d);
    return 1.0 - smoothstep(0.35, 1.05, dist);
  }

  void main() {
    if (vReflectUv.w <= 0.0001) discard;

    vec2 xz = vWorldPos.xz;

    // Optional soft rectangular edge fade for forecourt / intersection sheets.
    float rectMask = 1.0;
    if (uRectBounds.z > uRectBounds.x + 0.1) {
      float dx = min(xz.x - uRectBounds.x, uRectBounds.z - xz.x);
      float dz = min(xz.y - uRectBounds.y, uRectBounds.w - xz.y);
      rectMask = smoothstep(0.0, uEdgeFade, dx) * smoothstep(0.0, uEdgeFade, dz);
      if (rectMask < 0.005) discard;
    }

    // Procedural damp asphalt & curated hero rain puddles after tropical morning rain.
    float macroWet = fbm(xz * 0.032 + vec2(2.3, -1.7));
    float microWet = fbm(xz * 0.16 - vec2(4.1, 6.2));
    float puddleNoise = smoothstep(0.47, 0.72, macroWet * 0.78 + microWet * 0.22);

    float heroPools = 0.0;
    heroPools = max(heroPools, puddlePool(xz, vec2(8.0, 7.0), vec2(14.0, 6.0)));       // Jl. A. Yani near Tugu
    heroPools = max(heroPools, puddlePool(xz, vec2(-9.0, -134.0), vec2(7.0, 10.0)));   // Taman Idaman bend
    heroPools = max(heroPools, puddlePool(xz, vec2(-18.5, -222.0), vec2(6.5, 13.0)));  // Mid-Antasari south
    heroPools = max(heroPools, puddlePool(xz, vec2(-17.0, -268.0), vec2(6.5, 12.0)));  // Mid-Antasari north
    heroPools = max(heroPools, puddlePool(xz, vec2(-15.5, -303.8), vec2(6.0, 9.5)));   // Adjacent to Titik Laporan
    heroPools = max(heroPools, puddlePool(xz, vec2(27.0, -425.0), vec2(24.0, 7.5)));   // Balai Kota forecourt

    float wetness = clamp(max(uBaseWetness + puddleNoise * 0.58, heroPools * 0.92), 0.0, 1.0);
    float puddleMask = clamp(max(smoothstep(0.56, 0.76, puddleNoise), heroPools), 0.0, 1.0);

    // Dual-octave scrolling ripple normals for subtle water surface shimmer.
    vec2 rUv1 = xz * 0.19 + vec2(uTime * 0.018, -uTime * 0.013);
    vec2 rUv2 = xz * 0.34 + vec2(-uTime * 0.014, uTime * 0.021);
    vec2 n1 = texture2D(tRippleNormal, rUv1).rg * 2.0 - 1.0;
    vec2 n2 = texture2D(tRippleNormal, rUv2).rg * 2.0 - 1.0;
    vec2 ripple = (n1 + n2) * 0.5;

    vec2 projUv = vReflectUv.xy / vReflectUv.w;
    float distortAmt = mix(0.0022, 0.009, puddleMask);
    vec2 sampleUv = clamp(projUv + ripple * distortAmt, vec2(0.002), vec2(0.998));

    vec3 refl = texture2D(tReflection, sampleUv).rgb;
    refl = max(refl, vec3(0.0));

    // Schlick Fresnel term based on viewing angle above the horizontal plane.
    vec3 toCam = uCameraPos - vWorldPos;
    float dist = length(toCam);
    vec3 viewDir = toCam / max(dist, 0.001);
    float ndotv = clamp(viewDir.y, 0.0, 1.0);
    float fresnel = 0.06 + 0.94 * pow(1.0 - ndotv, 3.6);

    // Altitude & distance fade so high aerial and top-down map views stay clean.
    float altFade = smoothstep(115.0, 28.0, uCameraPos.y);
    float distFade = 1.0 - smoothstep(130.0, 260.0, dist);

    // Perturbed water surface normal for direct golden-hour sunset specular glitter.
    float ripTilt = mix(0.06, 0.22, puddleMask);
    vec3 waterN = normalize(vec3(ripple.x * ripTilt, 1.0, ripple.y * ripTilt));
    vec3 halfV = normalize(viewDir + normalize(uSunDir));
    float ndoth = max(dot(waterN, halfV), 0.0);
    float broadSheen = pow(ndoth, 28.0) * 0.22;
    float sharpGlitter = pow(ndoth, 140.0) * 1.45;
    vec3 sunGlitter = uSunColor * (broadSheen + sharpGlitter) * mix(0.35, 1.0, puddleMask) * fresnel;

    // Match scene exponential squared fog with a warm dusk wet-bitumen puddle base.
    vec3 wetBase = vec3(0.074, 0.056, 0.052);
    vec3 surfaceRefl = mix(wetBase, refl * 1.1, clamp(fresnel * 1.25, 0.28, 0.96)) + sunGlitter;
    float fogFactor = 1.0 - exp(-(uFogDensity * uFogDensity) * (dist * dist));
    vec3 finalCol = mix(surfaceRefl, uFogColor, clamp(fogFactor, 0.0, 0.85));

    float alpha = wetness * mix(0.34, 0.94, fresnel) * mix(0.68, 1.0, puddleMask) * altFade * distFade * rectMask;
    alpha = clamp(alpha, 0.0, 0.84);

    gl_FragColor = vec4(finalCol, alpha);
  }
`;

function createReflectionMaterial(
  reflectionTexture: THREE.Texture,
  rippleNormal: THREE.Texture,
  textureMatrix: THREE.Matrix4,
  fogColor: THREE.Color,
  fogDensity: number,
  sunDir: THREE.Vector3,
  sunColor: THREE.Color,
  rectBounds: THREE.Vector4,
  edgeFade: number,
  baseWetness: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tReflection: { value: reflectionTexture },
      tRippleNormal: { value: rippleNormal },
      uTextureMatrix: { value: textureMatrix },
      uTime: { value: 0 },
      uCameraPos: { value: new THREE.Vector3() },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: sunColor.clone() },
      uRectBounds: { value: rectBounds },
      uEdgeFade: { value: edgeFade },
      uBaseWetness: { value: baseWetness },
    },
    vertexShader: REFLECTION_VERTEX_SHADER,
    fragmentShader: REFLECTION_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

function allocateTarget(width: number, height: number, isMobile: boolean): THREE.WebGLRenderTarget {
  const scale = isMobile ? 0.3 : 0.42;
  const maxDim = isMobile ? 512 : 768;
  const rtW = Math.min(maxDim, Math.max(128, Math.round(width * scale)));
  const rtH = Math.min(maxDim, Math.max(128, Math.round(height * scale)));
  return new THREE.WebGLRenderTarget(rtW, rtH, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
  });
}

export function createPlanarReflection(options: PlanarReflectionOptions): PlanarReflectionHandle {
  const {
    modelRoot,
    rippleNormal,
    fogColor,
    fogDensity = 0.00148,
    sunDir = GOLDEN_HOUR_SUN_DIR,
    sunColor = new THREE.Color(0xffa852),
    width = 1024,
    height = 576,
  } = options;

  const group = new THREE.Group();
  group.name = "PlanarWetReflections";

  const isMobileInit = width < 750;
  let renderTarget = allocateTarget(width, height, isMobileInit);
  const ownedGeometries: THREE.BufferGeometry[] = [];
  const materials: THREE.ShaderMaterial[] = [];

  const textureMatrix = new THREE.Matrix4();
  const planeNormal = new THREE.Vector3(0, 1, 0);
  const planePoint = new THREE.Vector3(0, PLANE_Y, 0);
  const reflectorPlane = new THREE.Plane();
  const reflectionCamera = new THREE.PerspectiveCamera();

  const cameraWorldPosition = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  const lookAtPosition = new THREE.Vector3();
  const clipPlane = new THREE.Vector4();
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const q = new THREE.Vector4();

  // Cache key to skip redundant virtual-camera scene renders during stationary ambient frames.
  const lastCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  const lastCamQuat = new THREE.Quaternion();
  let resizeRevision = 0;
  let lastResizeRevision = -1;
  let lastRenderMs = -Infinity;

  modelRoot.updateMatrixWorld(true);

  // 1. Exact corridor wet-asphalt overlay reusing "Antasari / asphalt" geometry (zero buffer copy).
  let antasariMesh: THREE.Mesh | undefined;
  modelRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name === "Antasari / asphalt") {
      antasariMesh = obj;
    }
  });
  if (antasariMesh) {
    const mat = createReflectionMaterial(
      renderTarget.texture,
      rippleNormal,
      textureMatrix,
      fogColor,
      fogDensity,
      sunDir,
      sunColor,
      new THREE.Vector4(0, 0, 0, 0),
      0,
      0.26,
    );
    materials.push(mat);
    const mesh = new THREE.Mesh(antasariMesh.geometry, mat);
    mesh.name = "AntasariWetReflection";
    antasariMesh.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.position.y += 0.011; // world Y ~ 0.036
    mesh.renderOrder = 2;
    group.add(mesh);
  }

  // 2. Balai Kota forecourt wet-plaza sheet (X in [-24, 80], Z in [-433.5, -418.5], Y = 0.095).
  const balaiGeo = new THREE.PlaneGeometry(104, 15);
  balaiGeo.rotateX(-Math.PI / 2);
  ownedGeometries.push(balaiGeo);
  const balaiMat = createReflectionMaterial(
    renderTarget.texture,
    rippleNormal,
    textureMatrix,
    fogColor,
    fogDensity,
    sunDir,
    sunColor,
    new THREE.Vector4(-24, -433.5, 80, -418.5),
    3.2,
    0.29,
  );
  materials.push(balaiMat);
  const balaiSheet = new THREE.Mesh(balaiGeo, balaiMat);
  balaiSheet.name = "BalaiKotaWetPlaza";
  balaiSheet.position.set(28, 0.095, -426);
  balaiSheet.renderOrder = 2;
  group.add(balaiSheet);

  // 3. Jl. A. Yani intersection wet sheen sheet (X in [-42, 58], Z in [-1.5, 15.5], Y = 0.015).
  const ayaniGeo = new THREE.PlaneGeometry(100, 17);
  ayaniGeo.rotateX(-Math.PI / 2);
  ownedGeometries.push(ayaniGeo);
  const ayaniMat = createReflectionMaterial(
    renderTarget.texture,
    rippleNormal,
    textureMatrix,
    fogColor,
    fogDensity,
    sunDir,
    sunColor,
    new THREE.Vector4(-42, -1.5, 58, 15.5),
    4.0,
    0.17,
  );
  materials.push(ayaniMat);
  const ayaniSheet = new THREE.Mesh(ayaniGeo, ayaniMat);
  ayaniSheet.name = "AYaniWetSheet";
  ayaniSheet.position.set(8, 0.015, 7);
  ayaniSheet.renderOrder = 2;
  group.add(ayaniSheet);

  // 4. Lapangan Murjani northern dark-asphalt open plaza wet-puddle sheen (X in [-8, 56], Z in [-392, -266], Y = 0.036).
  const murjaniGeo = new THREE.PlaneGeometry(64, 126);
  murjaniGeo.rotateX(-Math.PI / 2);
  ownedGeometries.push(murjaniGeo);
  const murjaniMat = createReflectionMaterial(
    renderTarget.texture,
    rippleNormal,
    textureMatrix,
    fogColor,
    fogDensity,
    sunDir,
    sunColor,
    new THREE.Vector4(-8, -392, 56, -266),
    3.5,
    0.17,
  );
  materials.push(murjaniMat);
  const murjaniSheet = new THREE.Mesh(murjaniGeo, murjaniMat);
  murjaniSheet.name = "MurjaniWetPlaza";
  murjaniSheet.position.set(24, 0.072, -329);
  murjaniSheet.renderOrder = 2;
  group.add(murjaniSheet);

  function resize(nextWidth: number, nextHeight: number, isMobile: boolean) {
    const next = allocateTarget(nextWidth, nextHeight, isMobile);
    renderTarget.dispose();
    renderTarget = next;
    for (const mat of materials) {
      mat.uniforms.tReflection.value = renderTarget.texture;
    }
    resizeRevision += 1;
  }

  function render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    progress: number,
    time: number,
    minRefreshMs = 0,
  ) {
    camera.updateMatrixWorld();
    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);

    const activeFogDensity =
      scene.fog instanceof THREE.FogExp2 ? scene.fog.density : fogDensity;

    // Update lightweight shader uniforms every tick (keeps ripples alive even when cached).
    for (const mat of materials) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uCameraPos.value.copy(cameraWorldPosition);
      mat.uniforms.uFogDensity.value = activeFogDensity;
      if (scene.fog instanceof THREE.FogExp2) {
        (mat.uniforms.uFogColor.value as THREE.Color).copy(scene.fog.color);
      }
    }

    // Skip expensive virtual-camera render when faded out in aerial/top-down views.
    if (cameraWorldPosition.y > 125 || progress > 0.94 || cameraWorldPosition.y <= PLANE_Y) {
      group.visible = false;
      return;
    }
    group.visible = true;

    const resizeChanged = lastResizeRevision !== resizeRevision;
    const camMoved =
      resizeChanged ||
      lastCamPos.distanceToSquared(cameraWorldPosition) > EPS * EPS ||
      Math.abs(1 - Math.abs(lastCamQuat.dot(camera.quaternion))) > EPS;

    if (!camMoved) return;

    const now = performance.now();
    if (!resizeChanged && minRefreshMs > 0 && now - lastRenderMs < minRefreshMs) {
      return;
    }

    view.subVectors(planePoint, cameraWorldPosition);
    if (view.dot(planeNormal) > 0) {
      group.visible = false;
      return;
    }

    // Mirror virtual camera across horizontal plane Y = PLANE_Y (matches Three.js Reflector.js).
    view.reflect(planeNormal).negate().add(planePoint);
    rotationMatrix.extractRotation(camera.matrixWorld);

    lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);
    target.subVectors(planePoint, lookAtPosition).reflect(planeNormal).negate().add(planePoint);

    reflectionCamera.fov = camera.fov;
    reflectionCamera.aspect = camera.aspect;
    reflectionCamera.near = camera.near;
    reflectionCamera.far = camera.far;
    reflectionCamera.position.copy(view);
    reflectionCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(planeNormal);
    reflectionCamera.lookAt(target);
    reflectionCamera.updateMatrixWorld();
    reflectionCamera.projectionMatrix.copy(camera.projectionMatrix);

    // Mirror view offset if present.
    reflectionCamera.projectionMatrix.elements[8] *= -1;
    reflectionCamera.projectionMatrix.elements[12] *= -1;

    // Shared world-space texture matrix (meshes supply worldPosition in vertex shader).
    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0,
    );
    textureMatrix.multiply(reflectionCamera.projectionMatrix);
    textureMatrix.multiply(reflectionCamera.matrixWorldInverse);

    // Lengyel oblique near-plane clipping to avoid reflecting below-ground geometry.
    reflectorPlane.setFromNormalAndCoplanarPoint(planeNormal, planePoint);
    reflectorPlane.applyMatrix4(reflectionCamera.matrixWorldInverse);
    clipPlane.set(
      reflectorPlane.normal.x,
      reflectorPlane.normal.y,
      reflectorPlane.normal.z,
      reflectorPlane.constant,
    );

    const proj = reflectionCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + proj.elements[8]) / proj.elements[0];
    q.y = (Math.sign(clipPlane.y) + proj.elements[9]) / proj.elements[5];
    q.z = -1.0;
    q.w = (1.0 + proj.elements[10]) / proj.elements[14];

    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    proj.elements[2] = clipPlane.x;
    proj.elements[6] = clipPlane.y;
    proj.elements[10] = clipPlane.z + 1.0 - CLIP_BIAS;
    proj.elements[14] = clipPlane.w;

    const currentTarget = renderer.getRenderTarget();
    const currentToneMapping = renderer.toneMapping;
    const currentXrEnabled = renderer.xr.enabled;
    const currentShadowAutoUpdate = renderer.shadowMap.autoUpdate;

    group.visible = false;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.NoToneMapping;

    try {
      renderer.setRenderTarget(renderTarget);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, reflectionCamera);
    } finally {
      renderer.xr.enabled = currentXrEnabled;
      renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
      renderer.toneMapping = currentToneMapping;
      renderer.setRenderTarget(currentTarget);
      group.visible = true;
    }

    lastCamPos.copy(cameraWorldPosition);
    lastCamQuat.copy(camera.quaternion);
    lastResizeRevision = resizeRevision;
    lastRenderMs = now;
  }

  function dispose() {
    for (const geo of ownedGeometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    renderTarget.dispose();
  }

  return { group, resize, render, dispose };
}
