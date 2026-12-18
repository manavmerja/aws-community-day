"use client";

import { useEffect, useRef } from "react";
import { FRAGMENT, VERTEX } from "./cloud-shader";
import { planeLight } from "./plane-light";

// Clouds are soft, so a small canvas scaled up looks the same and runs on phones.
const MAX_PIXELS = 420_000;
const MIN_PIXELS = 60_000;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** Noise texture whose red channel is the green channel shifted by one z slice. */
function noiseTexture() {
  const size = 256;
  const base = new Uint8Array(size * size);
  let seed = 1337;
  for (let i = 0; i < base.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    base[i] = seed >>> 24;
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = base[((y + 239) % size) * size + ((x + 37) % size)];
      data[i + 1] = base[y * size + x];
      data[i + 3] = 255;
    }
  }
  return { size, data };
}

export function StormCloud() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const gl = canvas?.getContext("webgl", { alpha: false, antialias: false });
    if (!canvas || !host) return;
    if (!gl) {
      canvas.classList.add("hero-fallback");
      return;
    }

    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Cloud shader failed:", gl.getProgramInfoLog(program));
      canvas.classList.add("hero-fallback");
      return;
    }
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const { size, data } = noiseTexture();
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const u = {
      resolution: uniform("uResolution"),
      time: uniform("uTime"),
      light: uniform("uLight"),
      power: uniform("uPower"),
      level: uniform("uLevel"),
      frame: uniform("uFrame"),
    };

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let budget = MAX_PIXELS;
    let aspect = 1;
    let raf = 0;
    let last = 0;
    let time = 12;
    let frame = 0;
    let visible = true;
    let slow = 0;
    const light = { x: 0.5, y: -0.9 };
    let pointer: { x: number; y: number } | null = null;

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      aspect = width / height;
      const scale = Math.min(1, Math.sqrt(budget / (width * height)));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (power: number) => {
      const box = host.getBoundingClientRect();
      const scrolled = Math.min(1, Math.max(0, -box.top / box.height));
      gl.uniform2f(u.resolution, canvas.width, canvas.height);
      gl.uniform1f(u.time, time);
      gl.uniform2f(u.light, light.x, light.y);
      gl.uniform1f(u.power, power);
      gl.uniform1f(u.level, -1.15 + scrolled * 1.5);
      gl.uniform1f(u.frame, frame % 64);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const elapsed = now - last;
      last = now;
      const dt = Math.min(elapsed / 1000, 0.05);
      time += dt;
      frame++;

      // Lower the resolution if this device can't keep up.
      slow = elapsed > 24 && elapsed < 400 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 20 && budget > MIN_PIXELS) {
        slow = 0;
        budget = Math.max(MIN_PIXELS, budget * 0.6);
        resize();
      }

      // View space at the light's depth. The light stays inside the cloud.
      const reach = 4.1 / 1.9;
      const wide = aspect > 1.2;
      const follow = planeLight.strength > 0.05 ? planeLight : pointer;
      const target = follow
        ? { x: follow.x * aspect * reach, y: Math.min(-0.55, follow.y * reach) }
        : {
            x: (wide ? aspect * 0.95 : 0) + Math.sin(time * 0.22) * Math.min(1, aspect),
            y: wide ? -0.75 : -0.95,
          };
      const ease = 1 - Math.exp(-(follow === planeLight ? 7 : 3.2) * dt);
      light.x += (target.x - light.x) * ease;
      light.y += (target.y - light.y) * ease;

      const on = Math.min(1, (time - 12) / 1.8);
      draw(on * on * (3 - 2 * on) * (0.94 + Math.sin(time * 1.1) * 0.06));
    };

    const sync = () => {
      cancelAnimationFrame(raf);
      if (motion.matches) draw(1);
      else if (visible) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const onMove = (e: PointerEvent) => {
      const box = host.getBoundingClientRect();
      pointer = {
        x: ((e.clientX - box.left) / box.width) * 2 - 1,
        y: 1 - ((e.clientY - box.top) / box.height) * 2,
      };
    };
    const onLeave = () => {
      pointer = null;
    };

    const sizeObserver = new ResizeObserver(() => {
      resize();
      sync();
    });
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    sizeObserver.observe(host);
    viewObserver.observe(host);
    motion.addEventListener("change", sync);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerdown", onMove);
    host.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      sizeObserver.disconnect();
      viewObserver.disconnect();
      motion.removeEventListener("change", sync);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerdown", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
  );
}
