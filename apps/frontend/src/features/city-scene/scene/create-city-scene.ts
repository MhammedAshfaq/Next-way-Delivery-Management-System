import {
  ACESFilmicToneMapping,
  DirectionalLight,
  HalfFloatType,
  HemisphereLight,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type Material,
  type Object3D,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { loadCityMap, type CityMap } from './city-map';
import { Delivery } from './delivery';
import { createAreasGeometry, createBuildingsGeometry, createRoadsGeometry } from './geometry';
import {
  createBuildingsMaterial,
  createGroundMaterial,
  createRoadGlowMaterial,
  createRoadsMaterial,
  createSkyMaterial,
  type SceneUniforms,
} from './materials';
import { createBeacons, createFountain, createPalms } from './scenery';

export interface CityScene {
  setPaused: (isPaused: boolean) => void;
  /** Flies into the city. Used while the next page opens. */
  flyIn: () => void;
  dispose: () => void;
}

interface CitySceneOptions {
  container: HTMLElement;
  /** Fewer vehicles and no glow effect, for phones. */
  isLite: boolean;
  signal: AbortSignal;
  /** The device cannot keep up, or lost its graphics context. */
  onUnsupported: () => void;
}

/** From full quality down. A device that is still slow on the last one gets the still picture. */
const QUALITY_LEVELS = [
  { pixelRatio: 1.75, hasGlow: true },
  { pixelRatio: 1.25, hasGlow: true },
  { pixelRatio: 1.25, hasGlow: false },
  { pixelRatio: 0.9, hasGlow: false },
];
const LITE_LEVEL = 2;
const SLOW_FRAME_MS = 26;
/** Too slow for a lower quality to help. */
const HOPELESS_FRAME_MS = 110;
const FRAMES_PER_CHECK = 50;
const CHECK_WITHIN_MS = 1500;
const FLIGHT_SECONDS = 1.3;

/** Degrees from top to bottom of the view on a wide screen. */
const FIELD_OF_VIEW = 48;
/** Keeps Burj Khalifa beside the login card, not behind it. */
const CAMERA = new Vector3(300, 320, 1390);
const TARGET = new Vector3(380, 165, 705);
/** Tall screens show less to the sides, so they look closer to Burj Khalifa. */
const TALL_TARGET = new Vector3(250, 165, 705);
const FLIGHT_CAMERA = new Vector3(270, 230, 780);
const FLIGHT_TARGET = new Vector3(40, 300, 0);

/**
 * Resolves once the first picture is on the canvas, or to null when aborted before that. Throws
 * when the browser has no usable WebGL.
 */
export async function createCityScene({
  container,
  isLite,
  signal,
  onUnsupported,
}: CitySceneOptions): Promise<CityScene | null> {
  const map = await loadCityMap();
  if (signal.aborted) {
    return null;
  }

  // Refuses software rendering, which would make the whole page slow.
  const renderer = new WebGLRenderer({
    antialias: isLite,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  const canvas = renderer.domElement;
  const uniforms: SceneUniforms = { uTime: { value: 0 } };
  const deliveries = map.rounds
    .slice(0, isLite ? 3 : undefined)
    .map((round, index) => new Delivery(round, uniforms, (0.12 + index * 0.37) % 1, index));
  const scene = buildCity(
    map,
    uniforms,
    deliveries.map(({ vehicle }) => vehicle.position),
  );
  scene.add(...deliveries.map(({ object }) => object));

  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 5, 9000);
  const composer = isLite ? null : createComposer(renderer, scene, camera);
  const pointer = new Vector2();
  const easedPointer = new Vector2();
  const position = new Vector3();
  const target = new Vector3();

  let level = isLite ? LITE_LEVEL : 0;
  let frame = 0;
  let previousTime: number | null = null;
  let isPaused = false;
  let isDisposed = false;
  let flight: number | null = null;
  let measuredFrames = 0;
  let measuredTime = 0;

  function resize(): void {
    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) {
      return;
    }
    const pixelRatio = Math.min(window.devicePixelRatio, QUALITY_LEVELS[level].pixelRatio);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(clientWidth, clientHeight);
    composer?.setPixelRatio(pixelRatio);
    composer?.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    // Tall screens need a wider view, or they would show only a sliver of the city.
    camera.fov = Math.min(FIELD_OF_VIEW / Math.sqrt(Math.min(camera.aspect, 1.6) / 1.6), 64);
    camera.updateProjectionMatrix();
    draw();
  }

  function placeCamera(): void {
    const time = uniforms.uTime.value;
    // Fast from the first moment, because the picture is already fading out.
    const flown = flight === null ? 0 : Math.sin((Math.min(flight / FLIGHT_SECONDS, 1) * Math.PI) / 2);
    position.set(
      CAMERA.x + Math.sin(time * 0.05) * 120 + easedPointer.x * 26,
      CAMERA.y + Math.sin(time * 0.037) * 16 - easedPointer.y * 12,
      CAMERA.z + Math.cos(time * 0.05) * 30 - 30,
    );
    camera.position.lerpVectors(position, FLIGHT_CAMERA, flown);
    const start = camera.aspect < 1 ? TALL_TARGET : TARGET;
    camera.lookAt(target.lerpVectors(start, FLIGHT_TARGET, flown));
  }

  function draw(): void {
    placeCamera();
    if (composer && QUALITY_LEVELS[level].hasGlow) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  function advance(delta: number): void {
    uniforms.uTime.value += delta;
    easedPointer.lerp(pointer, 1 - Math.exp(-delta * 2.5));
    if (flight !== null) {
      flight += delta;
    }
    for (const delivery of deliveries) {
      delivery.update(delta, deliveries);
    }
  }

  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    const elapsed = previousTime === null ? 0 : now - previousTime;
    previousTime = now;
    advance(Math.min(elapsed, 60) / 1000);
    draw();
    checkSpeed(elapsed);
  }

  /** Lowers the quality on devices that cannot keep up, and gives up on the slowest. */
  function checkSpeed(elapsed: number): void {
    if (elapsed <= 0 || flight !== null) {
      return;
    }
    measuredFrames += 1;
    measuredTime += Math.min(elapsed, 250);
    if (measuredFrames < FRAMES_PER_CHECK && measuredTime < CHECK_WITHIN_MS) {
      return;
    }
    const average = measuredTime / measuredFrames;
    measuredFrames = 0;
    measuredTime = 0;
    if (average <= SLOW_FRAME_MS) {
      return;
    }
    if (level === QUALITY_LEVELS.length - 1 || average > HOPELESS_FRAME_MS) {
      stop();
      onUnsupported();
      return;
    }
    level += 1;
    resize();
  }

  function start(): void {
    if (!frame && !isPaused && !document.hidden && !isDisposed) {
      previousTime = null;
      frame = requestAnimationFrame(tick);
    }
  }

  function stop(): void {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function handleVisibility(): void {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  }

  function handlePointer(event: PointerEvent): void {
    pointer.set(
      (event.clientX / window.innerWidth) * 2 - 1,
      (event.clientY / window.innerHeight) * 2 - 1,
    );
  }

  function handleContextLost(): void {
    stop();
    onUnsupported();
  }

  const resizeObserver = new ResizeObserver(resize);

  function dispose(): void {
    if (isDisposed) {
      return;
    }
    isDisposed = true;
    stop();
    resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('pointermove', handlePointer);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.remove();
    scene.traverse(disposeObject);
    composer?.passes.forEach((pass) => pass.dispose());
    composer?.dispose();
    renderer.dispose();
    // Browsers allow only a few contexts, so give this one back now rather than at some later time.
    renderer.forceContextLoss();
  }

  advance(0);
  await prepareShaders(renderer, scene, camera, composer);
  if (signal.aborted) {
    dispose();
    return null;
  }

  canvas.className = 'block size-full';
  container.append(canvas);
  resize();
  resizeObserver.observe(container);
  document.addEventListener('visibilitychange', handleVisibility);
  canvas.addEventListener('webglcontextlost', handleContextLost);
  if (!isLite) {
    window.addEventListener('pointermove', handlePointer, { passive: true });
  }
  start();

  return {
    setPaused: (nextIsPaused) => {
      isPaused = nextIsPaused;
      if (isPaused) {
        stop();
      } else {
        start();
      }
    },
    flyIn: () => {
      flight = 0;
      isPaused = false;
      start();
    },
    dispose,
  };
}

function buildCity(map: CityMap, uniforms: SceneUniforms, vehicles: Vector3[]): Scene {
  const scene = new Scene();
  // Flat layers do not write depth; the order alone decides which is on top.
  const addLayer = (mesh: Mesh, order: number) => {
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
  };
  addLayer(new Mesh(new SphereGeometry(6500, 32, 16), createSkyMaterial(uniforms)), 0);
  addLayer(
    new Mesh(new PlaneGeometry(13000, 13000).rotateX(-Math.PI / 2), createGroundMaterial(uniforms, 'land')),
    1,
  );
  addLayer(new Mesh(createAreasGeometry(map.parks), createGroundMaterial(uniforms, 'park')), 2);
  addLayer(new Mesh(createAreasGeometry(map.water), createGroundMaterial(uniforms, 'water')), 2);
  const roadsMaterial = createRoadsMaterial(uniforms, vehicles);
  const minorRoads = map.roads.filter(({ isMajor }) => !isMajor);
  const majorRoads = map.roads.filter(({ isMajor }) => isMajor);
  addLayer(new Mesh(createRoadsGeometry(minorRoads), roadsMaterial), 3);
  addLayer(new Mesh(createRoadsGeometry(majorRoads), roadsMaterial), 4);
  addLayer(new Mesh(createRoadsGeometry(map.roads, 5), createRoadGlowMaterial(uniforms)), 5);
  addLayer(new Mesh(createBuildingsGeometry(map.buildings), createBuildingsMaterial(uniforms)), 5);
  scene.add(createPalms(map));

  const fountain = createFountain(map.water, uniforms);
  const beacons = createBeacons(map.buildings, uniforms);
  fountain.renderOrder = 6;
  beacons.renderOrder = 6;
  scene.add(fountain, beacons);

  const moon = new DirectionalLight('#ffe0bf', 1.3);
  moon.position.set(500, 700, 900);
  scene.add(new HemisphereLight('#c3bcc8', '#ff9a52', 1.4), moon);
  return scene;
}

/**
 * Prepares shaders in the background where supported, so typing never stutters. A shader made for
 * the canvas does not fit the composer's off-screen picture, and one that is missing at the first
 * drawing freezes the page, for seconds on a first visit. So with a composer this prepares both:
 * lower quality levels draw straight to the canvas.
 */
async function prepareShaders(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  composer: EffectComposer | null,
): Promise<void> {
  await renderer.compileAsync(scene, camera);
  if (!composer) {
    return;
  }
  const quad = new PlaneGeometry(2, 2);
  const glow = new Scene();
  for (const pass of composer.passes) {
    if (pass instanceof UnrealBloomPass) {
      for (const material of [
        pass.materialHighPassFilter,
        ...pass.separableBlurMaterials,
        pass.compositeMaterial,
        pass.blendMaterial,
      ]) {
        glow.add(new Mesh(quad, material));
      }
    }
  }
  renderer.setRenderTarget(composer.renderTarget1);
  const ready = [renderer.compileAsync(scene, camera), renderer.compileAsync(glow, camera)];
  renderer.setRenderTarget(null);
  await Promise.all(ready);
}

function createComposer(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
  const composer = new EffectComposer(
    renderer,
    new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }),
  );
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.42, 0.55, 0.62));
  composer.addPass(new OutputPass());
  return composer;
}

function disposeObject(object: Object3D): void {
  const { geometry, material } = object as Partial<Mesh>;
  geometry?.dispose();
  for (const item of [material ?? []].flat() as Material[]) {
    const { map } = item as { map?: unknown };
    if (map instanceof Texture) {
      map.dispose();
    }
    item.dispose();
  }
}
