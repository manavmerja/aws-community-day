"use client";

import { useRef } from "react";
import { StarsBackground } from "@/components/animate-ui/components/backgrounds/stars";
import { AirDrop } from "./air-drop-layer";
import { Flight } from "./flight";

export function Hero() {
  const titleRef = useRef<HTMLHeadingElement>(null);

  return (
    <section id="top" className="relative isolate overflow-hidden">
      <StarsBackground
        starColor="#FFF"
        factor={0.05}
        speed={50}
        pointerEvents={false}
        className="pointer-events-none absolute inset-0 -z-10 bg-[#0b0f19]"
      />

      {/* Soft green glow rising from the bottom of the hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-1/2 -z-10 h-[600px] w-full -translate-x-1/2 opacity-90"
        style={{
          background:
            "radial-gradient(ellipse 90% 70% at 50% 100%, rgba(0, 230, 118, 0.45) 0%, rgba(16, 185, 129, 0.24) 45%, rgba(6, 78, 59, 0.12) 70%, transparent 90%)",
        }}
      />
      {/* Fade into the next section */}
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 bottom-0 left-0 -z-10 h-48 bg-gradient-to-b from-transparent via-black/80 to-black"
      />

      <div className="after-intro relative mx-auto flex min-h-svh max-w-7xl flex-col px-5 pt-28 pb-16 sm:px-8 sm:pb-20">
        <div className="mt-auto md:my-auto">
          <h1
            ref={titleRef}
            className="w-fit text-[clamp(2.2rem,11.6vw,3rem)] leading-[1.05] font-semibold tracking-tight md:text-7xl lg:text-8xl"
          >
            AWS Student <br />
            Community Day
          </h1>
        </div>
      </div>

      <Flight titleRef={titleRef} />
      <AirDrop />
    </section>
  );
}
