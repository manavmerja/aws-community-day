export const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

/**
 * The night side of the Earth seen from orbit, with a thin green atmosphere on its edge.
 * All lengths are CSS pixels, measured from the planet's centre, with y pointing up.
 */
export const FRAGMENT = `
precision highp float;

uniform vec2 uCentre;   // Planet centre, from the canvas' bottom left.
uniform float uRadius;
uniform float uScale;   // Canvas pixels per CSS pixel.
uniform float uTop;     // Canvas height, so the glow can end before its top edge.
uniform float uLight;   // Brightest point on the edge, from the centre.
uniform float uSpread;  // How far the light reaches along the edge.
uniform float uSize;    // Glow thickness: 1 on desktops, less on phones.
uniform float uTime;
uniform float uReveal;  // 0 to 1 as dawn spreads along the edge.
uniform vec2 uFlash[3]; // x from the centre, and age in seconds. Negative age is off.
uniform sampler2D uNoise;

const vec3 MINT = vec3(0.80, 1.0, 0.90);
const vec3 GREEN = vec3(0.0, 0.90, 0.46);
const vec3 DEEP = vec3(0.0, 0.42, 0.27);

float noise(vec3 x) {
  vec3 p = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = p.xy + vec2(37.0, 239.0) * p.z + f.xy;
  vec2 rg = texture2D(uNoise, (uv + 0.5) / 256.0).yx;
  return mix(rg.x, rg.y, f.z);
}

float fbm(vec3 p) {
  return noise(p) * 0.5 + noise(p * 2.1 + 5.2) * 0.28 + noise(p * 4.3 + 1.7) * 0.15 + noise(p * 8.9 + 9.1) * 0.07;
}

// Round points of light scattered one per cell. Cells are squashed near the edge, the points are not.
float points(vec2 surface, float cell, float squash, float chance, float size) {
  vec2 grid = surface / cell;
  vec2 id = floor(grid);
  vec3 r = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)))) * 43758.5453);
  vec2 off = (fract(grid) - 0.2 - 0.6 * r.xy) * cell * vec2(1.0, squash);
  return step(1.0 - chance, r.z) * exp(-dot(off, off) / (size * size)) * (0.35 + 0.65 * fract(r.z * 57.0));
}

void main() {
  vec2 pixel = gl_FragCoord.xy / uScale;
  vec2 p = pixel - uCentre;
  float d = length(p) - uRadius; // Below zero is the planet.

  // Dawn: brightest at one point, fading along the edge.
  float away = (p.x - uLight) / (uSpread * (0.25 + 0.75 * uReveal));
  float light = (0.10 + 0.22 * exp(-away * away * 0.32) + 0.9 * exp(-away * away * 2.4)) * uReveal;

  // Crates light the edge where they cross it, then a ripple runs outwards.
  float burst = 0.0;
  float bloom = 0.0;
  float h = max(d, 0.0) / uSize;
  for (int i = 0; i < 3; i++) {
    float age = uFlash[i].y;
    if (age < 0.0) continue;
    float dx = abs(p.x - uFlash[i].x);
    float ring = dx - age * 260.0 * uSize;
    burst += exp(-dx * dx / (1500.0 * uSize)) * smoothstep(0.0, 0.18, age) * exp(-age * 2.0) * 1.5;
    bloom += exp(-sqrt(dx * dx + d * d) / (42.0 * uSize)) * smoothstep(0.0, 0.18, age) * exp(-age * 2.2);
    burst += exp(-ring * ring / (900.0 * uSize)) * exp(-age * 2.4) * 0.5 * smoothstep(0.0, 0.2, age);
  }
  float edge = light + burst;

  float outside = smoothstep(-0.75, 0.75, d);

  // Atmosphere: a hairline, a tight glow and a wide soft one.
  vec3 air = MINT * exp(-h / 1.6) * min(edge * 1.25, 1.3);
  air += GREEN * exp(-h / 9.0) * edge * 0.62;
  air += DEEP * exp(-h / 34.0) * light * 0.55;
  air += DEEP * exp(-h / 105.0) * light * 0.26;
  air += GREEN * bloom * 0.85;
  air *= smoothstep(0.0, 90.0, uTop - pixel.y);

  vec3 ground = vec3(0.0);
  if (d < 1.0) {
    // The point on the sphere under this pixel, slowly turning towards us.
    vec3 n = vec3(p, sqrt(max(0.0, uRadius * uRadius - dot(p, p)))) / uRadius;
    float a = uTime * 0.0035;
    vec3 q = vec3(n.x, n.y * cos(a) - n.z * sin(a), n.y * sin(a) + n.z * cos(a));
    float scale = uRadius / 2160.0;
    float depth = -min(d, 0.0) / uSize;

    float land = smoothstep(0.47, 0.60, fbm(q * 9.0 * scale + 3.0));
    float cloud = smoothstep(0.46, 0.78, fbm(q * vec3(14.0, 22.0, 22.0) * scale + 20.0));

    ground = vec3(0.010, 0.018, 0.020) + vec3(0.006, 0.013, 0.011) * land;

    // Cities: warm points gathered into regions and strung along roads.
    vec2 surface = vec2(q.x, atan(q.y, q.z)) * uRadius;
    float region = smoothstep(0.46, 0.68, fbm(q * 24.0 * scale + 40.0)) * land;
    float road = pow(1.0 - abs(noise(q * 34.0 * scale + 8.0) * 2.0 - 1.0), 5.0) * land;
    float people = clamp(region * 0.7 + road * 0.6, 0.0, 1.0);
    float lamps = points(surface, 5.0, n.z, people * 0.75, 0.75) * 0.55;
    lamps += points(surface + 31.0, 15.0, n.z, people * 0.6, 1.15);
    vec3 warm = vec3(1.0, 0.80, 0.50);
    ground += warm * (lamps + people * people * 0.07) * smoothstep(6.0, 46.0, depth) * (1.0 - cloud * 0.75) * 0.78;

    // Dawn light skims the clouds and fades into the night.
    float skim = exp(-depth / 46.0);
    ground += GREEN * skim * (light * (0.10 + 0.34 * cloud) + bloom * 0.3);
    ground += vec3(0.10, 0.20, 0.17) * cloud * 0.10;
    ground += GREEN * exp(-depth / 6.0) * edge * 0.5;
    ground += MINT * exp(-depth / 1.4) * min(edge, 1.0) * 0.8;
  }

  vec3 color = mix(ground, air, outside);
  float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  color = max(color + dither / 200.0 * step(0.002, color.g), 0.0);
  color = min(color, 1.0);

  // Outside the planet the light adds to the stars behind it.
  float alpha = mix(1.0, max(color.r, max(color.g, color.b)), outside);
  gl_FragColor = vec4(color, alpha);
}
`;
