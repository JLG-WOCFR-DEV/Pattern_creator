import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import {
  brandPackManifestFilename,
  brandPackZipFilename,
  createBrandPackConfigs,
  createBrandPackManifest,
  renderBrandPackSvg,
  BRAND_PACK_RASTER_SCALE,
  type BrandPackExportOptions,
  type BrandPackExportResult,
  type BrandPackItem,
  type CompletedBrandPackExport,
} from './export-pack.js';
import {
  BrandPackArchiveError,
  BrandPackDownloadError,
  BrandPackPreparationError,
  BrandPackRenderError,
} from './export-pack-errors.js';
import type { BrandKit } from './types.js';
import type { GeneratorConfig } from '../generator/types.js';
import { isRasterBlob } from '../export/raster.js';
import { zipBlob, type ZipEntry } from '../export/zip.js';

/** Browser operations are injectable so cancellation and concurrency can be tested without a DOM. */
export type BrandPackExportIO = {
  rasterize: (svg: string, item: BrandPackItem) => Effect.Effect<Blob, BrandPackRenderError>;
  archive: (entries: readonly ZipEntry[]) => Blob;
  download: (blob: Blob, filename: string) => void;
};

export function rasterizeBrandPng(svg: string, item: BrandPackItem): Effect.Effect<Blob, BrandPackRenderError> {
  const failure = (stage: BrandPackRenderError['stage'], cause: unknown) =>
    new BrandPackRenderError(item.formatId, stage, cause);
  return Effect.acquireUseRelease(
    Effect.try({
      try: () => ({ image: new Image(), canvas: document.createElement('canvas') }),
      catch: (cause) => failure('canvas', cause),
    }),
    ({ image, canvas }) =>
      Effect.gen(function* () {
        yield* Effect.tryPromise({
          try: async () => {
            image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
            await image.decode();
          },
          catch: (cause) => failure('image', cause),
        });
        yield* Effect.try({
          try: () => {
            canvas.width = image.naturalWidth * BRAND_PACK_RASTER_SCALE;
            canvas.height = image.naturalHeight * BRAND_PACK_RASTER_SCALE;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Canvas is unavailable.');
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
          },
          catch: (cause) => failure('canvas', cause),
        });
        const blob = yield* Effect.callback<Blob, BrandPackRenderError>((resume) => {
          try {
            canvas.toBlob((value) => {
              resume(
                isRasterBlob(value, 'image/png')
                  ? Effect.succeed(value)
                  : Effect.fail(failure('png', new Error('The browser produced no PNG.'))),
              );
            }, 'image/png');
          } catch (cause) {
            resume(Effect.fail(failure('png', cause)));
          }
        });
        return blob;
      }),
    ({ image, canvas }) =>
      Effect.sync(() => {
        image.removeAttribute('src');
        canvas.width = 0;
        canvas.height = 0;
      }),
  );
}

const browserIO: BrandPackExportIO = {
  rasterize: rasterizeBrandPng,
  archive: zipBlob,
  download: (blob, filename) => {
    const url = URL.createObjectURL(blob);
    try {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
    } finally {
      URL.revokeObjectURL(url);
    }
  },
};

export function createBrandPackExport(
  base: GeneratorConfig,
  kit: BrandKit,
  options: BrandPackExportOptions,
  io: BrandPackExportIO = browserIO,
): Effect.Effect<CompletedBrandPackExport, BrandPackDownloadError | BrandPackPreparationError> {
  const checkpoint = Effect.suspend(() => (options.signal?.aborted ? Effect.interrupt : Effect.void));
  const download = (blob: Blob, filename: string) =>
    checkpoint.pipe(
      Effect.andThen(
        Effect.try({
          try: () => io.download(blob, filename),
          catch: (cause) => new BrandPackDownloadError(filename, cause),
        }),
      ),
    );
  return Effect.gen(function* () {
    const items = yield* Effect.try({
      try: () => createBrandPackConfigs(base, kit, options.formatIds ?? kit.formats),
      catch: (cause) => new BrandPackPreparationError(cause),
    });
    let completed = 0;
    const rendered = yield* Effect.forEach(
      items,
      (item) =>
        Effect.gen(function* () {
          yield* checkpoint;
          const svg = yield* Effect.try({
            try: () => renderBrandPackSvg(item.config, kit, options.logoPlacement),
            catch: (cause) => new BrandPackRenderError(item.formatId, 'svg', cause),
          });
          const blob = yield* io.rasterize(svg, item);
          const bytes = yield* Effect.tryPromise({
            try: () => blob.arrayBuffer().then((buffer) => new Uint8Array(buffer)),
            catch: (cause) => new BrandPackRenderError(item.formatId, 'bytes', cause),
          });
          return { name: item.filename, bytes };
        }).pipe(
          Effect.result,
          Effect.tap(() =>
            Effect.sync(() => {
              completed += 1;
              if (!options.signal?.aborted) options.onProgress?.(completed, items.length, item.label);
            }),
          ),
        ),
      { concurrency: 2 },
    );
    yield* checkpoint;
    const errors = rendered.flatMap((result) => (Result.isFailure(result) ? [result.failure] : []));
    const entries = rendered.flatMap((result) => (Result.isSuccess(result) ? [result.success] : []));
    const failed = errors.map((error) => error.formatId);
    const manifest = createBrandPackManifest(base, kit, items, {
      failed,
      logoPlacement: options.logoPlacement,
      exportedFilenames: new Set(entries.map((entry) => entry.name)),
    });
    const result: CompletedBrandPackExport = {
      status: 'completed',
      exported: entries.length,
      failed,
      errors,
      manifest,
      delivery: 'none',
    };
    if (entries.length === 0) return result;
    if (options.downloadManifest !== false) {
      entries.push({
        name: brandPackManifestFilename(kit, base.seed),
        bytes: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
      });
    }
    const archive = yield* Effect.result(
      Effect.try({ try: () => io.archive(entries), catch: (cause) => new BrandPackArchiveError(cause) }),
    );
    if (Result.isSuccess(archive)) {
      yield* download(archive.success, brandPackZipFilename(kit, base.seed));
      return { ...result, delivery: 'zip' };
    }
    for (const entry of entries) {
      const type = entry.name.endsWith('.json') ? 'application/json' : 'image/png';
      yield* download(new Blob([entry.bytes.slice().buffer], { type }), entry.name);
    }
    return { ...result, delivery: 'files', archiveError: archive.failure };
  });
}

export async function runBrandPackExport(
  base: GeneratorConfig,
  kit: BrandKit,
  options: BrandPackExportOptions,
  io: BrandPackExportIO = browserIO,
): Promise<BrandPackExportResult> {
  try {
    const result = await Effect.runPromise(Effect.result(createBrandPackExport(base, kit, options, io)), {
      signal: options.signal,
    });
    return Result.isFailure(result) ? { status: 'failed', error: result.failure } : result.success;
  } catch (cause) {
    return options.signal?.aborted
      ? { status: 'cancelled' }
      : { status: 'failed', error: new BrandPackPreparationError(cause) };
  }
}
