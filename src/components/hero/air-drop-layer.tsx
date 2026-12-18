"use client";

import { useEffect, useRef, useState } from "react";
import { Archive, Database, Globe, ShieldCheck, Server, Sparkles, Zap } from "lucide-react";
import { dropper, type Drop, type Service } from "./air-drop";

const ICONS: Record<Service, typeof Zap> = {
  S3: Archive,
  EC2: Server,
  Lambda: Zap,
  Bedrock: Sparkles,
  DynamoDB: Database,
  IAM: ShieldCheck,
  CloudFront: Globe,
};

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function Crate({ drop, onDone }: { drop: Drop; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const canopyRef = useRef<SVGSVGElement>(null);
  const Icon = ICONS[drop.service];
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
    const fallSpeed = size * 0.85;
    // Long enough to float down to the floor, never longer than a few seconds.
    const life = Math.min(7.5, Math.max(2.8, (drop.floor - drop.y) / (fallSpeed * 0.9)));

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      // Falls freely for a moment, then the parachute opens and slows it down.
      const open = smooth(0.3, 0.95, t);
      vy += (size * 16 * (1 - open) + (fallSpeed - vy) * 3.4 * open) * dt;
      vx *= Math.exp(-(0.25 + 2.6 * open) * dt);
      x += (vx + Math.sin(t * 1.5 + sway) * size * 0.2 * open) * dt;
      y += vy * dt;

      const inflate = 1 - (1 - open) ** 3;
      canopy.style.transform = `scale(${0.3 + 0.7 * inflate}, ${0.1 + 0.9 * inflate})`;
      el.style.transform = `translate3d(${x - size / 2}px, ${y}px, 0) rotate(${Math.sin(t * 1.5 + sway) * 6 * open}deg)`;
      el.style.opacity = String(Math.min(1, t / 0.15) * (1 - smooth(life * 0.62, life, t)));

      if (t > life) done.current();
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
      <div
        className="glass flex flex-col items-center justify-center gap-0.5 rounded-xl"
        style={{ width: size, height: size }}
      >
        <Icon style={{ width: size * 0.38, height: size * 0.38 }} strokeWidth={1.75} />
        <span className="font-medium" style={{ fontSize: Math.max(9, size * 0.17) }}>
          {drop.service}
        </span>
      </div>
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
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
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
