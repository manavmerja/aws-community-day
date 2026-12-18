import { catmull } from "./plane-mesh";
import { depthScale, type Pose, type Vec3 } from "./plane-renderer";

/** -1 flies right to left, 1 flies left to right. Intro, hero flight and banner all follow it. */
export const FLIGHT_DIR: -1 | 1 = -1;

const normalize = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Plane length in view units: about 200px on a laptop, 145px on a phone. */
export const planeScale = (aspect: number) => Math.min(0.46, 0.3 + aspect * 0.1);

function orient(position: Vec3, velocity: Vec3, lean: Vec3, scale: number): Pose {
  const forward = normalize(velocity);
  const side = normalize(cross(forward, normalize(lean)));
  return { position, forward, up: cross(side, forward), side, scale, alpha: 1 };
}

/**
 * Intro: slows mid-screen so the banner can be read.
 * `t` runs 0 to 1 and `trailing` is the length of everything behind the plane.
 */
export function towPose(t: number, aspect: number, trailing: number): Pose {
  const scale = planeScale(aspect);
  const progress = t + (0.5 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);
  const edge = aspect + scale * 0.6;
  const from = -FLIGHT_DIR * edge;
  const to = FLIGHT_DIR * (edge + trailing);
  const position: Vec3 = [from + (to - from) * progress, 0.16 + Math.sin(t * 7) * 0.025, 0];
  return orient(position, [FLIGHT_DIR, 0.03 * Math.cos(t * 7), 0], [0, 1, 0.42], scale);
}

// Screen x in half-widths for a plane flying left to right, then screen y and depth.
// The first and last points only shape the curve.
const ROUTE = [
  [-1.9, 0.0, 0.5],
  [-1.3, 0.1, 0.4],
  [-0.4, 0.28, 0.15],
  [0.45, 0.42, 0],
  [1.25, 0.5, -0.25],
  [2.0, 0.56, -0.5],
  [2.6, 0.6, -0.8],
];

function routeAt(t: number, aspect: number): Vec3 {
  const at = Math.min(0.9999, Math.max(0, t)) * (ROUTE.length - 3);
  const i = Math.floor(at);
  const [x, y, z] = [0, 1, 2].map((c) =>
    catmull(ROUTE[i][c], ROUTE[i + 1][c], ROUTE[i + 2][c], ROUTE[i + 3][c], at - i),
  );
  // Tall screens fly higher, so the plane stays in the clear sky above the text.
  const sky = Math.max(0, 1 - aspect) * 0.4;
  const w = depthScale(z);
  return [x * FLIGHT_DIR * aspect * w, (y + sky) * w, z];
}

/** Hero flight: crosses the whole screen and leaves on the far side. `t` runs 0 to 1. */
export function heroPose(t: number, aspect: number): Pose {
  const step = 0.012;
  const before = routeAt(t - step, aspect);
  const after = routeAt(t + step, aspect);
  const velocity: Vec3 = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
  // A constant tilt toward the viewer shows the top of the wings.
  return orient(routeAt(t, aspect), velocity, [0, 1, 0.4], planeScale(aspect));
}
