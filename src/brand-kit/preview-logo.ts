import type { BrandLogo, LogoCorner } from './types.js';

export type BrandPreviewMark = {
  logo: BrandLogo;
  corner: LogoCorner;
};

type Listener = (preview: BrandPreviewMark | null) => void;

let current: BrandPreviewMark | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) listener(current);
}

/** Session preview of the active kit logo. Not persisted in share URLs. */
export function setBrandPreviewLogo(logo: BrandLogo | null | undefined, corner: LogoCorner = 'br'): void {
  current = logo ? { logo, corner } : null;
  emit();
}

export function getBrandPreviewLogo(): BrandPreviewMark | null {
  return current;
}

export function subscribeBrandPreviewLogo(listener: Listener): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}
