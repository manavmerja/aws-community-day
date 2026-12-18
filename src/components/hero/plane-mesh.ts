/** Builds a small aircraft from lofted sections. Nose points to +x, up is +y, length is about 1. */

type Vec3 = [number, number, number];
type Ring = { points: Vec3[]; color: Vec3; gloss: number };

const WHITE: Vec3 = [0.86, 0.91, 0.89];
const GREEN: Vec3 = [0.0, 0.78, 0.38];
const GLASS: Vec3 = [0.02, 0.05, 0.06];

/** Floats per vertex: position 3, normal 3, color 3, gloss 1. */
export const STRIDE = 10;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function catmull(a: number, b: number, c: number, d: number, t: number) {
  return (
    0.5 *
    (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
  );
}

/** Joins rings into a skin with smooth normals and appends its triangles to `out`. */
function loft(rings: Ring[], out: number[]) {
  const n = rings[0].points.length;
  const at = (r: number, i: number) =>
    rings[Math.max(0, Math.min(rings.length - 1, r))].points[(i + n) % n];

  const normals = rings.map((ring, r) => {
    const centre = [0, 1, 2].map((c) => ring.points.reduce((sum, p) => sum + p[c], 0) / n);
    return ring.points.map((p, i): Vec3 => {
      const [a, b, c, d] = [at(r + 1, i), at(r - 1, i), at(r, i + 1), at(r, i - 1)];
      const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      const normal = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      const outward =
        normal[0] * (p[0] - centre[0]) +
        normal[1] * (p[1] - centre[1]) +
        normal[2] * (p[2] - centre[2]);
      const length = (Math.hypot(...normal) || 1) * (outward < 0 ? -1 : 1);
      return [normal[0] / length, normal[1] / length, normal[2] / length];
    });
  });

  const push = (r: number, i: number) => {
    const k = i % n;
    out.push(...rings[r].points[k], ...normals[r][k], ...rings[r].color, rings[r].gloss);
  };
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      push(r, i);
      push(r + 1, i);
      push(r + 1, i + 1);
      push(r, i);
      push(r + 1, i + 1);
      push(r, i + 1);
    }
  }
}

function fuselage(out: number[]) {
  // x, centre y, half height, half width
  const stations = [
    [-0.5, 0.036, 0.006, 0.004],
    [-0.45, 0.033, 0.019, 0.014],
    [-0.3, 0.022, 0.039, 0.029],
    [-0.12, 0.01, 0.061, 0.048],
    [0.06, 0.0, 0.071, 0.058],
    [0.2, -0.005, 0.064, 0.055],
    [0.31, -0.007, 0.053, 0.048],
    [0.385, -0.008, 0.041, 0.039],
    [0.425, -0.008, 0.029, 0.029],
    [0.47, -0.008, 0.002, 0.002],
  ];
  const row = (i: number) => stations[Math.max(0, Math.min(stations.length - 1, i))];
  const steps = 6;
  const rings: Ring[] = [];
  for (let k = 0; k <= (stations.length - 1) * steps; k++) {
    const s = Math.min(stations.length - 2, Math.floor(k / steps));
    const t = k / steps - s;
    const [x, cy, ry, rz] = [0, 1, 2, 3].map((c) =>
      catmull(row(s - 1)[c], row(s)[c], row(s + 1)[c], row(s + 2)[c], t),
    );
    rings.push({
      points: Array.from({ length: 28 }, (_, i): Vec3 => {
        const a = (i / 28) * Math.PI * 2;
        return [x, cy + Math.sin(a) * Math.max(ry, 0.001), Math.cos(a) * Math.max(rz, 0.001)];
      }),
      color: s >= 7 ? GREEN : WHITE,
      gloss: 0.7,
    });
  }
  loft(rings, out);
}

function canopy(out: number[]) {
  const rings = Array.from({ length: 17 }, (_, r): Ring => {
    const a = (r / 16) * Math.PI;
    const radius = Math.max(Math.sin(a), 0.01);
    return {
      points: Array.from({ length: 20 }, (_, i): Vec3 => {
        const b = (i / 20) * Math.PI * 2;
        return [
          0.09 - Math.cos(a) * 0.135,
          0.05 + Math.sin(b) * radius * 0.055,
          Math.cos(b) * radius * 0.042,
        ];
      }),
      color: GLASS,
      gloss: 1,
    };
  });
  loft(rings, out);
}

type WingSpec = {
  /** Leading edge, trailing edge and height at the root and tip. */
  root: [number, number, number];
  tip: [number, number, number];
  span: number;
  thickness: number;
  /** Maps span position, chord position, height and foil offset to model space. */
  place: (span: number, x: number, rise: number, offset: number) => Vec3;
  /** Where the green tip begins, from 0 at the root to 1 at the tip. */
  greenFrom: number;
};

function wing({ root, tip, span, thickness, place, greenFrom }: WingSpec, out: number[]) {
  const half = 10;
  const stops = [0, 0.15, 0.6, greenFrom, greenFrom + 0.001, 0.93, 0.975, 1].sort((a, b) => a - b);
  const rings = stops.map((s): Ring => {
    const lead = mix(root[0], tip[0], s);
    const trail = mix(root[1], tip[1], s);
    const rise = mix(root[2], tip[2], s);
    const round = s > 0.9 ? Math.sqrt(Math.max(0.02, 1 - ((s - 0.9) / 0.1) ** 2)) : 1;
    const mid = (lead + trail) / 2;
    const chord = (lead - trail) * mix(0.35, 1, round);
    const points = Array.from({ length: half * 2 }, (_, i): Vec3 => {
      const top = i < half;
      const u = (1 - Math.cos((Math.PI * (top ? i : half * 2 - i)) / half)) / 2;
      const foil =
        5 *
        (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1015 * u ** 4);
      const offset = foil * thickness * chord * round * (top ? 1 : -0.7);
      return place(s * span, mid + chord * (0.5 - u), rise, offset);
    });
    return { points, color: s > greenFrom ? GREEN : WHITE, gloss: 0.5 };
  });
  loft(rings, out);
}

export function buildPlane(): Float32Array<ArrayBuffer> {
  const out: number[] = [];
  fuselage(out);
  canopy(out);
  for (const side of [1, -1]) {
    const place: WingSpec["place"] = (s, x, rise, offset) => [x, rise + offset, side * s];
    wing(
      {
        root: [0.17, -0.06, -0.03],
        tip: [0.085, -0.03, 0.025],
        span: 0.56,
        thickness: 0.13,
        greenFrom: 0.8,
        place,
      },
      out,
    );
    wing(
      {
        root: [-0.37, -0.49, 0.04],
        tip: [-0.42, -0.49, 0.045],
        span: 0.19,
        thickness: 0.1,
        greenFrom: 0.8,
        place,
      },
      out,
    );
  }
  wing(
    {
      root: [-0.33, -0.49, 0],
      tip: [-0.455, -0.525, 0],
      span: 0.2,
      thickness: 0.09,
      greenFrom: 0.3,
      place: (s, x, _rise, offset) => [x, 0.035 + s, offset],
    },
    out,
  );
  return new Float32Array(out);
}

/** Model-space points the trails, tow ropes and propeller attach to. */
export const WING_TIPS: Vec3[] = [
  [-0.02, 0.025, 0.55],
  [-0.02, 0.025, -0.55],
];
export const TAIL: Vec3 = [-0.5, 0.036, 0];
export const PROPELLER: Vec3 = [0.43, -0.008, 0];
