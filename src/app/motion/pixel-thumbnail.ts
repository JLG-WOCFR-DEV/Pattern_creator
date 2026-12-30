import { fitGridToCanvas } from '../../generator/grid.js';
import type { GeneratorConfig, PaletteSpec, PixelMotionConfig } from '../../generator/types.js';
import { getPixelStateTime, renderPixelMotionSvg } from '../../renderers/motion/pixel-sequence.js';

/** One state of a sequence at rest, as an image source. */
export function pixelStateThumbnail(
  { canvas, grid }: Pick<GeneratorConfig, 'canvas' | 'grid'>,
  motion: PixelMotionConfig,
  palette: PaletteSpec,
  stateId: string,
): string {
  const pixels = renderPixelMotionSvg(
    motion,
    fitGridToCanvas(grid, canvas),
    palette,
    getPixelStateTime(motion, stateId),
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas.width} ${canvas.height}">${pixels}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
