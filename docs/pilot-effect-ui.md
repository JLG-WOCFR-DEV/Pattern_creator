# Pilot: Effect UI export queue island (2026-12-01)

Branch `pilot/effect-ui`. One isolated view, the **export queue**, is written with
[Effect UI](https://github.com/Effect-TS/ui) and mounted inside the React app.
Off by default: open the app with `?exportQueue` (or set
`localStorage['pattern-creator:export-queue'] = '1'`), then use **Add to queue**
in the Export popover (PNG, WebP, WebM, MP4).

## Pinned snapshot

Effect UI is not on npm. Both packages come from pkg.pr.new, pinned to commit
`9a74c82` of `Effect-TS/ui` (`main` on 2026-12-01, full SHA
`9a74c8278e18ceea2ef0aa153d1b78fb69a8694a`):

- `@effect/ui@https://pkg.pr.new/Effect-TS/ui/@effect/ui@9a74c82`
- `@effect/ui-kit@https://pkg.pr.new/Effect-TS/ui/@effect/ui-kit@9a74c82`

Their peer is `effect ^4.1.4`; npm dedupes to the app's `effect@4.1.7`.

## Layout

| File                                      | Role                                                                                                                                                     |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/export-queue/model.ts`               | Schemas, messages, events, pure FIFO scheduler (1 job at a time)                                                                                         |
| `src/export-queue/services.ts`            | `JobSnapshots`, `ExportPipeline` (adapter over `createStudioRasterExport` and the shared video renderer), `RunExport` stream Command, `ReleaseSnapshots` |
| `src/export-queue/ExportQueue.ts`         | The component: `update` + `view` (ui-kit `Progress`)                                                                                                     |
| `src/export-queue/styles.ts`              | StyleX styles resolved to class strings for Effect UI's builder                                                                                          |
| `src/export-queue/mount.ts`               | `mountExportQueue(host)` → `{ enqueue, dispose }`                                                                                                        |
| `src/app/ExportQueueIsland.tsx`           | React host: lazy import, mount in effect, dispose in cleanup                                                                                             |
| `src/renderers/animation/render-video.ts` | Video render extracted from `useVideoExport`, now shared by both                                                                                         |

Cancellation is fiber interruption (`Command.interrupt(RunExport, { id })`);
the video encoders get the `AbortSignal` from `Effect.tryPromise`.

## Checks

- `npm run check` (includes 16 island tests: Story tests of `update`, job-stream tests).
- Browser: `npm run build && node scripts/export-queue-island-check.mjs` — headless
  Chrome, `dist/` served by request interception (no server process), CPU
  throttling to cancel a running job deterministically.
