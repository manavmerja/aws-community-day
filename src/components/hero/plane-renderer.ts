import { buildPlane, PROPELLER, STRIDE } from "./plane-mesh";

export type Vec3 = [number, number, number];

export type Pose = {
  position: Vec3;
  /** Unit axes of the plane in world space. */
  forward: Vec3;
  up: Vec3;
  side: Vec3;
  scale: number;
  /** 1 = fully visible, 0 = swallowed by the cloud. */
  alpha: number;
};

/** Camera distance. At z = 0 the view is 2 units tall. */
const CAMERA = 4;
export const depthScale = (z: number) => (CAMERA - z) / CAMERA;

const PROJECT = `
uniform float uAspect;
vec4 project(vec3 p) {
  float w = (${CAMERA.toFixed(1)} - p.z) / ${CAMERA.toFixed(1)};
  return vec4(p.x / uAspect, p.y, -p.z * 0.08 * w, w);
}
`;

const BODY_VERTEX = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aGloss;
uniform mat3 uAxes;
uniform vec3 uOffset;
uniform float uScale;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vWorld;
varying float vGloss;
${PROJECT}
void main() {
  vWorld = uAxes * aPosition * uScale + uOffset;
  vNormal = uAxes * aNormal;
  vColor = aColor;
  vGloss = aGloss;
  gl_Position = project(vWorld);
}`;

const BODY_FRAGMENT = `
precision highp float;
uniform float uAlpha;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vWorld;
varying float vGloss;
void main() {
  vec3 n = normalize(vNormal);
  vec3 view = normalize(vec3(0.0, 0.0, ${CAMERA.toFixed(1)}) - vWorld);
  vec3 key = normalize(vec3(-0.35, 0.85, 0.55));
  float lit = max(0.0, dot(n, key));
  float under = max(0.0, -n.y * 0.6 + 0.1); // Soft bounce light from below.
  float rim = pow(1.0 - max(0.0, dot(n, view)), 3.0);
  float shine = pow(max(0.0, dot(n, normalize(key + view))), 48.0);

  vec3 color = vColor * (vec3(0.17, 0.22, 0.22) + vec3(0.84, 0.92, 0.89) * lit);
  color += vColor * vec3(0.30, 0.34, 0.34) * under;
  color += vec3(0.7, 0.78, 0.78) * rim * 0.3;
  color += vec3(0.9, 1.0, 0.96) * shine * vGloss;
  gl_FragColor = vec4(min(color, 1.0), 1.0) * uAlpha;
}`;

// Soft shapes: trails, ropes, the halo and the propeller disc.
const GLOW_VERTEX = `
attribute vec3 aPosition;
attribute vec2 aEdge;
attribute vec4 aColor;
varying vec2 vEdge;
varying vec4 vColor;
${PROJECT}
void main() {
  vEdge = aEdge;
  vColor = aColor;
  gl_Position = project(aPosition);
}`;

const GLOW_FRAGMENT = `
precision mediump float;
varying vec2 vEdge;
varying vec4 vColor;
void main() {
  float fade = max(0.0, 1.0 - length(vEdge));
  gl_FragColor = vColor * fade * fade;
}`;

const BANNER_VERTEX = `
attribute vec2 aUv;
uniform vec3 uOrigin;
uniform vec2 uSize;
uniform float uTime;
uniform float uDir;
varying vec2 vUv;
varying vec3 vNormal;
${PROJECT}
// Waves start small at the tow bar and grow towards the loose end.
float wave(float x, float v) {
  float grow = smoothstep(0.0, 1.4, x);
  return grow * (sin(x * 5.2 - uTime * 9.0 + v * 0.7) * 0.6 + sin(x * 9.1 - uTime * 13.0) * 0.22);
}
void main() {
  float x = (uDir > 0.0 ? 1.0 - aUv.x : aUv.x) * uSize.x; // Distance back from the tow bar.
  float z = wave(x, aUv.y) * 0.17;
  float slope = (wave(x + 0.02, aUv.y) - wave(x - 0.02, aUv.y)) / 0.04 * 0.17;
  float lift = sin(x * 2.3 - uTime * 4.5) * 0.028 * smoothstep(0.0, 1.5, x);
  vNormal = normalize(vec3(uDir * slope, 0.12, 1.0));
  vUv = aUv;
  gl_Position = project(uOrigin + vec3(-uDir * x, (0.5 - aUv.y) * uSize.y + lift, z));
}`;

const BANNER_FRAGMENT = `
precision highp float;
uniform sampler2D uTexture;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vec4 cloth = texture2D(uTexture, vUv);
  vec3 n = normalize(vNormal);
  float light = 0.5 + 0.62 * max(0.0, dot(n, normalize(vec3(-0.45, 0.5, 0.75))));
  float sheen = pow(max(0.0, dot(n, normalize(vec3(-0.5, 0.2, 0.85)))), 22.0) * 0.16;
  gl_FragColor = vec4(min(cloth.rgb * light + sheen * cloth.a, cloth.a), cloth.a);
}`;

const BANNER_COLUMNS = 110;

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Turns a model-space point into a world-space point. */
export function toWorld(pose: Pose, p: Vec3): Vec3 {
  let out = add(pose.position, pose.forward, p[0] * pose.scale);
  out = add(out, pose.up, p[1] * pose.scale);
  return add(out, pose.side, p[2] * pose.scale);
}

/** Draws the event name on green cloth. The tow bar is on the side facing the plane. */
function paintBanner(text: string, fontFamily: string, dir: number) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const height = 256;
  const font = `600 158px ${fontFamily}`;
  ctx.font = font;
  ctx.letterSpacing = "-5px";
  const width = Math.min(4096, Math.ceil(ctx.measureText(text).width + 300));
  canvas.width = width;
  canvas.height = height;

  const barRight = dir > 0; // Flying right, the plane is at the banner's right end.
  const [near, far] = barRight ? [width, 0] : [0, width];
  const notch = far + (barRight ? 105 : -105);
  const edge = far + (barRight ? 3 : -3);
  ctx.beginPath();
  ctx.moveTo(edge, 3);
  ctx.lineTo(notch, height / 2);
  ctx.lineTo(edge, height - 3);
  ctx.lineTo(near, height - 3);
  ctx.lineTo(near, 3);
  ctx.closePath();
  ctx.fillStyle = "#00e676";
  ctx.fill();
  ctx.fillStyle = "#f4f7f5"; // Tow bar.
  ctx.fillRect(barRight ? width - 12 : 0, 0, 12, height);
  ctx.fillStyle = "#07070d";
  ctx.font = font; // Resizing the canvas reset these.
  ctx.letterSpacing = "-5px";
  ctx.textBaseline = "middle";
  ctx.fillText(text, barRight ? 172 : 88, height / 2 + 8);
  return { canvas, ratio: width / height };
}

export function createPlaneRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;

  const link = (vertex: string, fragment: string) => {
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
    console.error("Plane shader failed:", gl.getProgramInfoLog(program));
    return null;
  };
  const body = link(BODY_VERTEX, BODY_FRAGMENT);
  const glow = link(GLOW_VERTEX, GLOW_FRAGMENT);
  const cloth = link(BANNER_VERTEX, BANNER_FRAGMENT);
  if (!body || !glow || !cloth) return null;

  const mesh = buildPlane();
  const meshBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);

  const strip: number[] = [];
  for (let i = 0; i <= BANNER_COLUMNS; i++) {
    strip.push(i / BANNER_COLUMNS, 0, i / BANNER_COLUMNS, 1);
  }
  const bannerBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bannerBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);

  const glowBuffer = gl.createBuffer();
  let glowData: number[] = [];
  let aspect = 1;

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // Premultiplied: alpha 0 adds pure light.

  /** Switches program and binds its attributes, listed as [name, size] in buffer order. */
  const bind = (
    program: WebGLProgram,
    buffer: WebGLBuffer | null,
    layout: [name: string, size: number][],
  ) => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    const stride = layout.reduce((sum, [, size]) => sum + size, 0) * 4;
    let offset = 0;
    for (const [name, size] of layout) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
      offset += size * 4;
    }
    gl.uniform1f(gl.getUniformLocation(program, "uAspect"), aspect);
    return (name: string) => gl.getUniformLocation(program, name);
  };

  type Corner = [point: Vec3, u: number, v: number, color: number[]];
  const quad = (a: Corner, b: Corner, c: Corner, d: Corner) => {
    for (const [point, u, v, color] of [a, b, c, c, b, d]) glowData.push(...point, u, v, ...color);
  };

  return {
    resize(width: number, height: number) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      aspect = width / height;
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    clear() {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },

    /** Uploads the banner artwork and returns its width / height. */
    setBanner(text: string, fontFamily: string, dir: number) {
      const art = paintBanner(text, fontFamily, dir);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return art.ratio;
    },

    /** Queues a soft line. `color` gives premultiplied rgba along it, from 0 to 1. */
    line(points: Vec3[], width: number, color: (t: number) => number[]) {
      for (let i = 0; i < points.length - 1; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const across: Vec3 = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length, 0];
        const ca = color(i / (points.length - 1));
        const cb = color((i + 1) / (points.length - 1));
        quad(
          [add(a, across, width), 1, 0, ca],
          [add(a, across, -width), -1, 0, ca],
          [add(b, across, width), 1, 0, cb],
          [add(b, across, -width), -1, 0, cb],
        );
      }
    },

    halo(centre: Vec3, radius: number, color: number[]) {
      const corner = (u: number, v: number): Corner => [
        add(centre, [u * radius, v * radius, 0]),
        u,
        v,
        color,
      ];
      quad(corner(-1, 1), corner(-1, -1), corner(1, 1), corner(1, -1));
    },

    propeller(pose: Pose) {
      const centre = toWorld(pose, PROPELLER);
      const radius = pose.scale * 0.2;
      const color = [0.5, 0.62, 0.58, 0.35].map((c) => c * pose.alpha);
      const corner = (u: number, v: number): Corner => [
        add(add(centre, pose.up, v * radius), pose.side, u * radius),
        u,
        v,
        color,
      ];
      quad(corner(-1, 1), corner(-1, -1), corner(1, 1), corner(1, -1));
    },

    /** Draws everything queued by line, halo and propeller. */
    flush() {
      if (!glowData.length) return;
      gl.disable(gl.DEPTH_TEST);
      bind(glow, glowBuffer, [
        ["aPosition", 3],
        ["aEdge", 2],
        ["aColor", 4],
      ]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(glowData), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, glowData.length / 9);
      glowData = [];
    },

    plane(pose: Pose) {
      gl.enable(gl.DEPTH_TEST);
      const uniform = bind(body, meshBuffer, [
        ["aPosition", 3],
        ["aNormal", 3],
        ["aColor", 3],
        ["aGloss", 1],
      ]);
      gl.uniformMatrix3fv(uniform("uAxes"), false, [...pose.forward, ...pose.up, ...pose.side]);
      gl.uniform3fv(uniform("uOffset"), pose.position);
      gl.uniform1f(uniform("uScale"), pose.scale);
      gl.uniform1f(uniform("uAlpha"), pose.alpha);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / STRIDE);
    },

    banner(origin: Vec3, length: number, height: number, time: number, dir: number) {
      gl.disable(gl.DEPTH_TEST);
      const uniform = bind(cloth, bannerBuffer, [["aUv", 2]]);
      gl.uniform3fv(uniform("uOrigin"), origin);
      gl.uniform2f(uniform("uSize"), length, height);
      gl.uniform1f(uniform("uTime"), time);
      gl.uniform1f(uniform("uDir"), dir);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (BANNER_COLUMNS + 1) * 2);
    },
  };
}
