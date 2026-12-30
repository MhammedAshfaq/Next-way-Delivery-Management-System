import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Building, CityMap, Point, Road } from './city-map';
import type { SceneUniforms } from './materials';

/** The Dubai Fountain is 275 m long, in the lake at the foot of Burj Khalifa. */
const FOUNTAIN: Point = [85, 215];
const FOUNTAIN_LENGTH = 275;
const JET_SPACING = 5;

/** The streets close enough to the camera for trees to be seen. */
const PALM_AREA = { minX: -300, maxX: 950, minZ: 330, maxZ: 1150 };
const PALM_SPACING = 27;
/** Keeps trees off the delivery stops. */
const STOP_CLEARANCE = 24;

const BEACON_HEIGHT = 130;

export function createFountain(water: Point[][], uniforms: SceneUniforms): Mesh {
  const jets: number[] = [];
  const add = (x: number, z: number, phase: number, power: number) => {
    if (water.some((ring) => isInside(ring, x, z))) {
      jets.push(x, z, phase, power);
    }
  };
  // One long arc, with three rings along it.
  const count = FOUNTAIN_LENGTH / JET_SPACING;
  for (let index = 0; index <= count; index += 1) {
    const along = index / count - 0.5;
    add(
      FOUNTAIN[0] + along * FOUNTAIN_LENGTH,
      FOUNTAIN[1] + 45 * (1 - (along * 2) ** 2),
      along + 0.5,
      1,
    );
  }
  [-0.3, 0, 0.3].forEach((along, ring) => {
    for (let index = 0; index < 14; index += 1) {
      const angle = (index / 14) * Math.PI * 2;
      add(
        FOUNTAIN[0] + along * FOUNTAIN_LENGTH + Math.cos(angle) * 18,
        FOUNTAIN[1] + 8 + Math.sin(angle) * 18,
        ring * 0.33 + index / 42,
        0.55,
      );
    }
  });

  const geometry = new InstancedBufferGeometry();
  const plane = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  geometry.setIndex(plane.index);
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('jet', new InstancedBufferAttribute(new Float32Array(jets), 4));
  geometry.instanceCount = jets.length / 4;

  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 jet;
      varying vec2 vJet;
      varying float vHeight;
      void main() {
        // Three movements that follow one another: a wave, a chorus, and a crossing pattern.
        float wave = 0.5 + 0.5 * sin(jet.z * 13.0 - uTime * 1.5);
        float chorus = 0.45 + 0.55 * abs(sin(uTime * 0.55));
        float crossing = abs(sin(jet.z * 9.4 + uTime * 0.7) * cos(jet.z * 6.0 - uTime * 0.5));
        float movement = mod(uTime / 14.0, 3.0);
        float first = smoothstep(0.8, 1.0, movement);
        float second = smoothstep(1.8, 2.0, movement);
        float third = smoothstep(2.8, 3.0, movement);
        float strength = mix(mix(mix(wave, chorus, first), crossing, second), wave, third);
        float height = (8.0 + 82.0 * strength) * jet.w;

        vec3 base = vec3(jet.x, 0.5, jet.y);
        vec2 toward = normalize(cameraPosition.xz - base.xz);
        float width = 3.2 + position.y * height * 0.07;
        base.xz += vec2(toward.y, -toward.x) * position.x * width;
        base.y += position.y * height;
        vJet = vec2(position.x * 2.0, position.y);
        vHeight = height;
        gl_Position = projectionMatrix * viewMatrix * vec4(base, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vJet;
      varying float vHeight;
      void main() {
        float column = max(1.0 - abs(vJet.x), 0.0);
        // Lamps under the water light the bottom most, and the spray thins out at the top.
        float light = column * column * max(1.0 - vJet.y, 0.0) * (0.35 + 0.65 * exp(-vJet.y * 2.5));
        light *= 0.85 + 0.15 * sin(vJet.y * vHeight * 0.9 - uTime * 16.0);
        gl_FragColor = vec4(vec3(1.0, 0.80, 0.55) * light * 0.95, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const fountain = new Mesh(geometry, material);
  fountain.frustumCulled = false;
  return fountain;
}

/** Date palms along both sides of the streets, as in Downtown Dubai. */
export function createPalms({ roads, buildings, water, rounds }: CityMap): InstancedMesh {
  const stops = rounds.flatMap(({ points, stops: indexes }) => indexes.map((index) => points[index]));
  const nearby = roads.filter(({ points }) => points.some(isInPalmArea));
  const roadsNear = createNearbyFinder(nearby, ({ points }) => points);
  const buildingsNear = createNearbyFinder(buildings, ({ ring }) => ring);
  const places = nearby
    .filter(({ width }) => width >= 7 && width <= 16)
    .flatMap(placesBeside)
    .filter(
      ([x, z]) =>
        isInPalmArea([x, z]) &&
        roadsNear(x, z).every((road) => distanceToRoad(road, x, z) > road.width / 2 + 1.5) &&
        stops.every(([stopX, stopZ]) => Math.hypot(stopX - x, stopZ - z) > STOP_CLEARANCE) &&
        !buildingsNear(x, z).some(({ ring }) => isInside(ring, x, z)) &&
        !water.some((ring) => isInside(ring, x, z)),
    );

  const palms = new InstancedMesh(
    createPalmGeometry(),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide }),
    places.length,
  );
  const matrix = new Matrix4();
  const scale = new Vector3();
  places.forEach(([x, z], index) => {
    const size = 1.25 + ((index * 0.618) % 1) * 0.45;
    matrix.makeRotationY(index * 2.4).scale(scale.setScalar(size));
    matrix.setPosition(x, 0, z);
    palms.setMatrixAt(index, matrix);
  });
  palms.frustumCulled = false;
  return palms;
}

/** The red warning lights that aircraft need on tall buildings. */
export function createBeacons(buildings: Building[], uniforms: SceneUniforms): Points {
  const towers = buildings
    .filter(({ height }) => height > BEACON_HEIGHT)
    .sort((a, b) => b.height - a.height)
    .map(({ height, ring }) => ({ height, center: centerOf(ring) }));
  // A tower is stored as several parts; only its highest one carries the light.
  const tops = towers.filter(({ center }, index) =>
    towers
      .slice(0, index)
      .every((taller) => Math.hypot(taller.center[0] - center[0], taller.center[1] - center[1]) > 45),
  );
  const geometry = new BufferGeometry().setAttribute(
    'position',
    new Float32BufferAttribute(tops.flatMap(({ height, center: [x, z] }) => [x, height + 3, z]), 3),
  );
  const beacons = new Points(
    geometry,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying float vPower;
        void main() {
          vPower = 0.25 + 0.75 * smoothstep(0.2, 0.9, sin(uTime * 2.2 + position.x));
          vec4 view = viewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(11000.0 / -view.z, 5.0, 16.0);
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vPower;
        void main() {
          float glow = max(1.0 - length(gl_PointCoord * 2.0 - 1.0), 0.0);
          gl_FragColor = vec4(vec3(2.6, 0.16, 0.08) * glow * glow * vPower, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  beacons.frustumCulled = false;
  return beacons;
}

function createPalmGeometry(): BufferGeometry {
  const trunk = new CylinderGeometry(0.22, 0.36, 9, 5).translate(0, 4.5, 0).toNonIndexed();
  trunk.deleteAttribute('uv');
  const positions: number[] = [];
  const fronds = 9;
  for (let index = 0; index < fronds; index += 1) {
    const angle = (index / fronds) * Math.PI * 2;
    const at = (out: number, y: number, side: number) => [
      Math.cos(angle) * out - Math.sin(angle) * side,
      y,
      Math.sin(angle) * out + Math.cos(angle) * side,
    ];
    const droop = index % 2 ? 0 : 1.1;
    const [root, left, right] = [at(0, 9, 0), at(2, 10 - droop * 0.4, -0.65), at(2, 10 - droop * 0.4, 0.65)];
    const tip = at(4.1, 7.9 - droop, 0);
    positions.push(...root, ...left, ...right, ...left, ...tip, ...right);
  }
  const crown = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
  crown.computeVertexNormals();
  return mergeGeometries([paint(trunk, '#7a5a3c'), paint(crown, '#454f2b')]);
}

function paint(geometry: BufferGeometry, color: string): BufferGeometry {
  const { r, g, b } = new Color(color);
  const colors = Array.from({ length: geometry.getAttribute('position').count }, () => [r, g, b]);
  return geometry.setAttribute('color', new Float32BufferAttribute(colors.flat(), 3));
}

function placesBeside({ points, width }: Road): Point[] {
  const places: Point[] = [];
  let next = PALM_SPACING / 2;
  let along = 0;
  for (let index = 1; index < points.length; index += 1) {
    const [ax, az] = points[index - 1];
    const [bx, bz] = points[index];
    const length = Math.hypot(bx - ax, bz - az) || 1;
    for (; next <= along + length; next += PALM_SPACING) {
      const share = (next - along) / length;
      const offset = width / 2 + 3;
      for (const side of [-offset, offset]) {
        places.push([
          ax + (bx - ax) * share - ((bz - az) / length) * side,
          az + (bz - az) * share + ((bx - ax) / length) * side,
        ]);
      }
    }
    along += length;
  }
  return places;
}

/** Skips everything that is clearly too far away, so that placing the trees does not hold up typing. */
function createNearbyFinder<Item>(items: Item[], pointsOf: (item: Item) => Point[]) {
  const MARGIN = 14;
  const boxes = items.map((item) => {
    const points = pointsOf(item);
    const xs = points.map(([x]) => x);
    const zs = points.map(([, z]) => z);
    return {
      item,
      minX: Math.min(...xs) - MARGIN,
      maxX: Math.max(...xs) + MARGIN,
      minZ: Math.min(...zs) - MARGIN,
      maxZ: Math.max(...zs) + MARGIN,
    };
  });
  return (x: number, z: number): Item[] =>
    boxes
      .filter(({ minX, maxX, minZ, maxZ }) => x > minX && x < maxX && z > minZ && z < maxZ)
      .map(({ item }) => item);
}

function isInPalmArea([x, z]: Point): boolean {
  return x > PALM_AREA.minX && x < PALM_AREA.maxX && z > PALM_AREA.minZ && z < PALM_AREA.maxZ;
}

function distanceToRoad({ points }: Road, x: number, z: number): number {
  let nearest = Infinity;
  for (let index = 1; index < points.length; index += 1) {
    const [ax, az] = points[index - 1];
    const dx = points[index][0] - ax;
    const dz = points[index][1] - az;
    const share = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
    nearest = Math.min(nearest, Math.hypot(x - ax - share * dx, z - az - share * dz));
  }
  return nearest;
}

function isInside(ring: Point[], x: number, z: number): boolean {
  let isIn = false;
  ring.forEach(([ax, az], index) => {
    const [bx, bz] = ring[(index + 1) % ring.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) {
      isIn = !isIn;
    }
  });
  return isIn;
}

function centerOf(ring: Point[]): Point {
  const sum = ring.reduce(([sumX, sumZ], [x, z]) => [sumX + x, sumZ + z] as const, [0, 0] as Point);
  return [sum[0] / ring.length, sum[1] / ring.length];
}
