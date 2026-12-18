/**
 * Where the cloud bank's top sits, in pixels from the top of the hero.
 * The cloud shader draws it there and the plane's crates sink into it, so both read this.
 */
export function cloudSurface(width: number, height: number, titleTop: number) {
  if (width >= 768) return height * 0.76;
  // On phones the title sits low. Keep the cloud top above it so the text stays clear.
  return Math.min(height * 0.74, titleTop - 36);
}
