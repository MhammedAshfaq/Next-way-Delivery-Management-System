import { AdditiveBlending, BackSide, DoubleSide, ShaderMaterial, type IUniform, type Vector3 } from 'three';

/**
 * Shared by every material, so one update per frame moves the whole city.
 * A type and not an interface, because Three.js needs it to be assignable to an index signature.
 */
export type SceneUniforms = {
  uTime: IUniform<number>;
};

const COMMON = /* glsl */ `
  uniform float uTime;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // Night sky with the last of the sunset over the Gulf, behind the skyline.
  vec3 skyColor(vec3 direction) {
    float height = max(direction.y, 0.0);
    float sunset = max(dot(normalize(direction.xz + 1e-4), normalize(vec2(-0.75, -0.66))), 0.0);
    vec3 color = mix(vec3(0.026, 0.023, 0.040), vec3(0.0035, 0.0045, 0.012), smoothstep(0.0, 0.45, height));
    color += vec3(0.66, 0.24, 0.055) * pow(sunset, 4.0) * exp(-height * 13.0) * 0.36;
    color += vec3(0.16, 0.065, 0.055) * pow(sunset, 1.5) * exp(-height * 5.5) * 0.22;
    return color;
  }

  vec3 applyHaze(vec3 color, vec3 world) {
    vec3 offset = world - cameraPosition;
    float range = length(offset);
    float amount = 1.0 - exp(-pow(range / 3600.0, 1.9));
    vec3 haze = skyColor(normalize(vec3(offset.x, max(offset.y, 0.0) + range * 0.02, offset.z)));
    return mix(color, haze, clamp(amount * exp(-max(world.y - 60.0, 0.0) / 620.0), 0.0, 1.0));
  }
`;

const OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

const WORLD_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const STRIP_VERTEX = /* glsl */ `
  attribute vec4 strip;
  attribute vec4 detail;
  varying vec3 vWorld;
  varying vec4 vStrip;
  varying vec4 vDetail;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vStrip = strip;
    vDetail = detail;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const STRIP_VARYINGS = /* glsl */ `
  varying vec3 vWorld;
  varying vec4 vStrip;
  varying vec4 vDetail;
`;

export function createSkyMaterial(uniforms: SceneUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vWorld;
      void main() {
        vec3 direction = normalize(vWorld - cameraPosition);
        vec3 color = skyColor(direction);
        vec2 cell = vec2(atan(direction.z, direction.x) * 150.0, direction.y * 150.0);
        float chance = hash(floor(cell));
        float star = smoothstep(0.32, 0.0, length(fract(cell) - 0.5)) * step(0.985, chance);
        color += star * smoothstep(0.12, 0.5, direction.y) * (0.5 + 0.3 * sin(uTime + chance * 900.0));
        gl_FragColor = vec4(color, 1.0);
        ${OUTPUT}
      }
    `,
  });
}

export function createGroundMaterial(uniforms: SceneUniforms, kind: 'land' | 'park' | 'water') {
  const surface = {
    land: /* glsl */ `
      color = vec3(0.0135, 0.0112, 0.0115) * (0.8 + 0.4 * hash(floor(vWorld.xz / 34.0)));
    `,
    park: /* glsl */ `
      color = vec3(0.011, 0.018, 0.010);
    `,
    water: /* glsl */ `
      vec2 p = vWorld.xz * 0.09;
      vec2 ripple = vec2(
        sin(p.x * 1.7 + uTime * 0.9) + sin(p.y * 2.9 - uTime * 1.2),
        sin(p.y * 1.9 + uTime * 0.7) + sin(p.x * 3.1 + uTime)
      ) * 0.022;
      vec3 view = normalize(vWorld - cameraPosition);
      vec3 bounce = normalize(vec3(view.x + ripple.x, -view.y * 0.45, view.z + ripple.y));
      color = vec3(0.009, 0.015, 0.021) + skyColor(bounce) * 0.85;
      // City lights stretched toward the viewer, as they are on real water.
      vec2 toward = normalize(vWorld.xz - cameraPosition.xz);
      vec2 light = vec2(dot(vWorld.xz, vec2(-toward.y, toward.x)) / 5.0, dot(vWorld.xz, toward) / 46.0);
      light.y += hash(vec2(floor(light.x), 9.0));
      vec2 part = abs(fract(light) - 0.5);
      float streak = pow(hash(floor(light)), 9.0) * smoothstep(0.5, 0.0, part.x) * smoothstep(0.5, 0.1, part.y);
      color += vec3(1.0, 0.58, 0.24) * streak * (0.10 + 6.0 * max(ripple.x + ripple.y, 0.0)) * 0.45;
    `,
  }[kind];
  return new ShaderMaterial({
    uniforms,
    depthWrite: false,
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vWorld;
      void main() {
        vec3 color;
        ${surface}
        gl_FragColor = vec4(applyHaze(color, vWorld), 1.0);
        ${OUTPUT}
      }
    `,
  });
}

export function createBuildingsMaterial(uniforms: SceneUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 facade;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vFacade;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normal;
        vFacade = facade;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vFacade;

      vec3 windows(float seed, bool isLandmark, float roof) {
        // Floors and window widths differ between buildings, so none look copied.
        vec2 size = isLandmark ? vec2(1.7, 3.6) : vec2(2.4 + 2.6 * fract(seed * 7.3), 3.3 + fract(seed * 3.7));
        vec2 cell = vec2(vFacade.x, vWorld.y) / size;
        vec2 spread = fwidth(cell);
        float detail = 1.0 - smoothstep(0.3, 0.9, max(spread.x, spread.y));
        vec2 id = floor(cell);
        vec2 inside = abs(fract(cell) - 0.5);
        float pane = smoothstep(0.44, 0.36, inside.x) * smoothstep(0.40, 0.31, inside.y);

        float density = isLandmark ? 0.42 : mix(0.10, 0.46, fract(seed * 5.1)) * smoothstep(5.0, 40.0, roof + 12.0);
        // Rooms are lit in groups, and now and then someone switches a light.
        float moment = floor(uTime * 0.03 + hash(id + seed * 91.0) * 8.0);
        float room = hash(vec2(floor(id.x / 2.0), id.y) + seed * 311.0 + moment * 0.37);
        float lit = step(1.0 - density, mix(room, hash(id * 1.7 + seed * 57.0), 0.45));
        float strength = 0.35 + 0.9 * hash(id + seed * 17.0);

        vec3 warm = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.78, 0.52), hash(id + 5.0));
        vec3 cool = vec3(0.80, 0.90, 1.0);
        vec3 tint = isLandmark ? vec3(1.0, 0.74, 0.46) : mix(warm, cool, step(0.88, fract(seed * 11.7)));
        vec3 light = tint * mix(density * 0.36, pane * lit * strength, detail);
        if (isLandmark) {
          // Steel fins and dark service floors, which stay visible from far away.
          float fins = 0.35 + 0.65 * smoothstep(0.30, 0.5, abs(fract(vFacade.x / 11.0) - 0.5));
          float floors = smoothstep(0.03, 0.06, abs(fract(vWorld.y / 104.0) - 0.5));
          light *= fins * mix(0.25, 1.0, floors) * (0.55 + 0.45 * vNormal.x);
        }
        return light;
      }

      void main() {
        float seed = vFacade.y;
        float roof = vFacade.z;
        bool isLandmark = seed > 1.5;
        vec3 view = normalize(cameraPosition - vWorld);
        float facing = max(dot(vNormal, view), 0.0);
        vec3 glass = mix(vec3(0.018, 0.015, 0.018), vec3(0.044, 0.035, 0.034), fract(seed * 13.1));
        float shine = vNormal.y > 0.5 ? 0.0 : 0.10 + 0.75 * pow(max(1.0 - facing, 0.0), 4.0);
        vec3 color = glass * 0.55 + skyColor(reflect(-view, vNormal)) * shine;

        if (vNormal.y < 0.5) {
          color += windows(seed, isLandmark, roof) * (isLandmark ? 1.9 : 0.62);
          // Street light climbing the lowest floors.
          color += vec3(1.0, 0.52, 0.20) * exp(-vWorld.y / 9.0) * 0.07;
          float edge = smoothstep(roof - 3.2, roof - 2.2, vWorld.y);
          float hasCrown = roof > 90.0 ? step(0.52, fract(seed * 23.0)) : 0.0;
          color += mix(vec3(1.0, 0.52, 0.20), vec3(1.0, 0.78, 0.50), step(0.5, fract(seed * 31.0))) * edge * hasCrown * 0.9;
          if (isLandmark) {
            color += vec3(1.0, 0.80, 0.56) * edge * 0.8;
            color += vec3(1.0, 0.86, 0.70) * smoothstep(560.0, 830.0, vWorld.y) * 0.75;
          }
        } else {
          color += vec3(0.010, 0.008, 0.009);
        }
        gl_FragColor = vec4(applyHaze(color, vWorld), 1.0);
        ${OUTPUT}
      }
    `,
  });
}

/** Road surface with street-lit edges and moving traffic: white lights approach, red ones leave. */
export function createRoadsMaterial(
  uniforms: SceneUniforms,
  /** Where the delivery vehicles are, so that no other traffic drives through them. */
  vehicles: Vector3[],
): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uVehicles: { value: vehicles } },
    side: DoubleSide,
    depthWrite: false,
    vertexShader: STRIP_VERTEX,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${STRIP_VARYINGS}

      uniform vec3 uVehicles[${vehicles.length}];

      vec3 traffic() {
        float width = vDetail.x;
        bool isOneWay = vDetail.y > 0.5;
        float lanes = max(floor(width / 3.4), 2.0);
        float lanePosition = (vStrip.y * 0.5 + 0.5) * lanes;
        float lane = floor(lanePosition);
        float across = fract(lanePosition) - 0.5;
        // Traffic keeps right, so the left half of a two-way road runs backward.
        float heading = isOneWay || vStrip.y > 0.0 ? 1.0 : -1.0;
        float speed = (vDetail.z > 0.5 ? 17.0 : 9.0) * (0.85 + 0.3 * hash(vec2(lane, vDetail.w)));
        float travelled = vStrip.x * heading - uTime * speed;
        float spacing = 38.0;
        float slot = floor(travelled / spacing);
        float chance = hash(vec2(slot, lane * 7.0 + vDetail.w * 3.0));
        float density = vDetail.z > 0.5 ? 0.62 : 0.22;
        float place = fract(travelled / spacing) * spacing - (6.0 + 26.0 * hash(vec2(slot, lane + 40.0)));

        vec2 direction = vStrip.zw * heading;
        float approaching = smoothstep(-0.15, 0.15, dot(direction, normalize(cameraPosition.xz - vWorld.xz)));
        vec3 tint = mix(vec3(1.0, 0.07, 0.03), vec3(1.0, 0.88, 0.70), approaching);
        float pixel = fwidth(vStrip.x);
        float lamp = exp(-pow(place / max(1.5, pixel), 2.0)) + 0.16 * exp(-abs(place) / 7.0);
        float shape = lamp * exp(-pow(across * 3.4, 2.0));
        float detail = 1.0 - smoothstep(3.0, 14.0, pixel);
        for (int index = 0; index < ${vehicles.length}; index++) {
          shape *= smoothstep(16.0, 34.0, distance(vWorld.xz, uVehicles[index].xz));
        }
        return tint * density * mix(0.075, step(1.0 - density, chance) / density * shape, detail);
      }

      void main() {
        float side = abs(vStrip.y);
        vec3 color = mix(vec3(0.022, 0.019, 0.021), vec3(0.036, 0.030, 0.029), vDetail.z);
        float line = smoothstep(0.88, 0.95, side) * smoothstep(1.0, 0.97, side);
        color += vec3(1.0, 0.50, 0.17) * line * (0.10 + 0.20 * vDetail.z);
        color += vec3(1.0, 0.55, 0.22) * (0.012 + 0.018 * vDetail.z);
        color += traffic() * 2.1;
        gl_FragColor = vec4(applyHaze(color, vWorld), 1.0);
        ${OUTPUT}
      }
    `,
  });
}

/** Warm street light spilling over the land beside each road. */
export function createRoadGlowMaterial(uniforms: SceneUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: STRIP_VERTEX,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${STRIP_VARYINGS}
      void main() {
        float lamps = 0.7 + 0.3 * sin(vStrip.x * 0.21);
        float glow = pow(max(1.0 - abs(vStrip.y), 0.0), 2.0) * lamps * (0.030 + 0.045 * vDetail.z);
        float range = length(vWorld - cameraPosition);
        gl_FragColor = vec4(vec3(1.0, 0.47, 0.16) * glow * exp(-range / 2600.0), 1.0);
        ${OUTPUT}
      }
    `,
  });
}

/** Start, vehicle position, and end of the current leg, in metres along the round. */
export type RouteUniforms = SceneUniforms & {
  uStart: IUniform<number>;
  uHead: IUniform<number>;
  uEnd: IUniform<number>;
};

/** The line behind a vehicle on its current leg, with a faint dashed line for what is left. */
export function createRouteMaterial(uniforms: RouteUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: STRIP_VERTEX,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${STRIP_VARYINGS}
      uniform float uStart;
      uniform float uHead;
      uniform float uEnd;
      void main() {
        float along = vStrip.x;
        float side = abs(vStrip.y);
        float isDone = step(uStart, along) * step(along, uHead);
        float isAhead = step(uHead, along) * step(along, uEnd);
        float core = smoothstep(0.55, 0.25, side) + 0.35 * pow(max(1.0 - side, 0.0), 2.0);
        float trail = 0.22 + 0.95 * exp(-(uHead - along) / 95.0);
        float dash = smoothstep(0.42, 0.5, abs(fract((along - uTime * 14.0) / 14.0) - 0.5) + 0.2);
        float light = isDone * core * trail + isAhead * smoothstep(0.42, 0.2, side) * dash * 0.30;
        gl_FragColor = vec4(vec3(1.0, 0.36, 0.07) * light * 1.7, 1.0);
        ${OUTPUT}
      }
    `,
  });
}

/** A column of light over a stop. */
export function createBeamMaterial(uniforms: SceneUniforms & { uColor: IUniform; uPower: IUniform<number> }) {
  return new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float rise = 0.75 + 0.25 * sin(vUv.y * 34.0 - uTime * 5.0);
        gl_FragColor = vec4(uColor * pow(max(1.0 - vUv.y, 0.0), 2.2) * rise * uPower, 1.0);
        ${OUTPUT}
      }
    `,
  });
}

/** Rings spreading over the ground from a stop. */
export function createPulseMaterial(uniforms: SceneUniforms & { uColor: IUniform; uPower: IUniform<number> }) {
  return new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float radius = length(vUv);
        float phase = fract(uTime * 0.55);
        float ring = smoothstep(0.07, 0.0, abs(radius - phase)) * (1.0 - phase);
        float mark = smoothstep(0.03, 0.0, abs(radius - 0.30)) + smoothstep(0.30, 0.0, radius) * 0.35;
        gl_FragColor = vec4(uColor * (ring + mark * 0.7) * uPower, 1.0);
        ${OUTPUT}
      }
    `,
  });
}
