# Brand Kit export — Effect pilot

Brand Kit PNG/ZIP export uses Effect 4.0.6 behind its existing Promise-based browser entry point, `exportBrandPackPngs`.

The runtime and browser adapters are dynamically imported on the first pack export. React keeps ownership of the controls and status text; there is no application-wide Effect runtime or state migration.

## Behavior

- Each export snapshots the scene, kit, formats and logo placement before loading the exporter. Editing the kit while rendering does not alter the pack in progress.
- `Effect.forEach` allows at most two format renders to be active in a pack export. ZIP entries retain the selected format order even when renders finish out of order.
- `Effect.acquireUseRelease` clears the image source and resets canvas dimensions after success, failure or interruption.
- The Promise API accepts `signal?: AbortSignal`. Cancellation interrupts active Effects, discards queued formats and prevents subsequent archive/download steps. Cancellation while the lazy module is loading returns immediately; the eventual module resolution cannot start the cancelled export.
- The same button becomes **Cancel brand pack export** while a job is active. Its DOM identity is retained for keyboard focus. Leaving Brand mode cancels its export.
- Successful PNGs can still be exported when another format fails. The sidecar lists only successful PNGs and records failed format labels. An all-failed pack produces no download.
- ZIP construction failure retains the existing sequential PNG/JSON fallback. A download error is reported instead of retrying that download and potentially producing duplicates. Files already handed to the browser cannot be recalled by cancellation.

## Typed results and errors

The Promise resolves to one of three statuses:

- `completed`: PNG count, failed format labels, typed render errors, sidecar manifest and delivery method (`zip`, `files` or `none`). A successful fallback includes its typed archive error.
- `cancelled`: the job was interrupted by its caller.
- `failed`: a typed preparation or download error.

`BrandPackRenderError` retains the format and failing stage (`svg`, `image`, `canvas`, `png` or `bytes`) plus its original cause. `BrandPackArchiveError`, `BrandPackDownloadError` and `BrandPackPreparationError` distinguish packaging, delivery and preparation problems. Expected per-format failures are collected through `Effect.result`; they do not cancel other formats.

## Bundle and validation

The production build was compared with the preceding dependency-update commit. Initial entry/preload JavaScript totals 758,100 bytes (234,813 bytes gzipped), versus 758,263 (234,500 gzipped) before the pilot. The export module is a separate 35.33 kB chunk (12.61 kB gzipped), requested only on export.

The isolated commit snapshot passes build, 366 unit tests, lint, strict lint and formatting. The 16 new unit tests cover concurrency, stable order, partial and total failure, cancellation, cleanup, ZIP fallback and typed download errors. Browser tests exercise actual downloads, deferred module loading, cancellation/restart, document snapshots, leaving Brand mode, keyboard focus and mobile light/dark controls. Node 22 also runs the type checker and focused tests.
