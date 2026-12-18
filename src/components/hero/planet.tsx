"use client";

import { useEffect, useRef, type RefObject } from "react";
import { flashes, getHorizon, MAX_FLASHES } from "./horizon";
import { FRAGMENT, VERTEX } from "./planet-shader";

/** Room above the edge for the glow, in CSS pixels. */
const GLOW = 340;
const REVEAL_SECONDS = 2.6;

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

/** The Earth at night along the bottom of the hero. The plane's crates set behind its edge. */
export function Planet({ titleRef }: { titleRef: RefObject<HTMLElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const title = titleRef.current;
    if (!canvas || !host || !title) return;

    const gl = canvas.getContext("webgl", { alpha: true, antialias: false });
    const program = gl?.createProgram();
    if (!gl || !program) {
      canvas.classList.add("hero-fallback");
      return;
    }
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Planet shader failed:", gl.getProgramInfoLog(program));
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
      centre: uniform("uCentre"),
      radius: uniform("uRadius"),
      scale: uniform("uScale"),
      top: uniform("uTop"),
      light: uniform("uLight"),
      spread: uniform("uSpread"),
      size: uniform("uSize"),
      time: uniform("uTime"),
      reveal: uniform("uReveal"),
      flash: uniform("uFlash"),
    };

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const flashData = new Float32Array(MAX_FLASHES * 2);
    let quality = 1;
    let centre = 0;
    let raf = 0;
    let last = 0;
    let time = 0;
    let visible = true;
    let slow = 0;

    const resize = () => {
      const box = host.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const edge = getHorizon(box.width, box.height, title.getBoundingClientRect().top - box.top);
      // Only the strip with the planet and its glow is drawn.
      const top = Math.max(0, edge.top - GLOW);
      const height = box.height - top;
      const scale = Math.min(window.devicePixelRatio || 1, 2) * quality;
      canvas.style.top = `${top}px`;
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(box.width * scale);
      canvas.height = Math.round(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);

      centre = edge.centre;
      gl.uniform2f(u.centre, edge.centre, box.height - edge.top - edge.radius);
      gl.uniform1f(u.radius, edge.radius);
      gl.uniform1f(u.scale, scale);
      gl.uniform1f(u.top, height);
      gl.uniform1f(u.light, edge.light - edge.centre);
      gl.uniform1f(u.spread, box.width * (box.width < 768 ? 0.5 : 0.36));
      gl.uniform1f(u.size, Math.min(1, 0.55 + box.width / 2600));
    };

    const draw = (reveal: number) => {
      const now = performance.now();
      for (let i = 0; i < MAX_FLASHES; i++) {
        const spark = flashes[i];
        flashData[i * 2] = spark ? spark.x - centre : 0;
        flashData[i * 2 + 1] = spark && now - spark.at < 4000 ? (now - spark.at) / 1000 : -1;
      }
      gl.uniform2fv(u.flash, flashData);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.reveal, reveal);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const elapsed = now - last;
      last = now;
      time += Math.min(elapsed / 1000, 0.05);

      // Lower the resolution if this device can't keep up.
      slow = elapsed > 24 && elapsed < 400 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 20 && quality > 0.4) {
        slow = 0;
        quality *= 0.75;
        resize();
      }

      const t = Math.min(1, time / REVEAL_SECONDS);
      draw(1 - (1 - t) ** 3);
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
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-full w-full"
    />
  );
}
