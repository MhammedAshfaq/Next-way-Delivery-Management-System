import {
  AdditiveBlending,
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VehicleKind } from './city-map';

const INK = '#16202e';
const JACKET = '#48658c';
const ORANGE = '#ff7a24';
const WHITE = '#eef2f7';
const RUBBER = '#07090c';
const METAL = '#5d6978';

/** Larger than life, so that deliveries can be followed from above the city. */
const SCALE: Record<VehicleKind, number> = { bike: 10, van: 5.4 };

/** Builds a vehicle that faces +z and stands on the ground. Sizes are real, in metres. */
export function createVehicle(kind: VehicleKind): Group {
  const vehicle = kind === 'bike' ? createBike() : createVan();
  vehicle.scale.setScalar(SCALE[kind]);
  return vehicle;
}

/** A delivery scooter with its rider and an insulated box. */
function createBike(): Group {
  const body = mergeGeometries([
    wheel(0.3, 0.09, 0, 0.72),
    wheel(0.3, 0.1, 0, -0.62),
    // Floor, tail, front shield, seat.
    box(0.3, 0.1, 0.75, INK, 0, 0.36, 0.12),
    box(0.34, 0.36, 0.72, ORANGE, 0, 0.58, -0.5, -0.08),
    box(0.42, 0.62, 0.09, ORANGE, 0, 0.72, 0.56, -0.24),
    box(0.3, 0.1, 0.66, INK, 0, 0.82, -0.34),
    rod(0.035, 0.62, METAL, 0, 0.55, 0.68, -0.3),
    // Handlebar and mirrors.
    paint(new CylinderGeometry(0.025, 0.025, 0.66, 6).rotateZ(Math.PI / 2), METAL).translate(0, 1.06, 0.48),
    box(0.12, 0.08, 0.02, INK, 0.33, 1.24, 0.46),
    box(0.12, 0.08, 0.02, INK, -0.33, 1.24, 0.46),
    // Rider: torso, arms, legs, boots, helmet, visor.
    paint(new CapsuleGeometry(0.2, 0.36, 4, 10).rotateX(0.16), JACKET).translate(0, 1.24, -0.16),
    box(0.3, 0.1, 0.03, ORANGE, 0, 1.32, -0.37, 0.16),
    limb(0.055, 0.56, JACKET, 0.25, 1.2, 0.14, 1.15),
    limb(0.055, 0.56, JACKET, -0.25, 1.2, 0.14, 1.15),
    limb(0.085, 0.42, '#2a3648', 0.15, 0.88, 0.06, 1.45),
    limb(0.085, 0.42, '#2a3648', -0.15, 0.88, 0.06, 1.45),
    limb(0.07, 0.4, '#2a3648', 0.16, 0.62, 0.3, 0.15),
    limb(0.07, 0.4, '#2a3648', -0.16, 0.62, 0.3, 0.15),
    paint(new SphereGeometry(0.17, 14, 10), WHITE).translate(0, 1.72, -0.06),
    box(0.24, 0.11, 0.08, RUBBER, 0, 1.71, 0.08),
    // Delivery box with a reflective band.
    box(0.62, 0.6, 0.58, ORANGE, 0, 1.24, -0.76),
    box(0.64, 0.08, 0.6, WHITE, 0, 1.1, -0.76),
    box(0.64, 0.05, 0.6, INK, 0, 1.55, -0.76),
  ]);
  const vehicle = new Group();
  vehicle.add(new Mesh(body, createBodyMaterial()));
  vehicle.add(createLamps([[0, 0.94, 0.65]], [[0, 0.72, -0.9]], 0.085));
  vehicle.add(createHeadlight(2.6, 9, 0.7));
  return vehicle;
}

/** A panel van in NEXTWAY colors. */
function createVan(): Group {
  const profile = new Shape();
  profile.moveTo(-2.6, 0.42);
  profile.lineTo(2.55, 0.42);
  profile.quadraticCurveTo(2.75, 0.5, 2.72, 0.95);
  profile.lineTo(1.95, 1.22);
  profile.lineTo(1.2, 2.15);
  profile.quadraticCurveTo(1.05, 2.32, 0.7, 2.34);
  profile.lineTo(-2.45, 2.34);
  profile.quadraticCurveTo(-2.65, 2.32, -2.66, 2.1);
  profile.closePath();
  const shell = new ExtrudeGeometry(profile, {
    depth: 1.78,
    bevelEnabled: true,
    bevelSize: 0.07,
    bevelThickness: 0.07,
    bevelSegments: 2,
  });
  // The profile is drawn facing +x; turn it to face +z and centre it.
  shell.rotateY(-Math.PI / 2).translate(0.89, 0, 0);

  const body = mergeGeometries([
    paint(shell, WHITE),
    box(1.96, 0.2, 5.1, ORANGE, 0, 0.86, -0.05),
    box(1.98, 0.14, 5.2, INK, 0, 0.5, 0),
    box(1.6, 1.04, 0.05, '#0a1420', 0, 1.72, 1.64, -0.68),
    box(1.97, 0.6, 0.82, '#0a1420', 0, 1.72, 0.72),
    wheel(0.37, 0.24, 0.84, 1.7),
    wheel(0.37, 0.24, -0.84, 1.7),
    wheel(0.37, 0.24, 0.84, -1.65),
    wheel(0.37, 0.24, -0.84, -1.65),
  ]);
  const vehicle = new Group();
  vehicle.add(new Mesh(body, createBodyMaterial()));
  vehicle.add(
    createLamps([[0.66, 0.92, 2.74], [-0.66, 0.92, 2.74]], [[0.8, 1.15, -2.72], [-0.8, 1.15, -2.72]], 0.13),
  );
  const lettering = new MeshBasicMaterial({ map: createLettering(), transparent: true });
  for (const side of [1, -1]) {
    const sign = new Mesh(new PlaneGeometry(2.5, 0.62), lettering);
    sign.position.set(side * 0.98, 1.66, -1.1);
    sign.rotation.y = (side * Math.PI) / 2;
    vehicle.add(sign);
  }
  vehicle.add(createHeadlight(4.6, 13, 2.7));
  return vehicle;
}

function createBodyMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12 });
}

type Position = [x: number, y: number, z: number];

function createLamps(front: Position[], rear: Position[], radius: number): Mesh {
  const lamp = (position: Position, color: Color) =>
    paint(new SphereGeometry(radius, 8, 6), color).translate(...position);
  // Brighter than white, which is what makes them glow.
  const headlight = new Color(5, 4.6, 3.8);
  const taillight = new Color(4.5, 0.25, 0.12);
  return new Mesh(
    mergeGeometries([
      ...front.map((position) => lamp(position, headlight)),
      ...rear.map((position) => lamp(position, taillight)),
    ]),
    new MeshBasicMaterial({ vertexColors: true }),
  );
}

/** Light thrown on the road in front, fading with distance. */
function createHeadlight(width: number, length: number, front: number): Mesh {
  const geometry = new PlaneGeometry(1, length, 6, 6).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const colors: number[] = [];
  for (let index = 0; index < position.count; index += 1) {
    const forward = position.getZ(index) / length + 0.5;
    const across = position.getX(index) * 2;
    position.setX(index, (across * (0.35 + forward) * width) / 2);
    const light = (1 - Math.abs(across)) * (1 - forward) ** 1.4 * 0.55;
    colors.push(light, light * 0.9, light * 0.72);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.translate(0, 0.12, front + length / 2);
  return new Mesh(
    geometry,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    }),
  );
}

function createLettering(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = INK;
    context.font = '800 104px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('NEXTWAY', 256, 68, 500);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function box(
  width: number,
  height: number,
  depth: number,
  color: string,
  x: number,
  y: number,
  z: number,
  tilt = 0,
): BufferGeometry {
  return paint(new BoxGeometry(width, height, depth).rotateX(tilt), color).translate(x, y, z);
}

function rod(radius: number, length: number, color: string, x: number, y: number, z: number, tilt: number) {
  return paint(new CylinderGeometry(radius, radius, length, 6).rotateX(tilt), color).translate(x, y, z);
}

function limb(radius: number, length: number, color: string, x: number, y: number, z: number, tilt: number) {
  return paint(new CapsuleGeometry(radius, length - radius * 2, 3, 8).rotateX(tilt), color).translate(x, y, z);
}

function wheel(radius: number, width: number, x: number, z: number): BufferGeometry {
  const tyre = new TorusGeometry(radius - width / 2, width / 2, 8, 18).rotateY(Math.PI / 2);
  const hub = new CylinderGeometry(radius * 0.6, radius * 0.6, width * 0.6, 12).rotateZ(Math.PI / 2);
  return mergeGeometries([paint(tyre, RUBBER), paint(hub, METAL)]).translate(x, radius, z);
}

/** Gives a shape one color and the plain layout that merging requires. */
function paint(source: BufferGeometry, color: string | Color): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  geometry.deleteAttribute('uv');
  const { r, g, b } = new Color(color);
  const colors = Array.from({ length: geometry.getAttribute('position').count }, () => [r, g, b]);
  return geometry.setAttribute('color', new Float32BufferAttribute(colors.flat(), 3));
}
