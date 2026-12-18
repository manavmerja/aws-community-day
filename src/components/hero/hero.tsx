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
        className="pointer-events-none absolute inset-0 -z-10 bg-none"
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
