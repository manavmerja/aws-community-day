"use client";

import { event } from "@/data/event";
import { useEventStage, type Stage } from "@/lib/use-event-stage";
import { cn } from "@/lib/utils";

const ACTIONS: Record<Stage, { label: string; href: string | null }> = {
  soon: { label: "Registration opens soon", href: null },
  open: { label: "Register Now", href: event.registerUrl },
  "sold-out": { label: "Sold Out", href: null },
  live: { label: "View today's agenda", href: "#agenda" },
  ended: { label: "See the highlights", href: "#about" },
};

export function HeroAction() {
  const { stage } = useEventStage();
  const { label, href } = ACTIONS[stage];
  const base =
    "flex h-13 items-center justify-center rounded-full px-8 text-base font-medium max-sm:w-full";

  return href ? (
    <a
      href={href}
      className={cn(
        base,
        "bg-primary text-background shadow-[0_0_48px_-8px] shadow-primary/60 transition-colors hover:bg-white",
      )}
    >
      {label}
    </a>
  ) : (
    <p className={cn(base, "glass text-foreground")}>{label}</p>
  );
}

const startLabel = event.start
  ? new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date(event.start))
  : event.monthLabel;

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    // Phones: date and venue side by side, a third item (the countdown) on its own row.
    <div className="border-white/10 px-4 py-3 max-sm:nth-3:col-span-2 max-sm:nth-3:border-t max-sm:nth-2:border-l sm:border-l sm:px-8 sm:py-5 sm:first:border-l-0">
      <dt className="text-sm text-foreground/65">{label}</dt>
      <dd className="mt-0.5 text-base font-medium tabular-nums sm:text-lg">{children}</dd>
    </div>
  );
}

export function HeroDetails() {
  const { stage, secondsLeft } = useEventStage();
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <dl className="glass grid w-full grid-cols-2 rounded-3xl sm:flex sm:w-auto">
      <Detail label="Date">{startLabel}</Detail>
      <Detail label="Venue">{event.venue}</Detail>
      {stage === "live" && <Detail label="Status">Happening now</Detail>}
      {secondsLeft !== null && (
        <Detail label="Starts in">
          {Math.floor(secondsLeft / 86400)}d {pad(Math.floor(secondsLeft / 3600) % 24)}h{" "}
          {pad(Math.floor(secondsLeft / 60) % 60)}m {pad(secondsLeft % 60)}s
        </Detail>
      )}
    </dl>
  );
}
