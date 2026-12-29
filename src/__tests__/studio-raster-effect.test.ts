import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { exportStudioRaster, type StudioRasterPhase } from '../export/studio-raster.js';
import { runStudioRasterExport, type StudioRasterExportIO } from '../export/studio-raster-effect.js';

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

for (const format of ['png', 'webp'] as const) {
  describe(`${format} Effect export`, () => {
    it.each([1, 2])('exports at scale %s and releases images, canvas pixels and the download URL', async (scale) => {
      const { config, io } = fixture();
      const phases: StudioRasterPhase[] = [];
      const filename = `studio.${format}`;
      const result = await runStudioRasterExport(
        config,
        filename,
        { format, scale, onPhase: (value) => phases.push(value) },
        io,
      );
      expect(result).toEqual({ status: 'completed', filename });
      expect(phases).toEqual(['preparing', 'rendering', 'encoding', 'downloading']);
      expect(browser.draw).toHaveBeenCalledExactlyOnceWith(expect.any(Object), 0, 0, 100 * scale, 50 * scale);
      expect(browser.encode).toHaveBeenCalledExactlyOnceWith(
        expect.any(Function),
        `image/${format}`,
        format === 'webp' ? 0.92 : undefined,
      );
      expect(createUrl).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: `image/${format}`, size: 5 }));
      expect(browser.downloads).toEqual([filename]);
      // Released later: Firefox and Safari read it after the click.
      expect(revokeUrl).not.toHaveBeenCalled();
      expectReleased();
    });
    it.each(['preparing', 'rendering', 'encoding', 'downloading'] as const)(
      'cancels at the %s boundary without a download',
      async (phase) => {
        const { config, io } = fixture();
        const controller = new AbortController();
        const result = await runStudioRasterExport(
          config,
          `studio.${format}`,
          {
            format,
            signal: controller.signal,
            onPhase: (value) => {
              if (phase === value) controller.abort();
            },
          },
          io,
        );
        expect(result).toEqual({ status: 'cancelled' });
        expect(browser.click).not.toHaveBeenCalled();
        expect(createUrl).not.toHaveBeenCalled();
        expectReleased();
      },
    );
    it('interrupts a pending image decode and consumes its late rejection', async () => {
      const { config, io } = fixture();
      let reject!: (cause: Error) => void;
      browser.decode.mockImplementationOnce(
        () =>
          new Promise<void>((_, fail) => {
            reject = fail;
          }),
      );
      const controller = new AbortController();
      const phases: StudioRasterPhase[] = [];
      const pending = runStudioRasterExport(
        config,
        `studio.${format}`,
        { format, signal: controller.signal, onPhase: (value) => phases.push(value) },
        io,
      );
      await vi.waitFor(() => expect(browser.decode).toHaveBeenCalled());
      controller.abort();
      expect(await pending).toEqual({ status: 'cancelled' });
      expectReleased();
      reject(new Error('Late decode failure'));
      await Promise.resolve();
      expect(phases).toEqual(['preparing', 'rendering']);
      expect(browser.encode).not.toHaveBeenCalled();
      expect(createUrl).not.toHaveBeenCalled();
    });
    it('interrupts a pending toBlob callback and discards it after a fresh export completes', async () => {
      const { config, io } = fixture();
      let finish!: BlobCallback;
      browser.encode.mockImplementationOnce((callback) => {
        finish = callback;
      });
      const controller = new AbortController();
      const pending = runStudioRasterExport(config, `cancelled.${format}`, { format, signal: controller.signal }, io);
      await vi.waitFor(() => expect(browser.encode).toHaveBeenCalled());
      controller.abort();
      expect(await pending).toEqual({ status: 'cancelled' });
      expectReleased();
      expect(await runStudioRasterExport(config, `fresh.${format}`, { format }, io)).toMatchObject({
        status: 'completed',
      });
      finish(new Blob(['late'], { type: `image/${format}` }));
      await Promise.resolve();
      expect(browser.downloads).toEqual([`fresh.${format}`]);
      expect(createUrl).toHaveBeenCalledTimes(1);
      expectReleased();
    });
    it.each(['null', 'empty', 'wrong MIME'] as const)('rejects %s output as a typed encoding failure', async (kind) => {
      const { config, io } = fixture();
      const otherFormat = format === 'png' ? 'webp' : 'png';
      const blob =
        kind === 'null'
          ? null
          : new Blob(kind === 'empty' ? [] : ['wrong'], {
              type: kind === 'wrong MIME' ? `image/${otherFormat}` : `image/${format}`,
            });
      browser.encode.mockImplementationOnce((callback) => callback(blob));
      expect(await runStudioRasterExport(config, `studio.${format}`, { format }, io)).toMatchObject({
        status: 'failed',
        error: { _tag: 'StudioRasterEncodingError', format, actualMimeType: blob?.type ?? null },
      });
      expect(createUrl).not.toHaveBeenCalled();
      expect(browser.click).not.toHaveBeenCalled();
      expectReleased();
    });
  });
}

it('returns cancellation before starting scene generation when the signal is already aborted', async () => {
  const { config, io } = fixture();
  const controller = new AbortController();
  controller.abort();
  expect(await runStudioRasterExport(config, 'studio.png', { format: 'png', signal: controller.signal }, io)).toEqual({
    status: 'cancelled',
  });
  expect(await exportStudioRaster(config, { format: 'png', signal: controller.signal })).toEqual({
    status: 'cancelled',
  });
  expect(io.generateScene).not.toHaveBeenCalled();
  expect(browser.images).toHaveLength(0);
});
it('interrupts pending scene preparation without starting a late render', async () => {
  const { config, io } = fixture();
  let resolve!: (scene: ReturnType<typeof generateScene>) => void;
  vi.mocked(io.generateScene).mockImplementationOnce(
    () =>
      new Promise((value) => {
        resolve = value;
      }),
  );
  const controller = new AbortController();
  const pending = runStudioRasterExport(config, 'studio.png', { format: 'png', signal: controller.signal }, io);
  await vi.waitFor(() => expect(io.generateScene).toHaveBeenCalled());
  controller.abort();
  expect(await pending).toEqual({ status: 'cancelled' });
  resolve(generateScene(config));
  await Promise.resolve();
  expect(io.renderSvg).not.toHaveBeenCalled();
  expect(browser.images).toHaveLength(0);
});
it.each([0, -1, NaN, Infinity])('reports invalid scale %s before acquiring browser resources', async (scale) => {
  const { config, io } = fixture();
  expect(await runStudioRasterExport(config, 'studio.png', { format: 'png', scale }, io)).toMatchObject({
    status: 'failed',
    error: { _tag: 'StudioRasterPreparationError', stage: 'settings', format: 'png' },
  });
  expect(io.generateScene).not.toHaveBeenCalled();
  expect(browser.images).toHaveLength(0);
});
it.each(['scene', 'svg'] as const)('preserves a typed %s preparation error', async (stage) => {
  const { config, io } = fixture();
  const cause = new Error('Preparation failed');
  if (stage === 'scene') vi.mocked(io.generateScene).mockRejectedValueOnce(cause);
  else
    vi.mocked(io.renderSvg).mockImplementationOnce(() => {
      throw cause;
    });
  expect(await runStudioRasterExport(config, 'studio.png', { format: 'png' }, io)).toMatchObject({
    status: 'failed',
    error: { _tag: 'StudioRasterPreparationError', stage, cause },
  });
  expect(browser.images).toHaveLength(0);
});
it('reports a failed configuration snapshot without leaving an export pending', async () => {
  const { config } = fixture();
  Object.assign(config, { uncloneable: () => {} });
  expect(await exportStudioRaster(config, { format: 'png' })).toMatchObject({
    status: 'failed',
    error: { _tag: 'StudioRasterPreparationError', stage: 'snapshot' },
  });
  expect(browser.images).toHaveLength(0);
});
it.each(['decode', 'canvas construction', 'context', 'drawing', 'dimensions'] as const)(
  'releases resources after %s failure and preserves its typed cause',
  async (failure) => {
    const { config, io } = fixture();
    const cause = new Error('Render failed');
    if (failure === 'decode') browser.decode.mockRejectedValueOnce(cause);
    if (failure === 'canvas construction') browser.canvasThrows = true;
    if (failure === 'context') browser.context = false;
    if (failure === 'drawing')
      browser.draw.mockImplementationOnce(() => {
        throw cause;
      });
    if (failure === 'dimensions') browser.imageSize.width = 0;
    const result = await runStudioRasterExport(config, 'studio.png', { format: 'png' }, io);
    expect(result).toMatchObject({
      status: 'failed',
      error: {
        _tag: 'StudioRasterRenderError',
        format: 'png',
        stage: failure === 'decode' ? 'image' : 'canvas',
        cause: expect.any(Error),
      },
    });
    expect(browser.click).not.toHaveBeenCalled();
    expectReleased();
  },
);
it('wraps a toBlob security exception as a typed encoding failure', async () => {
  const { config, io } = fixture();
  const cause = new DOMException('Tainted canvas', 'SecurityError');
  browser.encode.mockImplementationOnce(() => {
    throw cause;
  });
  expect(await runStudioRasterExport(config, 'studio.webp', { format: 'webp' }, io)).toMatchObject({
    status: 'failed',
    error: { _tag: 'StudioRasterEncodingError', format: 'webp', cause },
  });
  expect(createUrl).not.toHaveBeenCalled();
  expectReleased();
});
it.each(['url', 'anchor', 'click'] as const)(
  'releases the image, canvas and any allocated URL after a %s failure',
  async (failure) => {
    const { config, io } = fixture();
    if (failure === 'url')
      createUrl.mockImplementationOnce(() => {
        throw new Error('URL failed');
      });
    if (failure === 'anchor') browser.anchorThrows = true;
    if (failure === 'click')
      browser.click.mockImplementationOnce(() => {
        throw new Error('Click failed');
      });
    expect(await runStudioRasterExport(config, 'studio.png', { format: 'png' }, io)).toMatchObject({
      status: 'failed',
      error: { _tag: 'StudioRasterDownloadError', filename: 'studio.png', cause: expect.any(Error) },
    });
    expect(browser.downloads).toEqual([]);
    expect(revokeUrl).toHaveBeenCalledTimes(failure === 'url' ? 0 : 1);
    expectReleased();
  },
);
it('revokes a just-acquired URL when cancellation prevents the anchor click', async () => {
  const { config, io } = fixture();
  const controller = new AbortController();
  createUrl.mockImplementationOnce(() => {
    controller.abort();
    return 'blob:studio';
  });
  expect(await runStudioRasterExport(config, 'studio.png', { format: 'png', signal: controller.signal }, io)).toEqual({
    status: 'cancelled',
  });
  expect(browser.click).not.toHaveBeenCalled();
  expect(revokeUrl).toHaveBeenCalledExactlyOnceWith('blob:studio');
  expectReleased();
});
