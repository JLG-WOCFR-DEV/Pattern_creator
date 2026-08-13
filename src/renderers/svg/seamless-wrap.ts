/** Offsets for toroidal dual-stamping a block near tile edges. */
export function computeSeamlessWrapOffsets(
  rect: { x: number; y: number; width: number; height: number },
  canvasWidth: number,
  canvasHeight: number,
  margin: number,
): Array<{ dx: number; dy: number }> {
  const nearLeft = rect.x < margin;
  const nearRight = rect.x + rect.width > canvasWidth - margin;
  const nearTop = rect.y < margin;
  const nearBottom = rect.y + rect.height > canvasHeight - margin;

  const offsets: Array<{ dx: number; dy: number }> = [{ dx: 0, dy: 0 }];
  if (nearLeft) offsets.push({ dx: canvasWidth, dy: 0 });
  if (nearRight) offsets.push({ dx: -canvasWidth, dy: 0 });
  if (nearTop) offsets.push({ dx: 0, dy: canvasHeight });
  if (nearBottom) offsets.push({ dx: 0, dy: -canvasHeight });
  if (nearLeft && nearTop) offsets.push({ dx: canvasWidth, dy: canvasHeight });
  if (nearRight && nearTop) offsets.push({ dx: -canvasWidth, dy: canvasHeight });
  if (nearLeft && nearBottom) offsets.push({ dx: canvasWidth, dy: -canvasHeight });
  if (nearRight && nearBottom) offsets.push({ dx: -canvasWidth, dy: -canvasHeight });

  // De-dupe (center stamp is unique; corners may overlap with edge logic)
  const seen = new Set<string>();
  return offsets.filter((offset) => {
    const key = `${offset.dx},${offset.dy}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Wrap a block SVG with translated clones for seamless wrap mode. */
export function withSeamlessWrapStamps(
  blockSvg: string,
  rect: { x: number; y: number; width: number; height: number },
  canvasWidth: number,
  canvasHeight: number,
  margin: number,
): string {
  const offsets = computeSeamlessWrapOffsets(rect, canvasWidth, canvasHeight, margin);
  if (offsets.length <= 1) return blockSvg;
  return offsets
    .map(({ dx, dy }) =>
      dx === 0 && dy === 0 ? blockSvg : `<g transform="translate(${dx}, ${dy})" data-seamless-wrap="1">${blockSvg}</g>`,
    )
    .join('\n');
}
