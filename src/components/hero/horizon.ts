/** The Earth's edge along the bottom of the hero, in pixels from the hero's top left. */
export type Horizon = {
  /** Highest point of the curve. */
  top: number;
  radius: number;
  centre: number;
  /** Where along the edge the light is brightest. */
  light: number;
};

/** The planet is drawn from this and the crates land on it, so both agree. */
export function getHorizon(width: number, height: number, titleTop: number): Horizon {
  const phone = width < 768;
  return {
    // On phones the title sits low, on the dark face of the planet, just under the glowing edge.
    top: phone ? Math.min(height * 0.74, titleTop - 76) : height * 0.77,
    radius: width * (phone ? 1.2 : 1.5),
    centre: width / 2,
    light: width * (phone ? 0.66 : 0.74),
  };
}

/** Height of the edge at a given x. */
export function horizonAt({ top, radius, centre }: Horizon, x: number) {
  return top + radius - Math.sqrt(Math.max(0, radius ** 2 - (x - centre) ** 2));
}

/** Crates that just crossed the edge. The planet lights up there. `at` is a performance.now() time. */
export const flashes: { x: number; at: number }[] = [];
export const MAX_FLASHES = 3;

export function flash(x: number) {
  flashes.push({ x, at: performance.now() });
  if (flashes.length > MAX_FLASHES) flashes.shift();
}
