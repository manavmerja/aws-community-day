"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { event } from "@/data/event";
import { dropper, SERVICES } from "./air-drop";
import { FLIGHT_DIR, heroPose, planeScale, towPose } from "./flight-path";
import { planeLight } from "./plane-light";
import { TAIL, WING_TIPS } from "./plane-mesh";
import { createPlaneRenderer, depthScale, toWorld, type Pose, type Vec3 } from "./plane-renderer";

const TOW_SECONDS = 3.6;
const HERO_SECONDS = 5.4;
const REST_SECONDS = 14;
const TRAIL_POINTS = 46;
/** How far across the screen the plane is, measured from where it enters, when it releases each crate. */
const DROP_AT = { phone: [0.05, 0.17, 0.29], desktop: [0.05, 0.14, 0.23] };

const introPending = () => document.documentElement.dataset.intro === "play";

function endIntro() {
  document.documentElement.dataset.intro = "done";
  try {
    sessionStorage.setItem("intro-seen", "1");
  } catch {
    // Storage can be blocked. The intro then simply plays again next time.
  }
}

/** The plane: tows the banner in the intro, then crosses the hero dropping AWS crates. Which way it flies is set in flight-path.ts. */
export function Flight({ titleRef }: { titleRef: RefObject<HTMLHeadingElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<() => void>(() => {});
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const title = titleRef.current;
    if (!canvas || !host || !title) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const plane = motion.matches ? null : createPlaneRenderer(canvas);
    if (!plane) {
      endIntro();
      return;
    }

    let phase: "wait" | "tow" | "hero" | "rest" = "wait";
    let clock = 0;
    let aspect = 1;
    let width = 1;
    let height = 1;
    let dropped = 0;
    let firstService = 0;
    let bannerRatio = 8;
    let raf = 0;
    let last = 0;
    let visible = true;
    let stopped = false;
    let trails: Vec3[][] = [[], []];

    const enter = (next: typeof phase) => {
      phase = next;
      clock = 0;
      trails = [[], []];
      dropped = 0;
      firstService = Math.floor(Math.random() * SERVICES.length);
      if (next === "hero" && introPending()) endIntro();
      setPlaying(next === "tow");
    };

    const clearLight = () => {
      planeLight.strength = 0;
      title.style.removeProperty("--light-size");
    };

    const shine = (pose: Pose, strength: number) => {
      const w = depthScale(pose.position[2]);
      planeLight.x = pose.position[0] / w / aspect;
      planeLight.y = pose.position[1] / w;
      planeLight.strength = strength;
    };

    /** Where a point in the plane's world sits on screen, in pixels. */
    const toPixels = (pose: Pose): [number, number] => {
      const w = depthScale(pose.position[2]);
      return [
        ((pose.position[0] / w / aspect + 1) / 2) * width,
        ((1 - pose.position[1] / w) / 2) * height,
      ];
    };

    const drawTow = () => {
      const scale = planeScale(aspect);
      const bannerHeight = Math.min(0.36, 0.17 + aspect * 0.13);
      const bannerLength = bannerHeight * bannerRatio;
      const rope = scale * 0.85;
      const pose = towPose(clock / TOW_SECONDS, aspect, rope + bannerLength);
      const tail = toWorld(pose, TAIL);
      const origin: Vec3 = [tail[0] - FLIGHT_DIR * rope, pose.position[1] - 0.02, 0]; // The tow bar.

      plane.plane(pose);
      plane.propeller(pose);
      for (const side of [0.5, -0.5]) {
        const end: Vec3 = [origin[0], origin[1] + side * bannerHeight, 0];
        const points = Array.from({ length: 9 }, (_, i): Vec3 => {
          const k = i / 8;
          const sag = Math.sin(k * Math.PI) * -0.012;
          return [tail[0] + (end[0] - tail[0]) * k, tail[1] + (end[1] - tail[1]) * k + sag, 0];
        });
        plane.line(points, 0.0075, () => [0.6, 0.78, 0.7, 0.85]);
      }
      plane.flush();
      plane.banner(origin, bannerLength, bannerHeight, clock, FLIGHT_DIR);
      shine(pose, 1);
    };

    const drawHero = () => {
      const t = clock / HERO_SECONDS;
      const pose = heroPose(t, aspect);
      const a = pose.alpha;
      trails.forEach((trail, i) => {
        trail.push(toWorld(pose, WING_TIPS[i]));
        if (trail.length > TRAIL_POINTS) trail.shift();
        plane.line(trail, 0.0085, (k) => [0.9, 0.95, 0.95, 0.3].map((c) => c * k * k * a));
      });
      // A soft shadow lifts the plane off the white letters.
      const [px, py, pz] = pose.position;
      plane.halo([px, py - pose.scale * 0.06, pz], pose.scale * 0.95, [0, 0, 0, 0.85 * a]);
      plane.flush();
      plane.plane(pose);
      plane.propeller(pose);
      plane.flush();
      shine(pose, Math.min(1, t * 8, (1 - t) * 8));

      const [x, y] = toPixels(pose);
      const travelled = FLIGHT_DIR < 0 ? 1 - x / width : x / width;
      const phone = width < 768;
      const dropAt = phone ? DROP_AT.phone : DROP_AT.desktop;
      while (dropped < dropAt.length && travelled >= dropAt[dropped]) {
        // On phones the text sits low, so crates fade out in the sky above it.
        const planePx = (pose.scale * height) / 2;
        const size = Math.min(76, Math.max(44, planePx * (phone ? 0.3 : 0.36)));
        // The floor is where the crate's bottom edge stops: its label hangs about 1.5 icons below.
        const floor = phone
          ? Math.max(
              height * 0.2,
              title.getBoundingClientRect().top - host.getBoundingClientRect().top - 16,
            ) -
            size * 2
          : height * 0.8;
        const [nextX] = toPixels(heroPose(t + 0.01, aspect));
        dropper.listener?.({
          service: SERVICES[(firstService + dropped) % SERVICES.length],
          x,
          y: y + planePx * 0.05,
          vx: ((nextX - x) / (0.01 * HERO_SECONDS)) * 0.3,
          vy: 0,
          size,
          floor,
        });
        dropped++;
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      clock += Math.min((now - last) / 1000, 0.05);
      last = now;

      if (phase === "wait") return;
      if (phase === "rest") {
        if (clock > REST_SECONDS) enter("hero");
        return;
      }
      plane.clear();
      if (phase === "tow") {
        if (clock < TOW_SECONDS) drawTow();
        else enter("hero");
        // Let the page rise in behind the last of the banner.
        if (clock > TOW_SECONDS * 0.84 && introPending()) {
          endIntro();
          setPlaying(false);
        }
      } else if (clock < HERO_SECONDS) {
        drawHero();
      } else {
        clearLight();
        enter("rest");
      }
    };

    const run = () => {
      cancelAnimationFrame(raf);
      if (!visible || stopped) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const skip = () => {
      if (phase === "tow" || phase === "wait") enter("hero");
    };
    skipRef.current = skip;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && skip();

    const onMotion = () => {
      if (!motion.matches) return;
      stopped = true;
      cancelAnimationFrame(raf);
      plane.clear();
      clearLight();
      setPlaying(false);
      endIntro();
    };

    const sizeObserver = new ResizeObserver(() => {
      const box = host.getBoundingClientRect();
      if (!box.width || !box.height) return;
      width = box.width;
      height = box.height;
      aspect = width / height;
      plane.resize(box.width, box.height);
    });
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });

    sizeObserver.observe(host);
    viewObserver.observe(host);
    motion.addEventListener("change", onMotion);
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchmove", skip, { passive: true });

    // The banner needs the real font, but never wait long for it.
    const family = getComputedStyle(title).fontFamily;
    const font = introPending()
      ? document.fonts.load(`600 100px ${family}`, event.name).catch(() => {})
      : null;
    Promise.race([font, new Promise((done) => setTimeout(done, 800))]).then(() => {
      if (stopped || phase !== "wait") return;
      if (font) bannerRatio = plane.setBanner(event.name, family, FLIGHT_DIR);
      enter(font ? "tow" : "hero");
    });

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      clearLight();
      sizeObserver.disconnect();
      viewObserver.disconnect();
      motion.removeEventListener("change", onMotion);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
    };
  }, [titleRef]);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      {playing && (
        <button
          type="button"
          onClick={() => skipRef.current()}
          className="glass absolute right-5 bottom-8 h-11 rounded-full px-5 text-sm font-medium transition-colors hover:text-primary sm:right-8 sm:bottom-12"
        >
          Skip intro
        </button>
      )}
    </>
  );
}
