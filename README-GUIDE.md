# Pattern Creator

Pattern Creator is a deterministic studio for building reusable SVG compositions from a seed, a palette, a format, and a controlled set of patterns. It combines fast generation with editable art direction, variant comparison, seamless tiles, animated exports, and local brand kits.

![Pattern Creator desktop workspace](docs/readme/01-apercu.webp)

## Product principles

- The generated artwork stays visually dominant; controls remain a quiet 360 px inspector.
- A first result requires only choosing a visual look and pressing **Generate**; palette and density remain optional refinements.
- The same seed and configuration reproduce the same scene.
- Advanced grid, typography, depth, motion, and layer controls remain available without crowding the first viewport.
- The interface follows a neutral Base UI / shadcn-like language in light and dark themes.

See [PRODUCT.md](PRODUCT.md) for product truth and [DESIGN.md](DESIGN.md) for the implemented interface contract.

## Capabilities

- Deterministic scene generation, undo/redo, local templates, saved creations, and shareable URLs (`?view=1` preview).
- Twelve looks with atmosphere, background materials, frame masks, per-layer opacity/blend and a suggested palette. A blank profile opens on Dawn in colour; **Keep current palette** (a local preference, off by default) keeps your palette while switching looks.
- Remix + recent seeds, Variation Lab batch PNG, look pack import/export/copy.
- Four-way variant comparison from one art direction: seeds, compositions, motion, or both.
- Five compositions: even spread, clusters, focal motif, bands and density fade.
- Lazy-loaded Phosphor, Lucide, custom, and animated icon catalogs (Base UI filters).
- Static SVG, PNG/WebP at 1× or 2×, browser-print PDF, editable project JSON, and share-link exports.
- Seamless mode (`gutter` or `wrap`) with a 3×3 repeat preview, SVG/PNG/WebP tile exports, and a ready-to-copy CSS background rule.
- Deterministic animated SVG export, browser-recorded WebM, and 1080p / 30 fps H.264 MP4.
- Continuous loops (drift, breathe, rotate, parallax, tile cycle) alongside the entrance reveal.
- Pixel Motion: start from one of four examples or draw pixel groups on the grid, compose up to 64 states with hold, transition, easing and stagger, let colors fade or cut between states, then play, scrub or export the sequence.
- Local Brand Kits with semantic locks, SVG logo corner marks on pack PNG, multi-format pack + sidecar manifest, WCAG checks, and color-vision approximations.

## Creation workflow

A permanent **Generate / Save / Saved / Export** bar remains accessible in every mode. A crash shows a recovery screen (reload, download the project from the last valid draft, restore the recovery copy) and a failing panel never takes the canvas or the draft with it. When two tabs edit the same draft, the second one is warned and nothing is overwritten until you choose. Looks display actual thumbnails, cached and re-rendered only when the image changes; the six extra looks render when **All 12 looks** opens. Palette and Brand editing keep a preview visible; mobile palette choices scroll horizontally. All animation lives in the **Motion** mode: a transport docked under the canvas (play, back to start, a slider in seconds, repeat, video export) and an inspector with three blocks, Entrance, Loop and Pixel sequence. The transport's duration is the exported duration. Create keeps one Motion line with Play and Edit motion. No control is drawn over the canvas.

- **Project file:** export `.pattern.json` with settings, palette and imported motifs, then use **Open project file…** to continue elsewhere. The preview logo is optional and included only by checking its export option; it remains a session preview after import. Invalid imports leave the current creation untouched. A previous valid local document is kept for automatic recovery.
- **Keep when generating:** lock format, palette, motif selection, composition or placement. Placement retains motif and text rectangles, so it implies the current format and composition. Generate and Compare respect these locks.
- **Edit cells:** select a motif directly or by row/column, replace it, rotate it, or pin it across generations. Undo/redo, project files, saved creations and share links retain these edits. A pinned cell remains inside the grid even when the format varies.
- **Composition:** choose Even, Clusters, Focal, Bands or Fade in Craft, or open **Compare › Composition** to see the current look in the last four side by side. Documents without a composition keep the original even spread.
- **Variation Lab:** star, rename, search and reopen variants from persistent history. Check the desired variants to export only that selection as PNGs. The last 40 variants are kept automatically; starred, renamed and selected ones never leave on their own. **Clear unstarred** removes the others, with Undo.
- **Preview context:** assess the artwork behind an editable hero headline, in a square social post or as a repeating background. These views and Flat preview leave the document and downloads unchanged.

Saved creations have no artificial item cap. A creation stores its document and a thumbnail, not its SVG, which is rendered again on demand; Saved shows how much browser storage is used. Browser storage capacity still applies; failed writes report an error and preserve existing data. Project files are the portable backup. Built-in icon packs must remain available with the app; imported icons are embedded.

## Requirements and setup

Node.js **22.12+**, **24.x**, or **26+** is required (Vite 8 and Vitest 5; odd-numbered 23.x/25.x releases are unsupported). Node 24 is the reference environment used for the release candidate; the Mac mini may run 26.x.

Type checking uses **TypeScript 7.0.2**; its native compiler runs through the existing `tsc -b` build command. See [the dependency upgrade notes](docs/dependency-upgrade-2026-10.md).

```bash
npm ci
portly status --json
# Reuse a healthy server, or create a managed temporary session:
portly temp 'npm run dev -- --host 127.0.0.1 --port 3008 --strictPort' --name 'Pattern studio' --port 3008 --timeout 1h
```

The development server is Vite. Agents working in this repository must manage persistent servers through Portly as required by `AGENTS.md`.

## Commands

| Command                  | Purpose                                                               |
| ------------------------ | --------------------------------------------------------------------- |
| `npm run dev`            | Start the Vite development server                                     |
| `npm run build`          | Type-check and build `dist/`                                          |
| `npm test`               | Run the Vitest suite once                                             |
| `npm run lint`           | Run Oxlint diagnostics                                                |
| `npm run lint:all`       | Zero-warning release gate for correctness and suspicious-code rules   |
| `npm run lint:advisory`  | Non-blocking pedantic, complexity, and performance suggestions        |
| `npm run format:check`   | Verify Oxfmt formatting                                               |
| `npm run check`          | Build, test, lint, and format-check                                   |
| `npm run smoke`          | Whole unit suite (every `src/__tests__/*.test.ts`, never a hand list) |
| `npm run smoke:e2e`      | Production-bundle Playwright smoke at desktop/1920/tablet/mobile      |
| `npm run smoke:engines`  | Creation journey on Chromium, WebKit and Firefox                      |
| `npm run matrix:v1.2`    | H.1 visual matrix PNGs → `output/playwright/v1.2/`                    |
| `npm run smoke:all`      | Unit smoke + Playwright e2e                                           |
| `npm run screenshots`    | R5.2 canvas pixel gate (not part of smoke:e2e)                        |
| `npm run check:release`  | Full check + smoke:all (release gate)                                 |
| `npm run local-ci`       | Nightly gate: check + smoke:all → `output/local-ci/`                  |
| `npm run prepare-assets` | Regenerate local Phosphor and lazy Lucide assets                      |

Do not remove `lucide-static`: the asset preparation pipeline reads it directly. Its version is pinned on purpose. Creations refer to Lucide icons by name, so a release that redraws icons changes existing creations (1.97.0 redraws 556 of the 2,465 icons).

## Keyboard shortcuts

Shortcuts work in Create and Motion and are ignored while an input, button, link, slider, or editable element has focus.

| Shortcut                      | Action                          |
| ----------------------------- | ------------------------------- |
| `Space`                       | Play or pause the preview       |
| `M`                           | Open the Motion mode            |
| `R`                           | Generate a random seed          |
| `G`                           | Regenerate the current seed     |
| `P`                           | Cycle the palette               |
| `E`                           | Export SVG                      |
| `C`                           | Open the pattern catalog        |
| `V`                           | Open saved creations            |
| `1`, `2`, `3`, `4` / `B`      | Create, Assets, Palettes, Brand |
| `Ctrl/Cmd+Z`                  | Undo                            |
| `Ctrl/Cmd+Y` or `Cmd+Shift+Z` | Redo                            |

`prefers-reduced-motion` keeps preview playback and the slideshow stopped; the transport slider still scrubs frames. Explicit animated exports remain unchanged.

## Export behavior

Static SVG and seamless assets use the exact current scene. The export panel shows the exact raster dimensions and offers 1× or 2× PNG/WebP. PDF opens the browser print flow. Chrome, Safari and Firefox are supported. A format the browser cannot encode is disabled with an explanation; Safari has no WebP encoder, so use PNG there. Shared URLs contain the normalized creation, including its palette and imported motifs. Logos remain outside share URLs. Opening a shared preview preserves the recipient’s local draft until they choose Open in editor.

Animated SVG embeds up to 31 deterministic frame snapshots. WebM requires `MediaRecorder`, `canvas.captureStream`, and a supported VP9, VP8, or generic WebM MIME type. It records in real time at up to 24 logical fps and 121 snapshots, so keep the tab active. Animated SVG is the portable fallback. GIF is intentionally not included.

MP4 loads its encoder only when exported and renders 1920 × 1080 H.264 at a constant 30 fps through WebCodecs, frame by frame, so it does not depend on real-time recording. An active Pixel Motion sequence uses its own clock; any other animation uses the entrance or loop timeline. The export panel shows the video duration. Pixel sequences longer than 2 minutes are refused with a message, since schema limits allow sequences of about an hour.

Brand Kit can download a versioned JSON format-series manifest (logo source excluded) and export a ZIP of multi-format PNGs plus that sidecar. The sidecar lists filenames, canvas dimensions (and 2× raster scale), seed, palette id, semantic colors, and whether a logo mark was applied. When a kit has a sanitized SVG logo, the mark previews on the live canvas for the session and is stamped bottom-right on pack PNGs. Logo SVG is never embedded in share URLs or manifests.

## Configuration and migrations

Generator data is wrapped as `{ version, config }`. The current schema is version 11 (Pixel Motion groups and states, on top of version 10's embedded resources, generation locks and cell edits, including locked text placements). Version 8 hashes and `pattern-creator-config:v8` localStorage still load. Reads accept legacy unwrapped data and older version wrappers, merge missing fields from defaults, clamp unsafe numeric values, upgrade known-slow factory motion timings, reject future schemas, and discard malformed branches. Share URLs support an optional `?view=1` chrome-free preview and omit default-equal fields.

Pixel Motion documents follow one contract in `src/generator/pixel-motion-limits.ts`: at most 64 states, 256 groups and 1024 cells per group, offsets within ±31 columns and ±19 rows, Hold 0–30000 ms and Transition 50–30000 ms. The editor refuses edits beyond these limits, so anything it accepts survives save, reload and project export/import unchanged. `colorTransition` (`fade` or `cut`) is optional: sequences written before 1.6.0 do not have it and cut.

Brand Kits use a separate local version-1 store. Imported SVG logos are limited to 50 KB, sanitized on import and reload, omitted from shared URLs and manifests, previewed on the live canvas for the session, and stamped as a corner mark on brand pack rasters.

## Architecture

```text
src/app/                 React workspace, panels, modes, export actions
src/generator/           deterministic scene model and generation
src/renderers/svg/       static SVG and seamless rendering
src/renderers/animation/ deterministic timeline, animated SVG, WebM recording, MP4 encoding
src/renderers/motion/    continuous loops, tile cycle, pixel sequence evaluation
src/brand-kit/           roles, persistence, SVG safety, formats, accessibility
src/patterns/            pattern definitions and previews
src/palettes/            built-in and custom palette management
src/templates/           schema, persistence, URLs, templates, gallery
src/assets/              generated/lazy icon manifests and groups
src/styles/              StyleX tokens and component/workspace styles
src/__tests__/           generator, migration, export, and product-unit tests
```

React and Base UI own behavior and accessibility primitives. StyleX owns tokens and component styling. SVG renderers are pure enough to be exercised without a browser; browser-only recording and clipboard/download behavior stays at the export boundary.

## Third-party icon packs

- [Phosphor Icons](https://phosphoricons.com/) — MIT.
- [Lucide](https://lucide.dev/) — ISC.
- [Its Hover](https://github.com/itshover/itshover) animated icon snapshot — Apache-2.0.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Pattern Creator is released under the [MIT License](LICENSE).

## Release procedure

1. Run `npm ci` from a clean dependency install.
2. Run `npm audit`, then `npm run check:release` (or `npm run local-ci`). Point `PLAYWRIGHT_BASE_URL` at a Portly-managed production preview.
3. Run `npm run matrix:v1.2` and review `output/playwright/v1.2/index.html` (Create/Dawn default, Sunset, Seamless wrap, Variation Lab, Brand Kit × light/dark desktop, plus 768 preview, 390 controls, and canvas crops).
4. Rebuild `dist/` and smoke-test keyboard focus and reduced motion.
5. Verify cold-load catalog chunks, static/seamless/animated exports, share URL reload, and Brand Kit local persistence.
6. Confirm `CHANGELOG.md`, package version, icon notices, and browser-specific WebM limitations.

### Playwright e2e notes

- On macOS, start or reuse a healthy Portly-managed development or preview server and pass `PLAYWRIGHT_BASE_URL` to Playwright. Tests never start a local server themselves.
- Base URL defaults to `http://127.0.0.1:3004`. Override with `PLAYWRIGHT_BASE_URL`.
- The `engine-chromium`, `engine-webkit` and `engine-firefox` projects run the creation journey (`e2e/browsers.spec.ts`) on the three engines; `npm run smoke:engines` runs only those. Install the engines once with `npx playwright install webkit firefox`. Playwright's WebKit does not ship every Safari codec, so check video exports in Safari itself before a release.
- Uses system Chrome by default (`PLAYWRIGHT_CHANNEL=chrome`). For bundled Chromium: `npx playwright install chromium` then `PLAYWRIGHT_CHANNEL=`.
- Projects: `desktop`, `desktop-1920`, `tablet-768`, `mobile-390`, `screenshots` (R5.2 pixel gate; `npm run screenshots`), `visual-matrix` (H.1; opt-in via `npm run matrix:v1.2`). Baselines live in `e2e/__screenshots__/`. Refresh on the Mac mini with `npx playwright test --project=screenshots --update-snapshots`. `LOCAL_CI_SCREENSHOTS=1 npm run local-ci` includes them (off by default).
- Coverage: boot, Motion mode (keyboard, transport duration, reduced motion), no control over the canvas at 390/768/1280/1920 in both themes, animated-icon timing, slideshow scrub, Variation Lab + choose variant, theme, Generate, undo/redo, share URL, modes, reduced motion, keyboard seed, catalog, gallery save/load/delete/undo, seamless CSS+SVG, clipboard Copy SVG, SVG/PNG/project JSON/Animated SVG/WebM/MP4 downloads and PDF print view, Pixel Motion drawing, grouping, states, limits, playback and MP4 decoding, portable resource round trips, invalid imports, recovery, cell editing and locks, favorite history, preview contexts, mobile/tablet navigation and overflow.

## Local quality gate (Mac mini)

The reference quality gate is local. There is no GitHub Actions workflow (the former `.github/workflows/ci.yml` was removed in December 2026) and Actions is disabled on the repository, so nothing runs on push or pull request. Run `npm run check` (or `npm run local-ci`) before pushing; the Mac mini is also the reference machine for screenshot baselines.

| Mechanism             | What it runs                                            | When                                   |
| --------------------- | ------------------------------------------------------- | -------------------------------------- |
| `npm run check`       | build + unit tests + oxlint + oxfmt                     | Pre-push (optional hook)               |
| `npm run smoke:all`   | Unit suite + Playwright desktop/1920/768/390            | After check, or via local-ci           |
| `scripts/local-ci.sh` | check then smoke:all; writes `output/local-ci/<stamp>/` | Nightly launchd, or `npm run local-ci` |

**Pre-push (human, once per clone):** do not let an agent set this.

```bash
git config core.hooksPath .githooks
```

The hook runs `npm run check` only (no Playwright).

**Nightly launchd (human, Mac mini only):** the repo ships a template; it is **not** loaded automatically.

```bash
# 1. Edit WorkingDirectory + ProgramArguments in a copy of scripts/local-ci.plist
#    (replace /ABSOLUTE/PATH/TO/Pattern_creator).
cp scripts/local-ci.plist ~/Library/LaunchAgents/com.pattern-creator.local-ci.plist
launchctl load ~/Library/LaunchAgents/com.pattern-creator.local-ci.plist
```

Schedule: 03:30 local time. Reports: `output/local-ci/`. Node must be on PATH for `bash -lc`.

The current release is `1.6.0`.
