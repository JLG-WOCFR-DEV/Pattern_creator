import type { MotionFillMode, MotionLoopMode, RevealMode, TransitionMode } from '../../generator/types.js';

export const REVEAL_OPTIONS: Array<{ value: RevealMode; label: string }> = [
  { value: 'cell-fill', label: 'Cell fill' },
  { value: 'racing-wipe', label: 'Racing wipe' },
  { value: 'scanline', label: 'Scanline' },
  { value: 'terminal-boot', label: 'Terminal boot' },
  { value: 'data-lock', label: 'Data lock' },
  { value: 'glitch-snap', label: 'Glitch snap' },
  { value: 'radial-burst', label: 'Radial burst' },
  { value: 'panel-slide', label: 'Panel slide' },
];

export const FILL_OPTIONS: Array<{ value: MotionFillMode; label: string }> = [
  { value: 'clip', label: 'Clip' },
  { value: 'fade', label: 'Fade' },
  { value: 'scale', label: 'Scale' },
  { value: 'draw', label: 'Draw' },
  { value: 'mixed', label: 'Mixed' },
];

export const LOOP_OPTIONS: Array<{ value: MotionLoopMode; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'drift', label: 'Drift' },
  { value: 'breathe', label: 'Breathe' },
  { value: 'rotate', label: 'Rotate' },
  { value: 'parallax', label: 'Parallax' },
  { value: 'tile-cycle', label: 'Tile cycle' },
];

export const TRANSITION_OPTIONS: Array<{ value: TransitionMode; label: string }> = [
  { value: 'grid-reseed', label: 'Grid reseed' },
  { value: 'hard-reindex', label: 'Hard reindex' },
  { value: 'wipeout-racing-cut', label: 'Racing cut' },
  { value: 'terminal-refresh', label: 'Terminal refresh' },
  { value: 'colorway-swap', label: 'Colorway swap' },
  { value: 'depth-parallax-shift', label: 'Depth parallax shift' },
];
