# Dependency upgrade — October 2026

> Update, December 2026: after a period on the stable 7.0.2, the project uses the stable TypeScript **7.1.2**. The 7.1 beta notes below are historical.

The direct npm dependencies already tracked in Git were checked against the registry on 23 October 2026. Runtime dependencies and development tools now use their latest stable releases, except TypeScript, which follows the requested 7.1 release line. `@phosphor-icons/core` was already current at 2.1.1. Pre-existing uncommitted pixel-motion work, its smoke-test additions and the new Mediabunny dependency are excluded from the dependency-only commit.

## TypeScript 7.1

The registry currently publishes 7.0.2 as `latest` and **7.1.0-beta** as `beta`. The project pins `7.1.0-beta` rather than following the moving `beta` or nightly tags. The [official 7.1 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/) describes the native compiler, stable ES2026 library declarations, import attributes in ambient modules, source-phase imports, and compiler API entry points.

The existing `tsc -b` command already uses the native compiler, so build and CI both benefit without an additional compiler package. The imported `BrandKit` data type now has a distinct local name, `BrandKitData`, to resolve a diagnostic where the type import collided with the component's value name under the new compiler.

## Applied: native base64 encoding for animated SVG

`src/renderers/animation/animated-svg.ts` embeds every exported frame as base64 SVG bytes. It now calls `bytesToBase64` in `src/utils/base64.ts`, which uses `Uint8Array.toBase64()` when the runtime provides it. This avoids constructing an intermediate binary string for each frame on supported browsers.

Only `ES2026.TypedArrays` was added to the app's `lib` configuration; the JavaScript target remains ES2023. Library declarations do not install runtime methods. The encoder checks availability and retains the existing chunked `btoa` implementation for older browsers. Tests cover native dispatch, empty data, Unicode, and large payloads with and without the native method. The SVG data URL format remains the same.

## Other relevant locations

| Feature                                  | Location                                                                   | Assessment                                                                                                                                                                                                                                                              |
| ---------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Uint8Array.fromBase64()` / `toBase64()` | `src/templates/url-share.ts`                                               | Useful for a future UTF-8 share format. The current payload is base64 of percent-encoded JSON; replacing it directly would break existing links. Keep this format until a versioned decoder is introduced.                                                              |
| `Map.getOrInsertComputed()`              | `src/app/VariantComparator.tsx`, `ComparisonGrid` scene cache              | Can replace the current `get` / `generateScene` / `set` sequence. The existing code is small and portable; adoption should follow the browser support policy or include a tested fallback.                                                                              |
| Import attributes in ambient modules     | `scripts/copy-lucide-icons.mjs`, generated `src/assets/lucide-groups/*.ts` | Typed `with { type: 'text' }` imports could describe SVG source imports when the asset pipeline supports that behavior. Keep working Vite `?raw` imports until bundler and test-runner support is validated. A TypeScript declaration alone does not implement loading. |
| Source-phase WebAssembly imports         | Video/export pipeline                                                      | No application-owned WASM module is currently imported. This becomes useful if an encoder or renderer is moved into an application-owned WASM module.                                                                                                                   |
| Content mappers and compiler API         | Tooling                                                                    | The app uses regular TS/TSX and does not embed the compiler. No custom mapper or compiler client is needed for this migration.                                                                                                                                          |

## Compatibility

React and React DOM move together to 19.3.1; Base UI to 1.9.0; StyleX to 0.19.1. Development tooling includes Vite 8.3.5, Vitest 5.0.5, Playwright 1.64.1, Oxlint 1.89.0, dprint 0.64.3 and Lucide Static 1.61.0, with current Node/React type packages.

The supported Node engine range now matches Vite/Vitest: `^22.12.0 || ^24.0.0 || >=26.0.0`. The [Vitest 5 migration guide](https://vitest.dev/guide/migration/) was checked, including the new mock-history clearing default and top-level hoisted-mock requirement. The suite uses its existing test configuration.

The formatter plugins also move to JSON 0.25.2, Markdown 0.28.0 and Oxc 0.47.0. JSON and Markdown precede Oxc because the new Oxc plugin also handles these formats. Formatting-only changes follow the upgraded plugins.

Oxlint 1.89 adds React compiler diagnostics. Local, explained exceptions preserve intentional synchronization with palette/icon registries, seed-history recording and explicit cache/SVG-mount invalidation. The purity diagnostic on the journey click callback is a false positive: it does not run during render. The cell-editing test helper now lives at module scope. No lint rule is disabled globally.

## Validation

The isolated dependency-only commit snapshot passes a clean `npm ci`, production build, 350 tests across 61 files, lint, formatting and `npm run lint:all`. Its dependency audit reports zero vulnerabilities. This snapshot contains none of the pre-existing uncommitted application changes.

Before commit isolation, the complete working tree (including existing pixel-motion work) was validated as follows:

- `npm run check`: build, 375 tests across 65 files, lint and formatting all pass.
- `npm run lint:all`: passes with no warnings.
- Node 22.23.4: forced TypeScript build and 9 focused base64/animated-export tests pass.
- Playwright production preview through Portly: 79 of 80 desktop/tablet/mobile scenarios passed initially. The remaining scenario used an ambiguous global `Back to Create` selector in Palettes; it now targets the main editor's button and passes on a focused rerun.
- React Doctor: 93/100 before and after compatibility adjustments, with no findings in the changed scope.
- `npm audit`: zero vulnerabilities. `npm outdated` reports only TypeScript because the explicitly requested 7.1 beta is newer than the stable 7.0 release line.
