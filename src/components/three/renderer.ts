import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { cameraAt } from "./route";

function skyDome() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        float height = smoothstep(-.04, .46, ray.y);
        vec3 color = mix(vec3(.96, .89, .72), vec3(.22, .58, .94), sqrt(height));
        float glow = max(dot(ray, normalize(vec3(.86, .34, -.45))), 0.);
        color += vec3(.65, .39, .15) * pow(glow, 13.);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), material);
}

// Repeating gravel in world space keeps the surface detailed at eye level.
function asphaltMaterial() {
  const noise = new Uint8Array(256 * 256);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 255;
  const grain = new THREE.DataTexture(noise, 256, 256, THREE.RedFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.generateMipmaps = true;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.needsUpdate = true;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain };
    shader.vertexShader = "varying vec2 ground;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nground = (modelMatrix * vec4(position, 1.)).xz;",
    );
    shader.fragmentShader = "uniform sampler2D grain; varying vec2 ground;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
       float dust = texture2D(grain, ground / 6.).r;
       float wear = texture2D(grain, ground / 115.).r;
       diffuseColor.rgb *= .54 + dust * .67 + wear * .25;`,
    );
  };
  material.addEventListener("dispose", () => grain.dispose());
  return material;
}

export async function createCity(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) throw new Error("WebGL 2 unavailable");
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const response = await fetch("/art/banjarbaru.glb", { signal });
  if (!response.ok) throw new Error("City model unavailable");
  const model = await loader.parseAsync(await response.arrayBuffer(), "");
  signal.throwIfAborted();

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(57, 1, 0.17, 2000);
  const sky = skyDome();
  const sunlight = new THREE.DirectionalLight(0xffe6bd, 3.25);
  sunlight.position.set(365, 282, -325);
  sunlight.target.position.set(0, 0, -180);
  sunlight.castShadow = true;
  const resolution = canvas.clientWidth < 750 ? 2048 : 4096;
  sunlight.shadow.mapSize.setScalar(Math.min(resolution, renderer.capabilities.maxTextureSize));
  Object.assign(sunlight.shadow.camera, {
    left: -335, right: 335, top: 270, bottom: -270, near: 20, far: 930,
  });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.normalBias = 0.065;
  sunlight.shadow.bias = -0.00012;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const surface = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const road = asphaltMaterial();
  model.scene.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    mesh.material.dispose();
    mesh.material = mesh.name === "Antasari" ? road : surface;
    mesh.receiveShadow = true;
    mesh.castShadow = !["Roads", "Parkland", "Antasari"].includes(mesh.name);
  });
  scene.add(model.scene, sky, sunlight, sunlight.target, new THREE.HemisphereLight(0xcdeaff, 0xffdda6, 1.4));
  const haze = new THREE.FogExp2(0xfff2dc, 0.00218);

  scene.fog = haze;

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 72 : 57;
    camera.updateProjectionMatrix();
    const resolutionScale = Math.sqrt(1800000 / (width * height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6, resolutionScale));
    renderer.setSize(width, height, false);
  }

  function draw(progress: number) {
    const { position, target } = cameraAt(progress);
    if (camera.aspect < 1) {
      // Centre the approach on the monument when the field of view is narrow.
      target.x += 63 * (1 - THREE.MathUtils.smoothstep(progress, 0, 0.12));
    }
    // Thin the haze as the scene flattens into the public map.
    haze.density = 0.00218 - 0.0013 * THREE.MathUtils.smoothstep(progress, 0.86, 1);
    camera.position.copy(position);
    camera.lookAt(target);
    sky.position.copy(position);
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((mesh) => {
      if (mesh instanceof THREE.Mesh) mesh.geometry.dispose();
    });
    sky.material.dispose();
    surface.dispose();
    road.dispose();
    sunlight.shadow.dispose();
    renderer.dispose();
  }

  return { resize, draw, dispose };
}
