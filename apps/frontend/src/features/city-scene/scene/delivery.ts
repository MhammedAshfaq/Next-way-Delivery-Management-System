import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Round } from './city-map';
import { createRouteGeometry } from './geometry';
import {
  createBeamMaterial,
  createPulseMaterial,
  createRouteMaterial,
  type RouteUniforms,
  type SceneUniforms,
} from './materials';
import { createVehicle } from './vehicles';

const TOP_SPEED = 27;
const ACCELERATION = 9;
const BRAKING = 30;
/** Drivers watch the road ahead at this many points, this far apart. */
const LOOKOUT_POINTS = 14;
const LOOKOUT_STEP = 6;
/** Two routes closer than this need one vehicle to wait, at the gap below before the place. */
const CLEARANCE = 17;
const WAITING_GAP = 26;

const STOP_SECONDS = 3.6;
/** When, during a stop, the parcel leaves the ground or the vehicle, and how long it is in the air. */
const HANDOVER_START = 0.8;
const HANDOVER_SECONDS = 1.1;
/** At a stop the vehicle pulls over toward the kerb, where the parcel is. */
const PULL_OVER = 2;
const PULL_OVER_LENGTH = 45;
/** From the driving line. The map shows no building this close to any of the stops. */
const KERB_DISTANCE = 14;
const PARCEL_SIZE = 7;

const PICKUP_COLOR = new Color(0.25, 0.72, 0.95);
const DROPOFF_COLOR = new Color(1, 0.42, 0.1);

const STATUSES = ['Pickup', 'Picked up', 'Drop-off', 'Delivered'] as const;
type Status = (typeof STATUSES)[number];

/** One vehicle driving its round forever: collect a parcel, deliver it, go to the next one. */
export class Delivery {
  readonly object = new Group();
  readonly vehicle: Group;
  private readonly parcel: Mesh;
  private readonly marker = new Group();
  private readonly route: RouteUniforms;
  private readonly beam: { uColor: { value: Color }; uPower: { value: number } };
  private readonly labels = STATUSES.map((status) => ({ status, sprite: createLabel(status) }));
  /** Metres along the round at which each stop is, ending with the first stop again. */
  private readonly stops: number[];
  private readonly spacing: number;
  private readonly length: number;
  private readonly kerb = new Vector3();
  private readonly cargo = new Vector3();
  private leg: number;
  private travelled: number;
  private speed = 0;
  private stoppedFor: number | null = null;
  /** Places on the road ahead, with the direction of the road there. */
  private readonly lookout: [x: number, z: number, direction: number][] = [];

  constructor(
    private readonly round: Round,
    uniforms: SceneUniforms,
    /** How far through its round the vehicle starts, from 0 to 1. */
    start: number,
    /** Decides who goes first where two rounds cross: the lowest number. */
    private readonly priority: number,
  ) {
    const { points } = round;
    this.length = points.reduce((sum, [x, z], index) => {
      const [nextX, nextZ] = points[(index + 1) % points.length];
      return sum + Math.hypot(nextX - x, nextZ - z);
    }, 0);
    this.spacing = this.length / points.length;
    this.stops = [...round.stops.map((index) => index * this.spacing), this.length];
    this.travelled = start * this.length;
    this.leg = this.stops.filter((stop) => stop <= this.travelled).length - 1;

    this.route = { ...uniforms, uStart: { value: 0 }, uHead: { value: 0 }, uEnd: { value: 0 } };
    const line = new Mesh(createRouteGeometry(points, 6), createRouteMaterial(this.route));
    line.position.y = 0.6;
    line.renderOrder = 6;

    this.vehicle = createVehicle(round.vehicle);
    this.parcel = new Mesh(
      new BoxGeometry(PARCEL_SIZE, PARCEL_SIZE, PARCEL_SIZE),
      new MeshStandardMaterial({ color: '#d9a066', emissive: '#7a3c10', emissiveIntensity: 0.9 }),
    );
    this.beam = { uColor: { value: PICKUP_COLOR.clone() }, uPower: { value: 1 } };
    this.buildMarker(uniforms);
    this.object.add(line, this.vehicle, this.parcel, this.marker);
    this.aimAtNextStop();
    this.placeVehicle();
    this.lookAhead();
  }

  update(delta: number, all: readonly Delivery[]): void {
    if (this.stoppedFor === null) {
      this.drive(delta, all);
    } else {
      this.stoppedFor += delta;
      if (this.stoppedFor >= STOP_SECONDS) {
        this.startNextLeg();
      }
    }
    this.placeVehicle();
    this.lookAhead();
    this.placeParcel();
    this.route.uStart.value = this.stops[this.leg];
    this.route.uHead.value = this.travelled;
    this.route.uEnd.value = this.stops[this.leg + 1];
  }

  private drive(delta: number, all: readonly Delivery[]): void {
    const end = this.stops[this.leg + 1];
    const bend = Math.min(Math.abs(this.turnAhead(22)), 1);
    const allowed = Math.min(
      TOP_SPEED * (1 - bend * 0.55),
      1 + Math.sqrt(2 * ACCELERATION * (end - this.travelled)),
      ...all.map((other) => this.speedBehind(other)),
    );
    this.speed = MathUtils.clamp(
      allowed,
      Math.max(this.speed - BRAKING * delta, 0),
      this.speed + ACCELERATION * delta,
    );
    this.travelled = Math.min(this.travelled + this.speed * delta, end);
    if (this.travelled >= end) {
      this.stoppedFor = 0;
      this.speed = 0;
    }
  }

  /** The fastest this vehicle may go without driving into another one. */
  private speedBehind(other: Delivery): number {
    if (other === this) {
      return Infinity;
    }
    // The first place that both reach. The nearer vehicle goes first, and the other one waits.
    let mine = Infinity;
    let theirs = Infinity;
    this.lookout.forEach(([x, z, direction], own) => {
      other.lookout.forEach(([otherX, otherZ, otherDirection], index) => {
        const isNearer = own + index < mine + theirs;
        const isOncoming = Math.cos(direction - otherDirection) < -0.6;
        if (isNearer && !isOncoming && Math.hypot(otherX - x, otherZ - z) < CLEARANCE) {
          mine = own;
          theirs = index;
        }
      });
    });
    const goesFirst = mine === theirs ? this.priority < other.priority : mine < theirs;
    return goesFirst || mine === Infinity ? Infinity : Math.max(mine * LOOKOUT_STEP - WAITING_GAP, 0);
  }

  private lookAhead(): void {
    for (let index = 0; index < LOOKOUT_POINTS; index += 1) {
      const distance = this.travelled + index * LOOKOUT_STEP;
      this.lookout[index] = [...this.drivingPoint(distance), this.directionAt(distance)];
    }
  }

  private startNextLeg(): void {
    this.stoppedFor = null;
    this.leg = (this.leg + 1) % (this.stops.length - 1);
    this.travelled = this.stops[this.leg];
    this.aimAtNextStop();
  }

  /** Stop 0 is a pickup, so every even stop is one. The last entry is stop 0 again. */
  private get isHeadingToPickup(): boolean {
    return ((this.leg + 1) % (this.stops.length - 1)) % 2 === 0;
  }

  private aimAtNextStop(): void {
    const [x, z] = this.pointBeside(this.stops[this.leg + 1], KERB_DISTANCE);
    this.kerb.set(x, 0, z);
    this.marker.position.copy(this.kerb);
    this.beam.uColor.value.copy(this.isHeadingToPickup ? PICKUP_COLOR : DROPOFF_COLOR);
  }

  private placeVehicle(): void {
    const [x, z] = this.drivingPoint(this.travelled);
    const [behindX, behindZ] = this.drivingPoint(this.travelled - 6);
    const [aheadX, aheadZ] = this.drivingPoint(this.travelled + 6);
    this.vehicle.position.set(x, 0.5, z);
    this.vehicle.rotation.y = Math.atan2(aheadX - behindX, aheadZ - behindZ);
    if (this.round.vehicle === 'bike') {
      // A rider leans into a bend, and more so at speed.
      const lean = -this.turnAhead(18) * 0.9 * (this.speed / TOP_SPEED);
      this.vehicle.rotation.z = MathUtils.clamp(lean, -0.4, 0.4);
    }
  }

  /** The place on the road, which moves toward the kerb near this round's stops. */
  private drivingPoint(distance: number): [number, number] {
    const along = MathUtils.euclideanModulo(distance, this.length);
    const toStop = Math.min(...this.stops.map((stop) => Math.abs(stop - along)));
    return this.pointBeside(
      distance,
      PULL_OVER * (1 - MathUtils.smoothstep(toStop, 4, PULL_OVER_LENGTH)),
    );
  }

  /** The bend in the road ahead, in radians. */
  private turnAhead(distance: number): number {
    const turn = this.directionAt(this.travelled + distance) - this.directionAt(this.travelled);
    return Math.atan2(Math.sin(turn), Math.cos(turn));
  }

  private placeParcel(): void {
    const { isHeadingToPickup, stoppedFor } = this;
    const progress =
      stoppedFor === null
        ? 0
        : MathUtils.smoothstep(stoppedFor, HANDOVER_START, HANDOVER_START + HANDOVER_SECONDS);
    // 0 is on the kerb and 1 is on the vehicle.
    const loaded = isHeadingToPickup ? progress : 1 - progress;
    const heading = this.vehicle.rotation.y;
    // The bike's box and the van's load space are both behind the middle of the vehicle.
    this.cargo.set(
      this.vehicle.position.x - Math.sin(heading) * 7,
      this.round.vehicle === 'bike' ? 12 : 8,
      this.vehicle.position.z - Math.cos(heading) * 7,
    );
    this.parcel.visible = loaded < 0.999;
    this.parcel.position.lerpVectors(this.kerb, this.cargo, loaded);
    this.parcel.position.y += (PARCEL_SIZE / 2) * (1 - loaded) + Math.sin(loaded * Math.PI) * 8;
    this.parcel.rotation.y = heading;
    this.parcel.scale.setScalar(1 - loaded * 0.4);

    const isHandedOver = progress > 0.98;
    const current: Status = STATUSES[(isHeadingToPickup ? 0 : 2) + (isHandedOver ? 1 : 0)];
    for (const { status, sprite } of this.labels) {
      sprite.visible = status === current;
    }
    this.beam.uPower.value = isHandedOver ? 2.4 * (1.25 - (stoppedFor ?? 0) / STOP_SECONDS) : 0.75;
  }

  private directionAt(distance: number): number {
    const [ax, az] = this.pointAt(distance - 4);
    const [bx, bz] = this.pointAt(distance + 4);
    return Math.atan2(bx - ax, bz - az);
  }

  /** A place to the right of the driving line. */
  private pointBeside(distance: number, right: number): [number, number] {
    const [x, z] = this.pointAt(distance);
    const direction = this.directionAt(distance);
    return [x - Math.cos(direction) * right, z + Math.sin(direction) * right];
  }

  /** Position on the round, which repeats, at a distance in metres. */
  private pointAt(distance: number): [number, number] {
    const { points } = this.round;
    const position = MathUtils.euclideanModulo(distance, this.length) / this.spacing;
    const index = Math.floor(position);
    const share = position - index;
    const [ax, az] = points[index % points.length];
    const [bx, bz] = points[(index + 1) % points.length];
    return [ax + (bx - ax) * share, az + (bz - az) * share];
  }

  private buildMarker(uniforms: SceneUniforms): void {
    const shared = { ...uniforms, ...this.beam };
    const beam = new Mesh(
      new CylinderGeometry(3, 3, 90, 20, 1, true).translate(0, 45, 0),
      createBeamMaterial(shared),
    );
    const pulse = new Mesh(
      new PlaneGeometry(50, 50).rotateX(-Math.PI / 2).translate(0, 0.8, 0),
      createPulseMaterial(shared),
    );
    beam.renderOrder = 8;
    pulse.renderOrder = 7;
    this.marker.add(beam, pulse, ...this.labels.map(({ sprite }) => sprite));
  }
}

/** A small label that always faces the viewer. */
function createLabel(text: Status): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 88;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = 'rgba(24, 16, 14, 0.88)';
    context.strokeStyle = text.startsWith('Pick') ? '#5cc4ea' : '#ff8534';
    context.lineWidth = 4;
    context.beginPath();
    context.roundRect(3, 3, 314, 82, 41);
    context.fill();
    context.stroke();
    context.fillStyle = '#ffffff';
    context.font = '600 42px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 160, 46);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const label = new Sprite(
    new SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false }),
  );
  label.scale.set(0.076, 0.0209, 1);
  label.position.y = 32;
  label.renderOrder = 9;
  return label;
}
