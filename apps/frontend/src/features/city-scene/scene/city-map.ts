/** Reads the file written by scripts/build-dubai-map.mjs, which describes each format. */

export type Point = readonly [x: number, z: number];
export type VehicleKind = 'bike' | 'van';

export interface Building {
  height: number;
  base: number;
  ring: Point[];
}

export interface Road {
  width: number;
  isOneWay: boolean;
  isMajor: boolean;
  points: Point[];
}

/** A closed delivery route. Stops are indexes into `points` and alternate pickup and drop-off. */
export interface Round {
  vehicle: VehicleKind;
  points: Point[];
  stops: number[];
}

/** Metres east (x) and south (z) of Burj Khalifa. */
export interface CityMap {
  buildings: Building[];
  roads: Road[];
  water: Point[][];
  parks: Point[][];
  rounds: Round[];
}

interface EncodedMap {
  buildings: number[][];
  roads: number[][];
  water: number[][];
  parks: number[][];
  rounds: { vehicle: VehicleKind; stops: number[]; points: number[] }[];
}

export async function loadCityMap(): Promise<CityMap> {
  // Loaded as text: a file this size is slow to type-check and to parse as JavaScript.
  const { default: text } = await import('../data/dubai-map.json?raw');
  const map = JSON.parse(text) as EncodedMap;
  return {
    buildings: map.buildings.map(([height, base, ...ring]) => ({
      height: height / 2,
      base: base / 2,
      ring: decode(ring, 2),
    })),
    roads: map.roads.map(([width, isOneWay, isMajor, ...points]) => ({
      width,
      isOneWay: isOneWay === 1,
      isMajor: isMajor === 1,
      points: decode(points, 2),
    })),
    water: map.water.map((ring) => decode(ring, 2)),
    parks: map.parks.map((ring) => decode(ring, 2)),
    rounds: map.rounds.map((round) => ({ ...round, points: decode(round.points, 10) })),
  };
}

function decode(values: number[], scale: number): Point[] {
  const points: Point[] = [];
  let x = 0;
  let z = 0;
  for (let index = 0; index < values.length; index += 2) {
    x += values[index];
    z += values[index + 1];
    points.push([x / scale, z / scale]);
  }
  return points;
}
