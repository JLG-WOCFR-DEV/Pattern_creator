import type { BrandLogo } from './types.js';

type Listener = (logo: BrandLogo | null) => void;

let current: BrandLogo | null = null;
const listeners = new Set<Listener>();

/** Session preview of the active kit logo. Not persisted in share URLs. */
export function setBrandPreviewLogo(logo: BrandLogo | null | undefined): void {
  current = logo ?? null;
  for (const listener of listeners) listener(current);
}

export function getBrandPreviewLogo(): BrandLogo | null {
  return current;
}

export function subscribeBrandPreviewLogo(listener: Listener): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}
