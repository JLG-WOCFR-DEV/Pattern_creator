/**
 * Builds a 3×3 diagnostic sheet from a single exported SVG tile. Every visible
 * cell is a <use> of the same symbol, so the preview and CSS export share the
 * exact same source tile instead of two independently rendered scenes.
 */
export function renderSeamlessPreviewSvg(tileSvg: string, width: number, height: number): string {
  const inner = tileSvg.replace(/^<svg\b[^>]*>/u, '').replace(/<\/svg>\s*$/u, '');
  const tileIndexes = [0, 1, 2];
  const uses = tileIndexes
    .map((row) =>
      tileIndexes
        .map(
          (col) =>
            `<use href="#seamless-tile" x="${col * width}" y="${row * height}" width="${width}" height="${height}" />`,
        )
        .join('\n'),
    )
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width * 3} ${height * 3}" width="${width * 3}" height="${height * 3}" role="img" aria-label="3 by 3 seamless tile preview">
<defs><symbol id="seamless-tile" viewBox="0 0 ${width} ${height}">${inner}</symbol></defs>
${uses}
</svg>`;
}

/**
 * Diagnostic overlay of tile seams. Preview-only — never call this on export SVG.
 * `repeats` is 3 for the 3×3 sheet and 1 for a single tile (border only).
 */
export function overlaySeamGrid(svg: string, tileWidth: number, tileHeight: number, repeats = 1): string {
  if (tileWidth <= 0 || tileHeight <= 0 || repeats < 1) return svg;
  const closeIdx = svg.lastIndexOf('</svg>');
  if (closeIdx === -1) return svg;

  const count = Math.floor(repeats);
  const lines: string[] = [
    `<rect x="0.5" y="0.5" width="${tileWidth * count - 1}" height="${tileHeight * count - 1}" />`,
  ];
  for (let i = 1; i < count; i++) {
    const x = i * tileWidth;
    const y = i * tileHeight;
    lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${tileHeight * count}" />`);
    lines.push(`<line x1="0" y1="${y}" x2="${tileWidth * count}" y2="${y}" />`);
  }

  const overlay = `<g data-seam-grid="1" pointer-events="none" fill="none" stroke="#e11d48" stroke-width="1" stroke-dasharray="5 4" opacity="0.9">${lines.join('')}</g>`;
  return `${svg.slice(0, closeIdx)}${overlay}\n${svg.slice(closeIdx)}`;
}

export function createSeamlessCssSnippet(options: {
  backgroundColor: string;
  height: number;
  imageUrl?: string;
  width: number;
}): string {
  const imageUrl = options.imageUrl ?? './pattern.svg';
  return `.pattern-background {\n  background-color: ${options.backgroundColor};\n  background-image: url("${imageUrl}");\n  background-repeat: repeat;\n  background-size: ${options.width}px ${options.height}px;\n}`;
}
