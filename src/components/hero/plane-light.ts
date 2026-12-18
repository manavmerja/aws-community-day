/**
 * The plane writes its position here every frame and the cloud reads it.
 * A plain object, because React state would re-render the hero 60 times a second.
 * x and y run from -1 to 1 across the hero.
 */
export const planeLight = { x: 0, y: 0, strength: 0 };
