export const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

/** Ray-marched cloud bank, lit from inside by a light that follows the pointer. */
export const FRAGMENT = `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uLight;    // Pointer light, in view space.
uniform float uPower;   // 0 to 1 as the light switches on.
uniform float uLevel;   // Height of the cloud tops.
uniform float uFrame;
uniform sampler2D uNoise;

const int STEPS = 56;
const vec3 NIGHT = vec3(0.0275, 0.0275, 0.051);
const vec3 GREEN = vec3(0.0, 0.90, 0.40);
const vec3 TEAL = vec3(0.0, 0.72, 0.62);

// Smooth 3D noise from one 2D texture read: both z slices are packed in r and g.
float noise(vec3 x) {
  vec3 p = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = p.xy + vec2(37.0, 239.0) * p.z + f.xy;
  vec2 rg = texture2D(uNoise, (uv + 0.5) / 256.0).yx;
  return mix(rg.x, rg.y, f.z);
}

float shape(vec3 p) {
  float swell = noise(vec3(p.x * 0.55 + 4.0, p.z * 0.5, uTime * 0.025)) - 0.5;
  // On wide screens the bank climbs to the right, away from the title.
  float wide = smoothstep(1.0, 1.5, uResolution.x / uResolution.y);
  float top = uLevel + swell * 1.25 + p.x * p.x * 0.04 + p.x * 0.2 * wide;
  return (top - p.y) * 1.75;
}

// Rounded lumps with sharp creases, like a cumulus cloud.
float puff(vec3 p) {
  return abs(noise(p) * 2.0 - 1.0);
}

float densityLow(vec3 p) {
  vec3 q = p * 1.15 + vec3(uTime * 0.05, -uTime * 0.018, uTime * 0.03);
  float n = noise(q * 0.8) * 0.62 + puff(q * 1.5 + 3.1) * 0.38;
  return clamp((shape(p) + (n - 0.46) * 2.9) * 1.35, 0.0, 1.0);
}

float density(vec3 p) {
  vec3 q = p * 1.15 + vec3(uTime * 0.05, -uTime * 0.018, uTime * 0.03);
  float n = noise(q * 0.8) * 0.62 + puff(q * 1.5 + 3.1) * 0.38;
  n += (puff(q * 3.3 + 7.7) - 0.4) * 0.19 + (noise(q * 7.1 + 1.3) - 0.5) * 0.11;
  return clamp((shape(p) + (n - 0.46) * 2.9) * 1.35, 0.0, 1.0);
}

float glow(vec3 p, vec3 light, float falloff) {
  vec3 d = light - p;
  float dist2 = dot(d, d);
  float shadow = densityLow(p + normalize(d) * 0.34);
  return exp(-shadow * 2.1) / (1.0 + dist2 * falloff);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
  vec3 ray = normalize(vec3(uv, 1.9));

  vec3 lightA = vec3(uLight, 4.1);
  vec3 lightB = vec3(sin(uTime * 0.13) * 3.2, uLevel - 0.15, 5.6);

  // Animated dither hides the gaps between steps.
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453 + uFrame * 0.618034);

  float stepSize = 0.085;
  float t = 2.5 + jitter * stepSize;
  float through = 1.0;
  vec3 color = vec3(0.0);

  for (int i = 0; i < STEPS; i++) {
    vec3 p = ray * t;
    float d = shape(p) < -1.75 ? 0.0 : density(p); // Skip empty sky.
    if (d > 0.01) {
      float above = densityLow(p + vec3(0.12, 0.42, 0.18));
      float rim = max(0.0, d - above);

      vec3 lit = vec3(0.010, 0.020, 0.026);
      lit += vec3(0.20, 0.38, 0.34) * rim * 0.5;
      lit += GREEN * glow(p, lightA, 1.7) * 1.9 * uPower;
      lit += TEAL * glow(p, lightB, 1.1) * 0.75 * uPower;
      float core = glow(p, lightA, 9.0);
      lit += vec3(0.55, 1.0, 0.78) * core * core * 1.7 * uPower;

      float alpha = 1.0 - exp(-d * stepSize * 7.5);
      color += lit * alpha * through;
      through *= 1.0 - alpha;
      if (through < 0.02) break;
    }
    t += stepSize * (1.0 + float(i) * 0.012);
  }

  // Faint light in the air around the source.
  float air = exp(-length(uv - uLight * 1.9 / 4.1) * 1.5);
  vec3 sky = NIGHT + GREEN * air * 0.085 * uPower;

  color = color + sky * through;
  color = mix(NIGHT, color, smoothstep(-1.0, -0.62, uv.y));
  color = color / (1.0 + max(color - 0.65, 0.0) * 0.55);

  float grain = fract(sin(dot(gl_FragCoord.xy + uFrame, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(color + (grain - 0.5) / 160.0, 1.0);
}
`;
