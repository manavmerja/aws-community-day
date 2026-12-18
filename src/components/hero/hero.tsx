import { event } from "@/data/event";
import { HeroAction, HeroDetails } from "./hero-status";
import { StormCloud } from "./storm-cloud";

export function Hero() {
  return (
    <section id="top" className="hero-fallback relative isolate overflow-hidden">
      <StormCloud />

      <div className="relative mx-auto flex min-h-svh max-w-7xl flex-col items-center px-5 pt-28 pb-8 text-center sm:px-8 sm:pb-12">
        <div className="my-auto flex w-full flex-col items-center">
          <h1 className="text-[clamp(2.9rem,min(9.2vw,16svh),8.25rem)] leading-[0.94] font-semibold tracking-[-0.055em]">
            AWS Student <br />
            Community Day
          </h1>
          <p className="mt-7 max-w-[36ch] text-lg leading-relaxed text-balance text-foreground/80 sm:text-xl">
            {event.tagline}
          </p>
          <div className="mt-9 flex w-full flex-wrap items-center justify-center gap-3">
            <HeroAction />
            <a
              href="#about"
              className="flex h-13 items-center rounded-full px-6 font-medium text-foreground/85 transition-colors hover:text-primary"
            >
              About the event
            </a>
          </div>
        </div>

        <div className="mt-10 w-full sm:w-auto">
          <HeroDetails />
        </div>
      </div>
    </section>
  );
}
