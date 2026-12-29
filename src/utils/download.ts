/**
 * Firefox and Safari read the blob after the click returns, and Safari may first ask the user to allow downloads.
 * Releasing the address earlier loses the file without any error.
 */
export const DOWNLOAD_RELEASE_DELAY_MS = 60_000;

/** Starts a browser download. Nothing is downloaded when `signal` is already aborted. */
export function downloadBlob(blob: Blob, filename: string, signal?: AbortSignal): void {
  const url = URL.createObjectURL(blob);
  let started = false;
  try {
    if (signal?.aborted) return;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    started = true;
  } finally {
    if (started) setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_RELEASE_DELAY_MS);
    else URL.revokeObjectURL(url);
  }
}

export function downloadText(text: string, filename: string, type: string): void {
  downloadBlob(new Blob([text], { type }), filename);
}
