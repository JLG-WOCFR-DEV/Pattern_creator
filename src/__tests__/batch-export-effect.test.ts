import { afterEach, beforeEach, expect, it, vi, type MockInstance } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { exportVariantsAsPng, batchPngFilename, type BatchExportItem } from '../app/batch-export.js';
import { runBatchPngExport } from '../app/batch-export-effect.js';
import { type StudioRasterExportIO } from '../export/studio-raster-effect.js';

const browser = {
  images: [] as { src: string }[],
  canvases: [] as { width: number; height: number }[],
  decode: vi.fn<() => Promise<void>>(async () => {}),
  draw: vi.fn<(image: HTMLImageElement, x: number, y: number, width: number, height: number) => void>(),
  encode: vi.fn<(callback: BlobCallback, mimeType?: string, quality?: number) => void>(),
  click: vi.fn<() => void>(),
  imageSize: { width: 100, height: 50 },
  context: true,
  canvasThrows: false,
  anchorThrows: false,
  downloads: [] as string[],
};
let createUrl: MockInstance<typeof URL.createObjectURL>;
let revokeUrl: MockInstance<typeof URL.revokeObjectURL>;

beforeEach(() => {
  vi.clearAllMocks();
  browser.images = [];
  browser.canvases = [];
  browser.downloads = [];
  browser.imageSize = { width: 100, height: 50 };
  browser.context = true;
  browser.canvasThrows = false;
  browser.anchorThrows = false;
  browser.decode.mockImplementation(async () => {});
  browser.draw.mockImplementation(() => {});
  browser.click.mockImplementation(() => {});
  browser.encode.mockImplementation((callback, mimeType) => callback(new Blob(['image'], { type: mimeType })));
  createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:studio');
  revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      naturalWidth = browser.imageSize.width;
      naturalHeight = browser.imageSize.height;
      constructor() {
        browser.images.push(this);
      }
      decode = browser.decode;
      removeAttribute() {
        this.src = '';
      }
    },
  );
  vi.stubGlobal('document', {
    createElement: (name: string) => {
      if (name === 'a') {
        if (browser.anchorThrows) throw new Error('Anchor failed');
        return {
          href: '',
          download: '',
          click() {
            browser.click();
            browser.downloads.push(this.download);
          },
        };
      }
      if (browser.canvasThrows) throw new Error('Canvas creation failed');
      const canvas = {
        width: 300,
        height: 150,
        getContext: () => (browser.context ? { drawImage: browser.draw } : null),
        toBlob: browser.encode,
      };
      browser.canvases.push(canvas);
      return canvas;
    },
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function fixture() {
  const config = structuredClone(DEFAULT_CONFIG);
  const scene = generateScene(config);
  const io: StudioRasterExportIO = {
    generateScene: vi.fn<StudioRasterExportIO['generateScene']>(async () => scene),
    renderSvg: vi.fn<StudioRasterExportIO['renderSvg']>(() => '<svg/>'),
  };
  return { config, io };
}
function expectReleased() {
  expect(browser.images.every((image) => image.src === '')).toBe(true);
  expect(browser.canvases.every((canvas) => canvas.width === 0 && canvas.height === 0)).toBe(true);
}

function items(count = 5): BatchExportItem[] {
  return Array.from({ length: count }, (_, index) => ({
    config: { ...DEFAULT_CONFIG, seed: `seed-${index}` },
    label: `Variant ${index}`,
  }));
}

it('renders at most two images concurrently, downloads in input order at 2x and releases resources', async () => {
  const { io } = fixture();
  const finishes: (() => void)[] = [];
  browser.decode.mockImplementation(() => new Promise<void>((resolve) => finishes.push(resolve)));
  const progress: number[] = [];
  const batch = items();
  const pending = runBatchPngExport(batch, { delayMs: 0, onProgress: (done) => progress.push(done) }, io);
  await vi.waitFor(() => expect(finishes).toHaveLength(2));
  expect(browser.images).toHaveLength(2);
  finishes[1]!();
  await vi.waitFor(() => expect(browser.encode).toHaveBeenCalledTimes(1));
  expect(browser.images).toHaveLength(2);
  expect(browser.downloads).toEqual([]);
  finishes[0]!();
  await vi.waitFor(() => expect(finishes).toHaveLength(4));
  expect(browser.downloads).toEqual(batch.slice(0, 2).map(batchPngFilename));
  finishes[2]!();
  finishes[3]!();
  await vi.waitFor(() => expect(finishes).toHaveLength(5));
  finishes[4]!();
  expect(await pending).toEqual({ status: 'completed', exported: 5, failures: [] });
  expect(browser.downloads).toEqual(batch.map(batchPngFilename));
  expect(progress).toEqual([1, 2, 3, 4, 5]);
  expect(browser.draw).toHaveBeenCalledWith(expect.any(Object), 0, 0, 200, 100);
  expect(createUrl).toHaveBeenCalledTimes(5);
  // Released later: Firefox and Safari read them after the click.
  expect(revokeUrl).not.toHaveBeenCalled();
  expectReleased();
});

it.each(['scene', 'svg', 'decode', 'encode', 'download'] as const)(
  'preserves the typed %s error with its variant and continues',
  async (stage) => {
    const { io } = fixture();
    if (stage === 'scene') vi.mocked(io.generateScene).mockRejectedValueOnce(new Error('pack failed'));
    if (stage === 'svg')
      vi.mocked(io.renderSvg).mockImplementationOnce(() => {
        throw new Error('SVG failed');
      });
    if (stage === 'decode') browser.decode.mockRejectedValueOnce(new Error('decode failed'));
    if (stage === 'encode') browser.encode.mockImplementationOnce((callback) => callback(null));
    if (stage === 'download')
      browser.click.mockImplementationOnce(() => {
        throw new Error('download failed');
      });
    const result = await runBatchPngExport(items(4), { delayMs: 0 }, io);
    expect(result).toMatchObject({
      status: 'completed',
      exported: 3,
      failures: [
        {
          _tag: 'BatchPngItemError',
          index: 0,
          label: 'Variant 0',
          cause: {
            _tag:
              stage === 'scene' || stage === 'svg'
                ? 'StudioRasterPreparationError'
                : stage === 'decode'
                  ? 'StudioRasterRenderError'
                  : stage === 'encode'
                    ? 'StudioRasterEncodingError'
                    : 'StudioRasterDownloadError',
          },
        },
      ],
    });
    expect(browser.downloads).toEqual(items(4).slice(1).map(batchPngFilename));
    expectReleased();
  },
);

it.each(['decode', 'encode'] as const)(
  'cancels both active %s operations, skips queued items and ignores late callbacks',
  async (stage) => {
    const { io } = fixture();
    const finishes: (() => void)[] = [];
    if (stage === 'decode')
      browser.decode.mockImplementation(() => new Promise<void>((resolve) => finishes.push(resolve)));
    else
      browser.encode.mockImplementation((callback) =>
        finishes.push(() => callback(new Blob(['late'], { type: 'image/png' }))),
      );
    const controller = new AbortController();
    const pending = runBatchPngExport(items(), { signal: controller.signal, delayMs: 0 }, io);
    await vi.waitFor(() => expect(finishes).toHaveLength(2));
    controller.abort();
    expect(await pending).toEqual({ status: 'cancelled', exported: 0, failures: [] });
    expectReleased();
    finishes.forEach((finish) => finish());
    await Promise.resolve();
    expect(browser.images).toHaveLength(2);
    expect(browser.downloads).toEqual([]);
    expect(createUrl).not.toHaveBeenCalled();
    browser.decode.mockImplementation(async () => {});
    browser.encode.mockImplementation((callback) => callback(new Blob(['new'], { type: 'image/png' })));
    expect(await runBatchPngExport(items(1), { delayMs: 0 }, io)).toMatchObject({ status: 'completed', exported: 1 });
    expectReleased();
  },
);

it('cancels the download delay promptly and reports files already delivered', async () => {
  const { io } = fixture();
  const controller = new AbortController();
  const pending = runBatchPngExport(items(5), { signal: controller.signal, delayMs: 60_000 }, io);
  await vi.waitFor(() => expect(browser.downloads).toHaveLength(1));
  controller.abort();
  expect(await pending).toEqual({ status: 'cancelled', exported: 1, failures: [] });
  expect(browser.images).toHaveLength(2);
  expectReleased();
});

it('does not render late scenes after cancellation during pack preparation', async () => {
  const { io } = fixture();
  const finishes: (() => void)[] = [];
  vi.mocked(io.generateScene).mockImplementation(
    () => new Promise((resolve) => finishes.push(() => resolve(generateScene(DEFAULT_CONFIG)))),
  );
  const controller = new AbortController();
  const pending = runBatchPngExport(items(), { signal: controller.signal }, io);
  await vi.waitFor(() => expect(finishes).toHaveLength(2));
  controller.abort();
  expect(await pending).toMatchObject({ status: 'cancelled', exported: 0 });
  finishes.forEach((finish) => finish());
  await Promise.resolve();
  expect(io.renderSvg).not.toHaveBeenCalled();
  expect(browser.images).toEqual([]);
});

it('revokes a URL acquired just before cancellation without downloading', async () => {
  const { io } = fixture();
  const controller = new AbortController();
  createUrl.mockImplementationOnce(() => {
    controller.abort();
    return 'blob:studio';
  });
  expect(await runBatchPngExport(items(), { signal: controller.signal }, io)).toMatchObject({
    status: 'cancelled',
    exported: 0,
  });
  expect(revokeUrl).toHaveBeenCalledExactlyOnceWith('blob:studio');
  expect(browser.downloads).toEqual([]);
  expectReleased();
});

it.each([-1, NaN, Infinity])('rejects an invalid delay %s before rendering', async (delayMs) => {
  const { io } = fixture();
  expect(await runBatchPngExport(items(), { delayMs }, io)).toMatchObject({
    status: 'failed',
    error: { _tag: 'BatchPngPreparationError', stage: 'settings' },
  });
  expect(io.generateScene).not.toHaveBeenCalled();
});

it('handles an empty batch and an already aborted signal without rendering', async () => {
  const { io } = fixture();
  expect(await runBatchPngExport([], { delayMs: 0 }, io)).toEqual({ status: 'completed', exported: 0, failures: [] });
  const signal = AbortSignal.abort();
  expect(await runBatchPngExport(items(), { signal }, io)).toMatchObject({ status: 'cancelled' });
  expect(await exportVariantsAsPng(items(), { signal })).toMatchObject({ status: 'cancelled' });
  expect(io.generateScene).not.toHaveBeenCalled();
});

it('reports a typed snapshot failure without loading browser resources', async () => {
  const batch = items(1);
  Object.assign(batch[0]!.config, { uncloneable: () => {} });
  expect(await exportVariantsAsPng(batch)).toMatchObject({
    status: 'failed',
    exported: 0,
    error: { _tag: 'BatchPngPreparationError', stage: 'snapshot' },
  });
  expect(browser.images).toEqual([]);
});
