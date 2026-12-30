/**
 * Builds the map behind the sign-in page from OpenStreetMap data (ODbL, credited on the page).
 * Run it only to refresh the map: `node scripts/build-dubai-map.mjs [saved-overpass-response.json]`.
 * Without an argument it downloads the data. The app itself never contacts a map service.
 */
import { readFile, writeFile } from 'node:fs/promises';

const OUTPUT = new URL('../src/features/city-scene/data/dubai-map.json', import.meta.url);
/** Burj Khalifa. Everything is stored in metres east (x) and south (z) of it. */
const ORIGIN = { lat: 25.1972, lon: 55.2744 };
const METRES_PER_LAT = 110_800;
const METRES_PER_LON = 100_750;
const HALF_SIZE = 2600;
const DETAIL_RADIUS = 1500;
/** In metres of extra driving. */
const U_TURN_COST = 1500;

const ROAD_WIDTHS = {
  motorway: 24, trunk: 20, primary: 16, secondary: 13, tertiary: 10,
  motorway_link: 9, trunk_link: 9, primary_link: 8, secondary_link: 8, tertiary_link: 7,
  unclassified: 7, residential: 7,
};
const MAJOR_ROADS = ['motorway', 'trunk', 'primary', 'secondary'];

/**
 * Delivery rounds, as places in metres from the origin that alternate pickup and drop-off. Each is
 * moved to the nearest road, and the route between them follows real roads and one-way rules. The
 * places were chosen because the camera sees them past the towers and the login card.
 */
const ROUNDS = [
  { vehicle: 'bike', stops: [[86, 925], [470, 789], [620, 812], [181, 866]] },
  { vehicle: 'van', stops: [[339, 946], [-12, 705], [136, 770], [536, 720]] },
  { vehicle: 'bike', stops: [[599, 685], [251, 940], [-56, 783], [382, 884]] },
  { vehicle: 'bike', stops: [[181, 866], [-56, 783], [228, 648], [455, 803]] },
  { vehicle: 'van', stops: [[687, 710], [424, 834], [555, 560], [137, 881]] },
  { vehicle: 'bike', stops: [[503, 760], [885, 627], [720, 570], [216, 895]] },
];

const QUERY = `[out:json][timeout:50][bbox:25.178,55.252,25.222,55.305];
(way["highway"~"^(${Object.keys(ROAD_WIDTHS).join('|')})$"];
way["building"];way["building:part"]["height"];relation["building"]["type"="multipolygon"];
way["natural"="water"];relation["natural"="water"];way["leisure"="park"];);
out geom qt;`;

const elements = await loadElements(process.argv[2]);
const roads = elements.filter(({ tags }) => tags?.highway in ROAD_WIDTHS);
const map = {
  buildings: buildBuildings(),
  roads: buildRoads(),
  water: buildAreas(({ tags }) => tags?.natural === 'water', 300),
  parks: buildAreas(({ tags }) => tags?.leisure === 'park', 1500),
  rounds: buildRounds(),
};
await writeFile(OUTPUT, `${JSON.stringify(map)}\n`);
console.log(Object.entries(map).map(([name, items]) => `${name}: ${items.length}`).join(', '));

async function loadElements(path) {
  if (path) {
    return JSON.parse(await readFile(path, 'utf8')).elements;
  }
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'map-data-script' },
    body: new URLSearchParams({ data: QUERY }),
  });
  if (!response.ok) {
    throw new Error(`OpenStreetMap returned ${response.status}. Wait a few minutes and try again.`);
  }
  return (await response.json()).elements;
}

function toMetres({ lat, lon }) {
  return [(lon - ORIGIN.lon) * METRES_PER_LON, (ORIGIN.lat - lat) * METRES_PER_LAT];
}

function outlines(element) {
  if (element.geometry) {
    return [element.geometry.map(toMetres)];
  }
  return (element.members ?? [])
    .filter(({ role, geometry }) => role === 'outer' && geometry)
    .map(({ geometry }) => geometry.map(toMetres))
    .filter(isClosed);
}

function isClosed(points) {
  return points.length > 3 && distance(points[0], points.at(-1)) < 0.5;
}

/** Each building is [height, base height, x, z, dx, dz, ...] in half metres. */
function buildBuildings() {
  const parts = [];
  const whole = [];
  for (const element of elements) {
    const { tags = {} } = element;
    const isPart = 'building:part' in tags;
    if (!isPart && !('building' in tags)) continue;
    for (const outline of outlines(element)) {
      const ring = outline.slice(0, -1);
      if (ring.length < 3) continue;
      const area = Math.abs(signedArea(ring));
      (isPart ? parts : whole).push({
        ring, area, centre: centroid(ring),
        height: number(tags.height) || number(tags['building:levels']) * 3.6 || guessHeight(area, ring),
        base: number(tags.min_height),
      });
    }
  }
  // Where a building is mapped in detailed parts, its plain outline would hide them.
  const plain = whole.filter(({ ring, area, height }) => {
    const inside = parts.filter(({ centre }) => contains(ring, centre));
    return !inside.some((part) => part.height > height * 0.6 || part.area > area * 0.4);
  });
  return [...plain, ...parts]
    .filter(({ centre, area, height, base }) => {
      const range = Math.hypot(...centre);
      return inMap(centre) && area > (base > 0 || height > 300 ? 4 : 70) && height > base &&
        (range < DETAIL_RADIUS || height > 28);
    })
    .map(({ ring, height, base }) => {
      const oriented = signedArea(ring) > 0 ? ring : [...ring].reverse();
      return [Math.round(height * 2), Math.round(base * 2), ...encode(simplify(oriented, 0.8), 2)];
    })
    .filter((building) => building.length >= 8);
}

function guessHeight(area, [[x, z]]) {
  const variation = Math.abs(Math.sin(x * 12.9898 + z * 78.233));
  return area > 1500 ? 14 + variation * 14 : area > 600 ? 9 + variation * 8 : 6 + variation * 4;
}

/** Each road is [width in metres, is one-way, is major, x, z, dx, dz, ...] in half metres. */
function buildRoads() {
  return roads.flatMap(({ tags, geometry }) => {
    const points = simplify(directed(tags, geometry.map(toMetres)), 0.8);
    const isMajor = MAJOR_ROADS.includes(tags.highway);
    if (!points.some(inMap)) return [];
    if (!isMajor && !points.some((point) => Math.hypot(...point) < DETAIL_RADIUS)) return [];
    return [[ROAD_WIDTHS[tags.highway], Number(isOneWay(tags)), Number(isMajor), ...encode(points, 2)]];
  });
}

function buildAreas(matches, minimumArea) {
  return elements.filter(matches).flatMap(outlines)
    .filter((outline) => isClosed(outline) && outline.some(inMap) && Math.abs(signedArea(outline)) > minimumArea)
    .map((outline) => encode(simplify(outline.slice(0, -1), 1.5), 2));
}

function buildRounds() {
  const graph = buildGraph();
  return ROUNDS.map(({ vehicle, stops }) => {
    const nodes = stops.map((stop) => nearestNode(graph, stop));
    const path = [nodes[0]];
    const stopIndexes = [0];
    let previous = null;
    for (let index = 1; index <= nodes.length; index += 1) {
      const leg = findPath(graph, path.at(-1), previous, nodes[index % nodes.length]);
      path.push(...leg.slice(1));
      previous = path.at(-2);
      stopIndexes.push(path.length - 1);
    }
    return { vehicle, ...smoothRound(path.map((id) => graph.points.get(id)), stopIndexes) };
  });
}

function buildGraph() {
  const points = new Map();
  const edges = new Map();
  const connect = (from, to, speed) => {
    if (!edges.has(from)) edges.set(from, []);
    edges.get(from).push({ to, cost: distance(points.get(from), points.get(to)) / speed });
  };
  for (const { tags, nodes, geometry } of roads) {
    // Deliveries stay off motorways, where stopping would look wrong.
    if (/motorway|trunk/.test(tags.highway)) continue;
    const ids = directed(tags, nodes);
    const metres = directed(tags, geometry.map(toMetres));
    ids.forEach((id, index) => points.set(id, metres[index]));
    const speed = tags.highway === 'residential' || tags.highway === 'unclassified' ? 0.5 : 1;
    for (let index = 1; index < ids.length; index += 1) {
      connect(ids[index - 1], ids[index], speed);
      if (!isOneWay(tags)) connect(ids[index], ids[index - 1], speed);
    }
  }
  return { points, edges, usable: largestLoopableArea(points, edges) };
}

/** Nodes that can both reach and be reached from the centre, so that a round can always close. */
function largestLoopableArea(points, edges) {
  const reversed = new Map();
  for (const [from, list] of edges) {
    for (const { to } of list) {
      if (!reversed.has(to)) reversed.set(to, []);
      reversed.get(to).push({ to: from });
    }
  }
  const reach = (start, graph) => {
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      for (const { to } of graph.get(queue.pop()) ?? []) {
        if (!seen.has(to)) { seen.add(to); queue.push(to); }
      }
    }
    return seen;
  };
  let best = new Set();
  const candidates = [...points.keys()].filter((_, index) => index % 97 === 0);
  for (const start of candidates) {
    if (best.has(start)) continue;
    const backwards = reach(start, reversed);
    const both = new Set([...reach(start, edges)].filter((id) => backwards.has(id)));
    if (both.size > best.size) best = both;
  }
  return best;
}

function nearestNode({ points, usable }, target) {
  let best = null;
  for (const id of usable) {
    const range = distance(points.get(id), target);
    if (!best || range < best.range) best = { id, range };
  }
  return best.id;
}

/** Shortest drive that only turns back on itself where there is no reasonable way around. */
function findPath({ edges, usable }, start, cameFrom, goal) {
  const key = (node, previous) => `${node}|${previous}`;
  const open = [{ node: start, previous: cameFrom, cost: 0, parent: null }];
  const done = new Set();
  while (open.length) {
    let lowest = 0;
    for (let index = 1; index < open.length; index += 1) {
      if (open[index].cost < open[lowest].cost) lowest = index;
    }
    const [current] = open.splice(lowest, 1);
    if (current.node === goal && current.parent) {
      const path = [];
      for (let step = current; step; step = step.parent) path.unshift(step.node);
      return path;
    }
    if (done.has(key(current.node, current.previous))) continue;
    done.add(key(current.node, current.previous));
    for (const { to, cost } of edges.get(current.node) ?? []) {
      if (usable.has(to)) {
        const turn = to === current.previous ? U_TURN_COST : 0;
        open.push({ node: to, previous: current.node, cost: current.cost + cost + turn, parent: current });
      }
    }
  }
  throw new Error(`No drivable route between ${start} and ${goal}. Move one of the stops.`);
}

/** Resamples a round every 4 m, rounds its corners, and keeps it on the right-hand side. */
function smoothRound(points, stopIndexes) {
  const STEP = 4;
  const lengths = [0];
  for (let index = 1; index < points.length; index += 1) {
    lengths.push(lengths[index - 1] + distance(points[index - 1], points[index]));
  }
  const total = lengths.at(-1);
  const count = Math.round(total / STEP);
  const samples = [];
  for (let sample = 0, segment = 1; sample < count; sample += 1) {
    const along = (sample / count) * total;
    while (lengths[segment] < along) segment += 1;
    const share = (along - lengths[segment - 1]) / (lengths[segment] - lengths[segment - 1] || 1);
    samples.push(points[segment].map((value, axis) =>
      points[segment - 1][axis] + (value - points[segment - 1][axis]) * share));
  }
  const at = (list, index) => list[(index + count) % count];
  const average = (list) => list.map((_, index) => [0, 1].map((axis) =>
    (at(list, index - 2)[axis] + 2 * at(list, index - 1)[axis] + 3 * at(list, index)[axis] +
      2 * at(list, index + 1)[axis] + at(list, index + 2)[axis]) / 9));
  const smooth = average(average(samples));
  const shifted = average(smooth.map(([x, z], index) => {
    const [ax, az] = at(smooth, index - 1);
    const [bx, bz] = at(smooth, index + 1);
    const length = Math.hypot(bx - ax, bz - az) || 1;
    return [x - ((bz - az) / length) * 2.6, z + ((bx - ax) / length) * 2.6];
  }));
  return {
    stops: stopIndexes.slice(0, -1).map((index) => Math.round((lengths[index] / total) * count) % count),
    points: encode(shifted, 10),
  };
}

function isOneWay({ oneway, junction, highway }) {
  return ['yes', '1', '-1'].includes(oneway) || junction === 'roundabout' || highway === 'motorway';
}

function directed({ oneway }, list) {
  return oneway === '-1' ? [...list].reverse() : list;
}

function number(value) {
  return Number.parseFloat(value) || 0;
}

function inMap([x, z]) {
  return Math.abs(x) < HALF_SIZE && Math.abs(z) < HALF_SIZE;
}

function distance([ax, az], [bx, bz]) {
  return Math.hypot(bx - ax, bz - az);
}

function signedArea(ring) {
  return ring.reduce((sum, [x, z], index) => {
    const [nextX, nextZ] = ring[(index + 1) % ring.length];
    return sum + (x * nextZ - nextX * z) / 2;
  }, 0);
}

function centroid(ring) {
  return [0, 1].map((axis) => ring.reduce((sum, point) => sum + point[axis], 0) / ring.length);
}

function contains(ring, [x, z]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** Ramer-Douglas-Peucker: drops points that are within `tolerance` metres of a straight line. */
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const [ax, az] = points[0];
  const [bx, bz] = points.at(-1);
  const length = Math.hypot(bx - ax, bz - az);
  let farthest = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const [x, z] = points[i];
    const offset = length
      ? Math.abs((bx - ax) * (az - z) - (ax - x) * (bz - az)) / length
      : Math.hypot(x - ax, z - az);
    if (offset > farthest) { farthest = offset; index = i; }
  }
  if (farthest <= tolerance) return [points[0], points.at(-1)];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

/** The first point, then the difference to each next one, as whole numbers of 1/scale metres. */
function encode(points, scale) {
  let previous = [0, 0];
  return points.flatMap((point) => {
    const rounded = point.map((value) => Math.round(value * scale));
    const difference = rounded.map((value, axis) => value - previous[axis]);
    previous = rounded;
    return difference;
  });
}
