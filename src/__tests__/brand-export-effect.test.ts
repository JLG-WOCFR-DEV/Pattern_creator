import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { createBrandKit } from '../brand-kit/persistence.js';
import { COLOR_SETS } from '../palettes/palettes.js';
import { createBrandPackConfigs, exportBrandPackPngs, type BrandPackExportOptions } from '../brand-kit/export-pack.js';
import {
  BrandPackArchiveError,
  BrandPackDownloadError,
  BrandPackRenderError,
} from '../brand-kit/export-pack-errors.js';
import { rasterizeBrandPng, runBrandPackExport, type BrandPackExportIO } from '../brand-kit/export-pack-effect.js';
import { zipBlob } from '../export/zip.js';

function fixture() {
  const config = structuredClone(DEFAULT_CONFIG);
  config.enabledPatterns = ['diagonal-split', 'checkerboard'];
  const kit = createBrandKit(COLOR_SETS[0]!);
  const io: BrandPackExportIO = {
    rasterize: () => Effect.succeed(new Blob(['png'], { type: 'image/png' })),
    archive: vi.fn<BrandPackExportIO['archive']>(zipBlob),
    download: vi.fn<BrandPackExportIO['download']>(),
  };
  return { config, kit, io };
}

describe('Effect brand pack export', () => {
  it('keeps at most two renders active and preserves ZIP order when they finish out of order', async () => {
    const { config, kit, io } = fixture();
    const pending = new Map<string, () => void>();
    const started: string[] = [];
    let active = 0;
    let maximum = 0;
    io.rasterize = (_svg, item) =>
      Effect.acquireUseRelease(
        Effect.sync(() => {
          active += 1;
          maximum = Math.max(maximum, active);
          started.push(item.formatId);
        }),
        () =>
          Effect.callback<Blob>((resume) => {
            pending.set(item.formatId, () => resume(Effect.succeed(new Blob([item.formatId], { type: 'image/png' }))));
          }),
        () =>
          Effect.sync(() => {
            active -= 1;
          }),
      );
    const onProgress = vi.fn<NonNullable<BrandPackExportOptions['onProgress']>>();
    const exporting = runBrandPackExport(config, kit, { onProgress }, io);
    await vi.waitFor(() => expect(started).toEqual(['hero', 'social']));
    pending.get('social')!();
    await vi.waitFor(() => expect(started).toEqual(['hero', 'social', 'story']));
    pending.get('story')!();
    await vi.waitFor(() => expect(started).toEqual(['hero', 'social', 'story', 'square']));
    pending.get('square')!();
    pending.get('hero')!();
    const result = await exporting;
    expect(result).toMatchObject({ status: 'completed', exported: 4, failed: [], delivery: 'zip' });
    expect(maximum).toBe(2);
    expect(active).toBe(0);
    expect(onProgress.mock.calls.map(([completed]) => completed)).toEqual([1, 2, 3, 4]);
    expect(vi.mocked(io.archive).mock.calls[0]?.[0].map((entry) => entry.name)).toEqual([
      ...createBrandPackConfigs(config, kit).map((item) => item.filename),
      expect.stringMatching(/\.json$/u),
    ]);
    expect(io.download).toHaveBeenCalledExactlyOnceWith(expect.any(Blob), expect.stringMatching(/\.zip$/u));
  });

  it('retains typed per-format failures and builds the manifest only from successful PNGs', async () => {
    const { config, kit, io } = fixture();
    const error = new BrandPackRenderError('social', 'image', new Error('decode failed'));
    io.rasterize = (_svg, item) =>
      item.formatId === 'social' ? Effect.fail(error) : Effect.succeed(new Blob(['png'], { type: 'image/png' }));
    const result = await runBrandPackExport(config, kit, {}, io);
    expect(result.status).toBe('completed');
    if (result.status !== 'completed') throw Error('Expected a completed partial pack');
    expect(result.exported).toBe(3);
    expect(result.errors).toEqual([error]);
    expect(result.failed).toEqual(['social']);
    expect(result.manifest.files.map((file) => file.formatId)).toEqual(['hero', 'story', 'square']);
    const entries = vi.mocked(io.archive).mock.calls[0]![0];
    const sidecar = JSON.parse(new TextDecoder().decode(entries.at(-1)!.bytes));
    expect(sidecar.files).toHaveLength(3);
    expect(sidecar.failed).toEqual(['social']);
  });

  it('downloads nothing when every PNG fails', async () => {
    const { config, kit, io } = fixture();
    io.rasterize = (_svg, item) => Effect.fail(new BrandPackRenderError(item.formatId, 'png', null));
    expect(await runBrandPackExport(config, kit, {}, io)).toMatchObject({
      status: 'completed',
      exported: 0,
      delivery: 'none',
    });
    expect(io.archive).not.toHaveBeenCalled();
    expect(io.download).not.toHaveBeenCalled();
  });

  it('interrupts active renders, never starts queued formats and permits a fresh export afterwards', async () => {
    const { config, kit, io } = fixture();
    const started: string[] = [];
    let released = 0;
    io.rasterize = (_svg, item) =>
      Effect.acquireUseRelease(
        Effect.sync(() => started.push(item.formatId)),
        () => Effect.never,
        () =>
          Effect.sync(() => {
            released += 1;
          }),
      );
    const controller = new AbortController();
    const onProgress = vi.fn<NonNullable<BrandPackExportOptions['onProgress']>>();
    const exporting = runBrandPackExport(config, kit, { signal: controller.signal, onProgress }, io);
    await vi.waitFor(() => expect(started).toEqual(['hero', 'social']));
    controller.abort();
    expect(await exporting).toEqual({ status: 'cancelled' });
    expect(started).toEqual(['hero', 'social']);
    expect(released).toBe(2);
    expect(onProgress).not.toHaveBeenCalled();
    expect(io.archive).not.toHaveBeenCalled();
    expect(io.download).not.toHaveBeenCalled();
    io.rasterize = () => Effect.succeed(new Blob(['png'], { type: 'image/png' }));
    expect(await runBrandPackExport(config, kit, {}, io)).toMatchObject({ status: 'completed', exported: 4 });
  });

  it('honours cancellation after the final render, before making any archive or download', async () => {
    const { config, kit, io } = fixture();
    const controller = new AbortController();
    const result = await runBrandPackExport(
      config,
      kit,
      {
        signal: controller.signal,
        onProgress: (completed) => {
          if (completed === 4) controller.abort();
        },
      },
      io,
    );
    expect(result).toEqual({ status: 'cancelled' });
    expect(io.archive).not.toHaveBeenCalled();
    expect(io.download).not.toHaveBeenCalled();
  });

  it('returns a cancelled result before loading the exporter for an already-aborted request', async () => {
    const { config, kit } = fixture();
    const controller = new AbortController();
    controller.abort();
    expect(await exportBrandPackPngs(config, kit, { signal: controller.signal })).toEqual({ status: 'cancelled' });
  });

  it('keeps the sequential PNG/JSON fallback when ZIP construction fails', async () => {
    const { config, kit, io } = fixture();
    io.archive = () => {
      throw Error('ZIP failed');
    };
    const result = await runBrandPackExport(config, kit, {}, io);
    expect(result.status).toBe('completed');
    if (result.status !== 'completed') throw Error('Expected a completed pack');
    expect(result.delivery).toBe('files');
    expect(result.archiveError).toBeInstanceOf(BrandPackArchiveError);
    expect(io.download).toHaveBeenCalledTimes(5);
    expect(vi.mocked(io.download).mock.calls.map(([, name]) => name)).toEqual([
      ...createBrandPackConfigs(config, kit).map((item) => item.filename),
      expect.stringMatching(/\.json$/u),
    ]);
  });

  it('reports typed download errors without falling back to duplicate downloads', async () => {
    const { config, kit, io } = fixture();
    io.download = vi.fn<BrandPackExportIO['download']>(() => {
      throw Error('Download failed');
    });
    const result = await runBrandPackExport(config, kit, {}, io);
    expect(result.status).toBe('failed');
    if (result.status !== 'failed') throw Error('Expected a failed download');
    expect(result.error).toBeInstanceOf(BrandPackDownloadError);
    expect(io.download).toHaveBeenCalledTimes(1);
  });

  it('stops sequential fallback downloads immediately on cancellation', async () => {
    const { config, kit, io } = fixture();
    const controller = new AbortController();
    io.archive = () => {
      throw Error('ZIP failed');
    };
    io.download = vi.fn<BrandPackExportIO['download']>(() => controller.abort());
    expect(await runBrandPackExport(config, kit, { signal: controller.signal }, io)).toEqual({ status: 'cancelled' });
    expect(io.download).toHaveBeenCalledTimes(1);
  });

  it('honours opting out of the JSON sidecar', async () => {
    const { config, kit, io } = fixture();
    expect(await runBrandPackExport(config, kit, { downloadManifest: false }, io)).toMatchObject({
      status: 'completed',
      exported: 4,
    });
    expect(vi.mocked(io.archive).mock.calls[0]![0]).toHaveLength(4);
  });
});

function browser() {
  const image = {
    src: '',
    naturalWidth: 20,
    naturalHeight: 10,
    decode: vi.fn<() => Promise<void>>(async () => {}),
    removeAttribute: vi.fn<(name: string) => void>(),
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn<() => { drawImage: () => void } | null>(() => ({ drawImage: () => {} })),
    toBlob: vi.fn<(callback: BlobCallback) => void>((callback) => callback(new Blob(['png'], { type: 'image/png' }))),
  };
  vi.stubGlobal('Image', function ImageMock() {
    return image;
  });
  vi.stubGlobal('document', { createElement: () => canvas });
  const { config, kit } = fixture();
  const item = createBrandPackConfigs(config, kit)[0]!;
  return { image, canvas, item };
}

describe('scoped browser PNG rendering', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('releases the image and raster canvas after success', async () => {
    const { image, canvas, item } = browser();
    const result = await Effect.runPromise(rasterizeBrandPng('<svg/>', item));
    expect(result.type).toBe('image/png');
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    expect(image.removeAttribute).toHaveBeenCalledWith('src');
  });

  it('releases resources on a typed image decode failure', async () => {
    const { image, canvas, item } = browser();
    image.decode.mockRejectedValue(new Error('Invalid SVG'));
    const result = await Effect.runPromise(Effect.result(rasterizeBrandPng('<svg/>', item)));
    expect(Result.isFailure(result)).toBe(true);
    if (!Result.isFailure(result)) throw Error('Expected a typed render failure');
    expect(result.failure).toMatchObject({ _tag: 'BrandPackRenderError', stage: 'image' });
    expect(canvas.width).toBe(0);
    expect(image.removeAttribute).toHaveBeenCalledWith('src');
  });

  it('releases resources while a canvas PNG callback is still pending', async () => {
    const { image, canvas, item } = browser();
    let finish: BlobCallback | undefined;
    canvas.toBlob.mockImplementation((callback) => {
      finish = callback;
    });
    const controller = new AbortController();
    const rendering = Effect.runPromiseExit(rasterizeBrandPng('<svg/>', item), { signal: controller.signal });
    await vi.waitFor(() => expect(canvas.toBlob).toHaveBeenCalledOnce());
    controller.abort();
    await rendering;
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    expect(image.removeAttribute).toHaveBeenCalledWith('src');
    finish?.(new Blob(['late png'], { type: 'image/png' }));
    expect(image.removeAttribute).toHaveBeenCalledTimes(1);
  });

  it('releases a still-decoding image when interrupted', async () => {
    const { image, canvas, item } = browser();
    image.decode.mockImplementation(() => new Promise(() => {}));
    const controller = new AbortController();
    const rendering = Effect.runPromiseExit(rasterizeBrandPng('<svg/>', item), { signal: controller.signal });
    await vi.waitFor(() => expect(image.decode).toHaveBeenCalledOnce());
    controller.abort();
    await rendering;
    expect(canvas.toBlob).not.toHaveBeenCalled();
    expect(image.removeAttribute).toHaveBeenCalledWith('src');
  });

  it('reports a missing canvas context as a typed canvas error', async () => {
    const { image, canvas, item } = browser();
    canvas.getContext.mockReturnValue(null);
    const result = await Effect.runPromise(Effect.result(rasterizeBrandPng('<svg/>', item)));
    if (!Result.isFailure(result)) throw Error('Expected a typed render failure');
    expect(result.failure).toMatchObject({ _tag: 'BrandPackRenderError', stage: 'canvas' });
    expect(canvas.toBlob).not.toHaveBeenCalled();
    expect(image.removeAttribute).toHaveBeenCalledWith('src');
  });

  it('reports an empty PNG callback as a typed encoding error', async () => {
    const { canvas, item } = browser();
    canvas.toBlob.mockImplementation((callback) => callback(null));
    const result = await Effect.runPromise(Effect.result(rasterizeBrandPng('<svg/>', item)));
    if (!Result.isFailure(result)) throw Error('Expected a typed render failure');
    expect(result.failure).toMatchObject({ _tag: 'BrandPackRenderError', stage: 'png' });
    expect(canvas.width).toBe(0);
  });
});
