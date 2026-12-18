"use client";

import { useRef } from "react";
import { StarsBackground } from "@/components/animate-ui/components/backgrounds/stars";
import { AirDrop } from "./air-drop-layer";
import { Flight } from "./flight";
import { StormCloud } from "./storm-cloud";

export function Hero() {
  const titleRef = useRef<HTMLHeadingElement>(null);

  return (
    <section id="top" className="relative isolate overflow-hidden">
      <StarsBackground
        starColor="#FFF"
        factor={0.05}
        speed={50}
        pointerEvents={false}
        className="pointer-events-none absolute inset-0 -z-30 bg-[#0b0f19]"
      />

      <StormCloud titleRef={titleRef} />

      {/* Fade into the next section */}
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 bottom-0 left-0 -z-[5] h-40 bg-gradient-to-b from-transparent to-background"
      />

      <div className="after-intro relative mx-auto flex min-h-svh max-w-7xl flex-col px-5 pt-28 pb-16 sm:px-8 sm:pb-20">
        <div className="mt-auto md:my-auto">
          <h1
            ref={titleRef}
            className="w-fit text-[clamp(2.2rem,11.6vw,3rem)] leading-[1.05] font-semibold tracking-tight [text-shadow:0_2px_24px_rgb(0_0_0/0.6),0_0_3px_rgb(0_0_0/0.3)] md:text-7xl lg:text-8xl"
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
