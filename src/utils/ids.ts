export function generateId(seed?: string): string {
  if (seed) {
    let h = 1779033703;
    for (let i = 0; i < seed.length; i++) {
      h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return (h >>> 0).toString(36).slice(0, 8);
  }
  return Math.random().toString(36).slice(2, 10);
}
