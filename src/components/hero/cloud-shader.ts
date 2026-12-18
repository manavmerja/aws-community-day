export const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

/**
 * A moonlit cumulus bank, ray-marched from the side.
 * Bright mint tops, shaded undersides and a green glow from below.
 * The canvas is transparent above the cloud so the stars show through.
 */
export const FRAGMENT = `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uSurface; // Height of the cloud top, from -1 (bottom) to 1 (top).
uniform float uFade;    // 0 to 1 as the cloud appears.
uniform sampler2D uNoise;

const int STEPS = 48;
const float DEPTH = 2.4;

const vec3 MOON = vec3(0.36, 1.0, 0.62) * 2.0;
const vec3 SKY_TOP = vec3(0.10, 0.31, 0.235);
const vec3 SKY_DEEP = vec3(0.012, 0.05, 0.04);
const vec3 GREEN = vec3(0.0, 0.92, 0.42);
const vec3 LIGHT_DIR = vec3(-0.32, 0.82, -0.48);

// Smooth 3D noise from one 2D texture read: both z slices are packed in r and g.
float noise(vec3 x) {
  vec3 p = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = p.xy + vec2(37.0, 239.0) * p.z + f.xy;
  vec2 rg = texture2D(uNoise, (uv + 0.5) / 256.0).yx;
  return mix(rg.x, rg.y, f.z);
}

// Rounded lumps with creases between them, like the head of a cauliflower.
float puff(vec3 p) {
  return abs(noise(p) * 2.0 - 1.0);
}

// The skyline: wide swells with smaller domes on top.
float topAt(vec2 xz) {
  float big = noise(vec3(xz.x * 0.7 + uTime * 0.02, 3.7, xz.y * 0.55)) - 0.5;
  float mid = puff(vec3(xz.x * 1.8 - uTime * 0.03, 8.1, xz.y * 1.3)) - 0.5;
  return uSurface + big * 0.3 + mid * 0.16;
}

float density(vec3 p, bool detail, out float top) {
  top = topAt(p.xz);
  float inside = (top - p.y) * 4.4;
  vec3 q = p * vec3(1.55, 1.9, 1.55) + vec3(uTime * 0.04, 0.0, uTime * 0.025);
  float n = noise(q) * 0.55 + puff(q * 2.1 + 3.1) * 0.45;
  if (detail) n += (puff(q * 4.6 + 7.0) - 0.5) * 0.2 + (noise(q * 7.3 + 1.3) - 0.5) * 0.06;
  return clamp(inside + (n - 0.5) * 2.9 - 0.1, 0.0, 1.0);
}

float shade(vec3 p) {
  float top;
  return density(p, false, top);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
  float above = uv.y - uSurface;

  // A faint green haze hangs just over the cloud tops.
  float haze = 0.2 * exp(-max(above, 0.0) * 3.4);

  vec3 color = vec3(0.0);
  float through = 1.0;

  if (above < 0.36) {
    vec3 light = normalize(LIGHT_DIR);
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    // Narrow screens get more lumps across, so the cloud keeps its shape on phones.
    float stretch = 1.0 + max(0.0, 1.0 - uResolution.x / uResolution.y) * 1.7;
    float dz = DEPTH / float(STEPS);
    float z = jitter * dz * 0.45;

    for (int i = 0; i < STEPS; i++) {
      vec3 p = vec3(uv.x * stretch, uv.y, z);
      float top;
      float d = density(p, true, top);
      if (d > 0.012) {
        // Light reaching this point through the cloud above and towards the moon.
        float occlusion = shade(p + light * 0.07) + shade(p + light * 0.19) + shade(p + light * 0.4);
        float lit = exp(-occlusion * 2.2);
        float powder = 1.0 - exp(-d * 3.2);
        float depth = clamp((top - p.y) / 0.5, 0.0, 1.0);

        // Moonlight fades the deeper it goes into the cloud.
        float reach = exp(-max(top - p.y, 0.0) * 3.2);
        vec3 sun = MOON * lit * reach * (0.45 + 0.55 * powder);
        vec3 sky = mix(SKY_TOP, SKY_DEEP, depth);
        vec3 glow = GREEN * exp(-(p.y + 1.0) * 2.4) * 0.34;

        float alpha = 1.0 - exp(-d * dz * 17.0);
        color += (sun + sky + glow) * alpha * through;
        through *= 1.0 - alpha;
        if (through < 0.02) break;
      }
      z += dz;
    }
  }

  vec3 hazeColor = vec3(0.0, 0.62, 0.3) * haze;
  color += hazeColor * through;
  float alpha = 1.0 - through * (1.0 - haze * 0.55);

  // Soft tone curve so the brightest tops don't clip.
  color = color / (1.0 + max(color - 0.7, 0.0) * 0.6);

  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(63.7264, 10.873))) * 43758.5453);
  color += (grain - 0.5) / 190.0 * alpha;
  gl_FragColor = vec4(color, alpha) * uFade;
}
`;
