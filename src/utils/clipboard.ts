/**
 * Copies text that may still be rendering. Safari refuses a write that starts after the click has ended,
 * so a pending text is handed over at once as a promise where the browser allows it.
 */
export async function copyText(text: string | Promise<string>): Promise<void> {
  if (typeof text !== 'string' && typeof ClipboardItem !== 'undefined' && 'write' in navigator.clipboard) {
    const content = text.then((value) => new Blob([value], { type: 'text/plain' }));
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': content })]);
    return;
  }
  await navigator.clipboard.writeText(await text);
}
