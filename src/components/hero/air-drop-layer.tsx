"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { dropper, type Drop } from "./air-drop";
import { flash, horizonAt } from "./horizon";

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};


function Crate({ drop, onDone }: { drop: Drop; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const canopyRef = useRef<SVGSVGElement>(null);
  const { size } = drop;
  // Kept in a ref so a new crate appearing does not restart this one.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const el = ref.current;
    const canopy = canopyRef.current;
    if (!el || !canopy) return;

    let { x, y, vx, vy } = drop;
    let t = 0;
    let last = performance.now();
    let raf = 0;
    const sway = Math.random() * Math.PI * 2;
    const fallSpeed = size * 1.15;
    // Everything swings and shrinks around a point inside the canopy, this far above the icon.
    const pivot = size * 1.5;
    const start = y;
    let landed = false;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      // Falls freely for a moment, then the parachute opens and slows it down.
      const open = smooth(0.18, 0.6, t);
      vy += (size * 7 * (1 - open) + (fallSpeed - vy) * 5 * open) * dt;
      vx *= Math.exp(-(0.25 + 2.6 * open) * dt);
      x += (vx + Math.sin(t * 1.5 + sway) * size * 0.2 * open) * dt;
      y += vy * dt;

      const inflate = 1 - (1 - open) ** 3;
      canopy.style.transform = `scale(${0.3 + 0.7 * inflate}, ${0.1 + 0.9 * inflate})`;
      // It gets smaller on the way down, because the Earth is far away.
      const floor = horizonAt(drop.horizon, x);
      const scale = 1 - 0.5 * smooth(0, 1, (y - start) / Math.max(1, floor - start));
      el.style.transform = `translate3d(${x - size / 2}px, ${y}px, 0) rotate(${Math.sin(t * 1.5 + sway) * 6 * open}deg) scale(${scale})`;
      el.style.opacity = String(Math.min(1, t / 0.15));

      // The planet is drawn in front, so the crate sets behind its edge.
      if (!landed && y - pivot + size * 2.1 * scale > floor) {
        landed = true;
        flash(x);
      }
      if (y - pivot - size * 0.4 * scale > floor || t > 14) done.current();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [drop, size]);

  return (
    <div
      ref={ref}
      className="absolute top-0 left-0 will-change-transform"
      style={{ width: size, opacity: 0, transformOrigin: `50% -${size * 1.5}px` }}
    >
      <svg
        ref={canopyRef}
        viewBox="0 0 100 100"
        className="absolute left-1/2 overflow-visible"
        style={{
          width: size * 1.9,
          height: size * 1.9,
          bottom: "100%",
          marginBottom: -size * 0.1,
          marginLeft: -size * 0.95,
          transformOrigin: "50% 100%",
        }}
      >
        <g stroke="rgb(255 255 255 / 0.55)" strokeWidth="0.7">
          {[4, 27, 50, 73, 96].map((px) => (
            <line key={px} x1={px} y1="52" x2="50" y2="100" />
          ))}
        </g>
        <path
          d="M4 52C4 20 28 4 50 4C72 4 96 20 96 52Q84 44 73 52Q61 44 50 52Q39 44 27 52Q16 44 4 52Z"
          fill="#f4f7f5"
        />
        <path
          d="M50 4C40 8 33 26 27 52Q39 44 50 52Q61 44 73 52C67 26 60 8 50 4Z"
          fill="#ff9900"
        />
        <path
          d="M50 4C40 8 33 26 27 52M50 4C60 8 67 26 73 52M50 4C30 6 14 24 4 52M50 4C70 6 86 24 96 52"
          fill="none"
          stroke="#07070d"
          strokeOpacity="0.22"
          strokeWidth="0.8"
        />
      </svg>
      {/* The official icon, unaltered, as the crate. */}
      <Image
        src={`/aws-icons/${drop.service.icon}.svg`}
        alt=""
        width={size}
        height={size}
        unoptimized
        className="block shadow-[0_10px_24px_-6px_rgb(0_0_0/0.7)]"
      />
      <span
        className="glass mx-auto mt-1.5 block w-fit rounded-full px-2 py-0.5 font-medium"
        style={{ fontSize: Math.max(10, size * 0.19) }}
      >
        {drop.service.name}
      </span>
    </div>
  );
}

/** AWS service crates that the plane drops on parachutes. Purely decorative. */
export function AirDrop() {
  const [crates, setCrates] = useState<(Drop & { id: number })[]>([]);
  const next = useRef(0);

  useEffect(() => {
    dropper.listener = (drop) => setCrates((all) => [...all, { ...drop, id: next.current++ }]);
    return () => {
      dropper.listener = null;
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-20 overflow-hidden">
      {crates.map((crate) => (
        <Crate
          key={crate.id}
          drop={crate}
          onDone={() => setCrates((all) => all.filter((c) => c.id !== crate.id))}
        />
      ))}
    </div>
  );
}
