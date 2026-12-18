"use client";

import { useRef } from "react";
import { event } from "@/data/event";
import { Flight } from "./flight";
import { HeroAction, HeroDetails } from "./hero-status";
import { StormCloud } from "./storm-cloud";

export function Hero() {
  const titleRef = useRef<HTMLHeadingElement>(null);

  return (
    <section id="top" className="relative isolate overflow-hidden">
      <StormCloud />

      <div className="after-intro relative mx-auto flex min-h-svh max-w-7xl flex-col px-5 pt-28 pb-8 sm:px-8 sm:pb-12">
        <div className="my-auto">
          <h1
            ref={titleRef}
            className="plane-lit w-fit pb-[0.14em] text-[clamp(2.9rem,min(9.2vw,16svh),8.25rem)] leading-[0.94] font-semibold tracking-[-0.055em]"
          >
            AWS Student <br />
            Community Day
          </h1>
          <p className="mt-5 max-w-[36ch] text-lg leading-relaxed text-balance text-foreground/80 sm:text-xl">
            {event.tagline}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <HeroAction />
            <a
              href="#about"
              className="flex h-13 items-center rounded-full px-6 font-medium text-foreground/85 transition-colors hover:text-primary max-sm:w-full max-sm:justify-center"
            >
              About the event
            </a>
          </div>
        </div>

        <div className="mt-10 w-full sm:w-fit">
          <HeroDetails />
        </div>
      </div>

      <Flight titleRef={titleRef} />
    </section>
  );
}
