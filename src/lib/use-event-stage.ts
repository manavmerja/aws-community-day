"use client";

import { useSyncExternalStore } from "react";
import { event, type Registration } from "@/data/event";

export type Stage = Registration | "live" | "ended";

function subscribe(onTick: () => void) {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}

/** Current time in whole seconds, or null while prerendering. */
function useNow() {
  return useSyncExternalStore<number | null>(
    subscribe,
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
}

const toSeconds = (iso: string | null) => (iso ? Date.parse(iso) / 1000 : null);
const start = toSeconds(event.start);
const end = toSeconds(event.end);

export function useEventStage(): { stage: Stage; secondsLeft: number | null } {
  const now = useNow();
  if (now === null || start === null) {
    return { stage: event.registration, secondsLeft: null };
  }
  if (now < start) return { stage: event.registration, secondsLeft: start - now };
  if (end === null || now < end) return { stage: "live", secondsLeft: null };
  return { stage: "ended", secondsLeft: null };
}
