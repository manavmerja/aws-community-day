import { catmull } from "./plane-mesh";
import { depthScale, type Pose, type Vec3 } from "./plane-renderer";

const normalize = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Plane length in view units: about 200px on a laptop, 145px on a phone. */
export const planeScale = (aspect: number) => Math.min(0.46, 0.3 + aspect * 0.1);

function orient(position: Vec3, velocity: Vec3, lean: Vec3, scale: number, alpha: number): Pose {
  const forward = normalize(velocity);
  const side = normalize(cross(forward, normalize(lean)));
  return { position, forward, up: cross(side, forward), side, scale, alpha };
}

/**
 * Intro: right to left, slowing mid-screen so the banner can be read.
 * `t` runs 0 to 1 and `trailing` is the length of everything behind the plane.
 */
export function towPose(t: number, aspect: number, trailing: number): Pose {
  const scale = planeScale(aspect);
  const progress = t + (0.5 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);
  const from = aspect + scale * 0.6;
  const to = -(from + trailing);
  const position: Vec3 = [from + (to - from) * progress, 0.16 + Math.sin(t * 7) * 0.025, 0];
  return orient(position, [-1, 0.03 * Math.cos(t * 7), 0], [0, 1, 0.42], scale, 1);
}

// Screen x in half-widths, screen y and depth. The first and last points only shape the curve.
const ROUTE = [
  [-1.75, -0.12, 0.5],
  [-1.25, 0.02, 0.45],
  [-0.5, 0.2, 0.3],
  [0.2, 0.42, 0],
  [0.68, 0.4, -1.3],
  [0.74, 0.02, -3.6],
  [0.52, -0.34, -6.5],
  [0.2, -0.6, -10],
];

function routeAt(t: number, aspect: number): Vec3 {
  const at = Math.min(0.9999, Math.max(0, t)) * (ROUTE.length - 3);
  const i = Math.floor(at);
  const [x, y, z] = [0, 1, 2].map((c) =>
    catmull(ROUTE[i][c], ROUTE[i + 1][c], ROUTE[i + 2][c], ROUTE[i + 3][c], at - i),
  );
  const w = depthScale(z);
  return [x * aspect * w, y * w, z];
}

/** Hero flight: across the title, then a banked turn down into the cloud. `t` runs 0 to 1. */
export function heroPose(t: number, aspect: number): Pose {
  const step = 0.012;
  const before = routeAt(t - step, aspect);
  const here = routeAt(t, aspect);
  const after = routeAt(t + step, aspect);
  const velocity: Vec3 = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
  const speed = Math.hypot(...velocity) || 1;
  const turn = [0, 1, 2].map((c) => (after[c] - 2 * here[c] + before[c]) / speed / step);
  // Lean into the turn, with a constant tilt so the top of the wings shows.
  const lean: Vec3 = [
    turn[0] * 0.09,
    1,
    0.45 * (1 - smooth(0.4, 0.7, t)) + turn[2] * 0.09,
  ];
  return orient(here, velocity, lean, planeScale(aspect), 1 - smooth(0.74, 0.97, t));
}
