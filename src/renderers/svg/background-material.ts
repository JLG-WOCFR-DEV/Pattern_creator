import type { BackgroundMaterialConfig, PaletteSpec } from '../../generator/types.js';
import { createRng } from '../../generator/prng.js';

export type MaterialSvgParts = {
  defs: string;
  body: string;
};

const EMPTY: MaterialSvgParts = { defs: '', body: '' };

/** Hard cap on dots/lines inside a material tile (SVG weight). */
const MAX_PAPER_DOTS = 72;
const MAX_NOISE_DOTS = 110;
const MAX_SCREEN_DOTS = 64;

function tileSizeForScale(base: number, scale: number): number {
  return Math.max(24, Math.round(base * scale));
}

function inkColor(palette: PaletteSpec): string {
  return palette.colors.line || palette.colors.foreground || '#000000';
}

function softInkColor(palette: PaletteSpec): string {
  return palette.colors.mutedText || palette.colors.foreground || '#666666';
}

function emitPaperTile(rng: () => number, tile: number, ink: string, soft: string): string {
  const count = Math.min(MAX_PAPER_DOTS, 40 + Math.floor(rng() * 24));
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const x = rng() * tile;
    const y = rng() * tile;
    const r = 0.25 + rng() * 0.55;
    const opacity = 0.04 + rng() * 0.1;
    const color = rng() > 0.7 ? soft : ink;
    parts.push(
      `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}" fill="${color}" opacity="${opacity.toFixed(3)}" />`,
    );
  }
  // A few longer “fibres”.
  const fibres = 6 + Math.floor(rng() * 6);
  for (let i = 0; i < fibres; i++) {
    const x1 = rng() * tile;
    const y1 = rng() * tile;
    const len = 3 + rng() * 10;
    const angle = rng() * Math.PI * 2;
    const x2 = x1 + Math.cos(angle) * len;
    const y2 = y1 + Math.sin(angle) * len;
    parts.push(
      `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${soft}" stroke-width="${(0.2 + rng() * 0.35).toFixed(2)}" opacity="${(0.05 + rng() * 0.08).toFixed(3)}" />`,
    );
  }
  return parts.join('');
}

function emitNoiseTile(rng: () => number, tile: number, ink: string): string {
  const count = Math.min(MAX_NOISE_DOTS, 70 + Math.floor(rng() * 40));
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const x = rng() * tile;
    const y = rng() * tile;
    const r = 0.15 + rng() * 0.35;
    const opacity = 0.05 + rng() * 0.12;
    parts.push(
      `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}" fill="${ink}" opacity="${opacity.toFixed(3)}" />`,
    );
  }
  return parts.join('');
}

function emitGridTile(tile: number, ink: string): string {
  const step = tile / 4;
  const lines: string[] = [];
  for (let i = 0; i <= 4; i++) {
    const p = (i * step).toFixed(2);
    lines.push(`<line x1="${p}" y1="0" x2="${p}" y2="${tile}" stroke="${ink}" stroke-width="0.4" opacity="0.12" />`);
    lines.push(`<line x1="0" y1="${p}" x2="${tile}" y2="${p}" stroke="${ink}" stroke-width="0.4" opacity="0.12" />`);
  }
  // Stronger major lines on tile edge for notebook feel.
  lines.push(
    `<rect x="0.25" y="0.25" width="${(tile - 0.5).toFixed(2)}" height="${(tile - 0.5).toFixed(2)}" fill="none" stroke="${ink}" stroke-width="0.5" opacity="0.08" />`,
  );
  return lines.join('');
}

function emitDotScreenTile(tile: number, ink: string): string {
  const cols = 6;
  const rows = 6;
  const parts: string[] = [];
  let n = 0;
  for (let row = 0; row < rows && n < MAX_SCREEN_DOTS; row++) {
    for (let col = 0; col < cols && n < MAX_SCREEN_DOTS; col++) {
      const x = ((col + 0.5) / cols) * tile;
      const y = ((row + 0.5) / rows) * tile;
      parts.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="0.7" fill="${ink}" opacity="0.14" />`);
      n += 1;
    }
  }
  return parts.join('');
}

/**
 * Build deterministic SVG pattern defs + full-canvas rect for background materials.
 * Returns empty parts when kind is none or intensity is ~0.
 */
export function emitBackgroundMaterialSvg(
  material: BackgroundMaterialConfig,
  seed: string,
  width: number,
  height: number,
  palette: PaletteSpec,
  refId: (name: string) => string,
  seamlessInset = 0,
): MaterialSvgParts {
  if (material.kind === 'none' || material.intensity <= 0.001) return EMPTY;

  const rng = createRng(`${seed}|bg-material|${material.kind}|${material.scale.toFixed(3)}`);
  const ink = inkColor(palette);
  const soft = softInkColor(palette);
  const patternId = refId('bg-material');

  let tile = 48;
  let tileContent = '';

  switch (material.kind) {
    case 'paper':
      tile = tileSizeForScale(56, material.scale);
      tileContent = emitPaperTile(rng, tile, ink, soft);
      break;
    case 'fine-noise':
      tile = tileSizeForScale(40, material.scale);
      tileContent = emitNoiseTile(rng, tile, ink);
      break;
    case 'grid-underlay':
      tile = tileSizeForScale(64, material.scale);
      tileContent = emitGridTile(tile, ink);
      break;
    case 'dot-screen':
      tile = tileSizeForScale(36, material.scale);
      tileContent = emitDotScreenTile(tile, ink);
      break;
    default:
      return EMPTY;
  }

  const defs = `<pattern id="${patternId}" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse">${tileContent}</pattern>`;
  const blend =
    material.blendMode && material.blendMode !== 'normal' ? ` style="mix-blend-mode:${material.blendMode}"` : '';
  const clip = seamlessInset > 0 ? ` clip-path="url(#${refId('seamless-safe-clip')})"` : '';
  const body = `<rect data-background-material="${material.kind}" x="0" y="0" width="${width}" height="${height}" fill="url(#${patternId})" opacity="${material.intensity.toFixed(3)}"${clip}${blend} />`;

  return { defs, body };
}
