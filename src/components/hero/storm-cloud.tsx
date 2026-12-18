"use client";

import { useEffect, useRef, type RefObject } from "react";
import { cloudSurface } from "./cloud-level";
import { FRAGMENT, VERTEX } from "./cloud-shader";

// Clouds are soft, so a small canvas scaled up looks the same and runs on phones.
const MAX_PIXELS = 760_000;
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

/** A green cloud bank along the bottom of the hero. The plane's crates sink into it. */
export function StormCloud({ titleRef }: { titleRef: RefObject<HTMLElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const title = titleRef.current;
    const gl = canvas?.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!canvas || !host || !title) return;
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
    gl.clearColor(0, 0, 0, 0);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const u = {
      resolution: uniform("uResolution"),
      time: uniform("uTime"),
      surface: uniform("uSurface"),
      fade: uniform("uFade"),
    };

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let budget = MAX_PIXELS;
    let surface = 0;
    let raf = 0;
    let last = 0;
    let time = 12;
    let age = 0;
    let visible = true;
    let slow = 0;

    const resize = () => {
      const box = host.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const scale = Math.min(1, Math.sqrt(budget / (box.width * box.height)));
      canvas.width = Math.round(box.width * scale);
      canvas.height = Math.round(box.height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      surface = cloudSurface(box.width, box.height, title.getBoundingClientRect().top - box.top);
    };

    const draw = (fade: number) => {
      const box = host.getBoundingClientRect();
      const scrolled = Math.min(1, Math.max(0, -box.top / box.height));
      // The cloud climbs a little as the page scrolls away from the hero.
      const level = 1 - (2 * surface) / box.height + scrolled * 0.6;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.resolution, canvas.width, canvas.height);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.surface, level);
      gl.uniform1f(u.fade, fade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const elapsed = now - last;
      last = now;
      const dt = Math.min(elapsed / 1000, 0.05);
      time += dt;
      age += dt;

      // Lower the resolution if this device can't keep up.
      slow = elapsed > 24 && elapsed < 400 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 20 && budget > MIN_PIXELS) {
        slow = 0;
        budget = Math.max(MIN_PIXELS, budget * 0.6);
        resize();
      }

      const on = Math.min(1, age / 1.6);
      draw(on * on * (3 - 2 * on));
    };

    const sync = () => {
      cancelAnimationFrame(raf);
      if (motion.matches) draw(1);
      else if (visible) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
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

    return () => {
      cancelAnimationFrame(raf);
      sizeObserver.disconnect();
      viewObserver.disconnect();
      motion.removeEventListener("change", sync);
    };
  }, [titleRef]);

  return (
    <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full" />
  );
}
