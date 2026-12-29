import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { copyText } from '../utils/clipboard.js';
import { DOWNLOAD_RELEASE_DELAY_MS, downloadBlob } from '../utils/download.js';

const click = vi.fn<() => void>();
const revoke = vi.fn<(url: string) => void>();
const anchor = { href: '', download: '', click };

beforeEach(() => {
  vi.useFakeTimers();
  click.mockReset();
  revoke.mockReset();
  vi.stubGlobal('document', { createElement: () => anchor });
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revoke);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('keeps the file readable after the click, then releases it', () => {
  downloadBlob(new Blob(['x']), 'art.svg');
  expect(anchor).toMatchObject({ href: 'blob:file', download: 'art.svg' });
  expect(click).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(DOWNLOAD_RELEASE_DELAY_MS - 1);
  expect(revoke).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:file');
});

it('releases at once a file that never started downloading', () => {
  const controller = new AbortController();
  controller.abort();
  downloadBlob(new Blob(['x']), 'art.svg', controller.signal);
  expect(click).not.toHaveBeenCalled();
  expect(revoke).toHaveBeenCalledOnce();
  click.mockImplementation(() => {
    throw new Error('blocked');
  });
  expect(() => downloadBlob(new Blob(['x']), 'art.svg')).toThrow('blocked');
  expect(revoke).toHaveBeenCalledTimes(2);
});

it('hands a pending text to the clipboard within the click', async () => {
  const written: Record<string, Promise<Blob>>[] = [];
  const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
  const write = vi.fn<() => Promise<void>>(async () => {});
  vi.stubGlobal('navigator', { clipboard: { write, writeText } });
  vi.stubGlobal(
    'ClipboardItem',
    vi.fn<(items: Record<string, Promise<Blob>>) => void>(function record(items) {
      written.push(items);
    }),
  );
  let finish!: (text: string) => void;
  const copying = copyText(new Promise<string>((resolve) => (finish = resolve)));
  // Called before the text exists, while the browser still sees the click.
  expect(write).toHaveBeenCalledOnce();
  finish('<svg/>');
  await copying;
  expect(await (await written[0]!['text/plain']!).text()).toBe('<svg/>');
  await copyText('seed');
  expect(writeText).toHaveBeenCalledExactlyOnceWith('seed');
});
