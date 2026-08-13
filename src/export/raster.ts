export type RasterMimeType = 'image/png' | 'image/webp';

export function isRasterBlob(blob: Blob | null, mimeType: RasterMimeType): blob is Blob {
  return blob !== null && blob.size > 0 && blob.type === mimeType;
}
