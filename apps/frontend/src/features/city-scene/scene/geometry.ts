import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';
import type { Building, Point, Road } from './city-map';

/** Buildings this close to the origin are parts of Burj Khalifa, which has its own lighting. */
const LANDMARK_RADIUS = 75;

/** Merges every building into one mesh, so the whole city is a single draw call. */
export function createBuildingsGeometry(buildings: Building[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  /** Distance along the wall, a random number per building, and the roof height. */
  const facades: number[] = [];

  buildings.forEach(({ height, base, ring }, index) => {
    const isLandmark = height > 100 && Math.hypot(...ring[0]) < LANDMARK_RADIUS;
    const seed = isLandmark ? 2 : (index * 0.61803) % 1;
    const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number) => {
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      facades.push(u, seed, height);
    };

    let along = 0;
    ring.forEach(([ax, az], corner) => {
      const [bx, bz] = ring[(corner + 1) % ring.length];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const nx = (bz - az) / length;
      const nz = -(bx - ax) / length;
      const end = along + length;
      add(ax, base, az, nx, 0, nz, along);
      add(ax, height, az, nx, 0, nz, along);
      add(bx, base, bz, nx, 0, nz, end);
      add(bx, base, bz, nx, 0, nz, end);
      add(ax, height, az, nx, 0, nz, along);
      add(bx, height, bz, nx, 0, nz, end);
      along = end;
    });
    for (const [a, b, c] of triangulate(ring)) {
      for (const corner of [a, c, b]) {
        add(ring[corner][0], height, ring[corner][1], 0, 1, 0, 0);
      }
    }
  });

  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new Float32BufferAttribute(normals, 3))
    .setAttribute('facade', new Float32BufferAttribute(facades, 3));
}

export function createAreasGeometry(rings: Point[][]): BufferGeometry {
  const positions = rings.flatMap((ring) =>
    triangulate(ring).flatMap(([a, b, c]) =>
      [a, c, b].flatMap((corner) => [ring[corner][0], 0, ring[corner][1]]),
    ),
  );
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
}

/** Merges roads into flat strips. `widen` scales the width, for the light that spills around them. */
export function createRoadsGeometry(roads: Road[], widen = 1): BufferGeometry {
  const builder = new StripBuilder();
  roads.forEach(({ points, width, isOneWay, isMajor }, index) => {
    builder.add(points, width * widen, [width, isOneWay ? 1 : 0, isMajor ? 1 : 0, index % 100]);
  });
  return builder.build();
}

export function createRouteGeometry(points: Point[], width: number): BufferGeometry {
  const builder = new StripBuilder();
  builder.add([...points, points[0]], width, [width, 1, 0, 0]);
  return builder.build();
}

/** Builds flat strips along lines, with the coordinates that the road shaders need. */
class StripBuilder {
  private readonly positions: number[] = [];
  /** Metres along the line, position across it from -1 (left) to 1 (right), and direction. */
  private readonly strips: number[] = [];
  private readonly details: number[] = [];
  private readonly indexes: number[] = [];

  add(points: Point[], width: number, details: [number, number, number, number]): void {
    let along = 0;
    points.forEach(([x, z], index) => {
      const [ax, az] = points[Math.max(index - 1, 0)];
      const [bx, bz] = points[Math.min(index + 1, points.length - 1)];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const dx = (bx - ax) / length;
      const dz = (bz - az) / length;
      if (index > 0) {
        along += Math.hypot(x - ax, z - az);
        const next = this.positions.length / 3;
        this.indexes.push(next - 2, next, next - 1, next - 1, next, next + 1);
      }
      for (const side of [-1, 1]) {
        this.positions.push(x - (dz * side * width) / 2, 0, z + (dx * side * width) / 2);
        this.strips.push(along, side, dx, dz);
        this.details.push(...details);
      }
    });
  }

  build(): BufferGeometry {
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.positions, 3))
      .setAttribute('strip', new Float32BufferAttribute(this.strips, 4))
      .setAttribute('detail', new Float32BufferAttribute(this.details, 4))
      .setIndex(this.indexes);
  }
}

function triangulate(ring: Point[]): number[][] {
  return ShapeUtils.triangulateShape(
    ring.map(([x, z]) => new Vector2(x, z)),
    [],
  );
}
