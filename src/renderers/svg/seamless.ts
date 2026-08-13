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

export function createSeamlessCssSnippet(options: {
  backgroundColor: string;
  height: number;
  imageUrl?: string;
  width: number;
}): string {
  const imageUrl = options.imageUrl ?? './pattern.svg';
  return `.pattern-background {\n  background-color: ${options.backgroundColor};\n  background-image: url("${imageUrl}");\n  background-repeat: repeat;\n  background-size: ${options.width}px ${options.height}px;\n}`;
}
