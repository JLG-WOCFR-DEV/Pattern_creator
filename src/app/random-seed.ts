/** Short alphanumeric seed used by Generate / slideshow. */
export function createRandomSeed(): string {
  return Math.random().toString(36).slice(2, 10);
}
