# Pattern Creator

Pattern Creator is a deterministic studio for building reusable SVG compositions from a seed, a palette, a format, and a controlled set of patterns. It combines fast generation with editable art direction, variant comparison, seamless tiles, animated exports, and local brand kits.

![Pattern Creator desktop workspace](output/playwright/neutral-desktop-spaced.png)

## Product principles

- The generated artwork stays visually dominant; controls remain a quiet 360 px inspector.
- A first result requires only a palette, a density, and **Generate**.
- The same seed and configuration reproduce the same scene.
- Advanced grid, typography, depth, motion, and layer controls remain available without crowding the first viewport.
- The interface follows a neutral Base UI / shadcn-like language in light and dark themes.

See [PRODUCT.md](PRODUCT.md) for product truth and [DESIGN.md](DESIGN.md) for the implemented interface contract.

## Capabilities

- Deterministic scene generation, undo/redo, local templates, saved snapshots, and shareable URLs (`?view=1` preview).
- Twelve looks with atmosphere, background materials, frame masks, and per-layer opacity/blend.
- Remix + recent seeds, Variation Lab batch PNG, look pack import/export/copy.
- Four-way variant comparison from one art direction.
- Lazy-loaded Phosphor, Lucide, custom, and animated icon catalogs (Base UI filters).
- Static SVG, PNG, browser-print PDF, scene JSON, and share-link exports.
- Seamless mode (`gutter` or `wrap`) with a 3×3 repeat preview, SVG/PNG/WebP tile exports, and a ready-to-copy CSS background rule.
- Deterministic animated SVG export and browser-recorded WebM.
- Local Brand Kits with semantic locks, SVG logo corner marks on pack PNG, multi-format pack + sidecar manifest, WCAG checks, and color-vision approximations.

## Requirements and setup

Node.js **22.12+** is required (Vite 8). Node 24 is the reference environment used for the release candidate; the Mac mini may run 26.x.

```bash
npm ci
npm run dev
```

The development server is Vite. Agents working in this repository must manage persistent servers through Portly as required by `AGENTS.md`.

## Commands

| Command                  | Purpose                                                                        |
| ------------------------ | ------------------------------------------------------------------------------ |
| `npm run dev`            | Start the Vite development server                                              |
| `npm run build`          | Type-check and build `dist/`                                                   |
| `npm test`               | Run the Vitest suite once                                                      |
| `npm run lint`           | Run Oxlint diagnostics                                                         |
| `npm run format:check`   | Verify dprint formatting                                                       |
| `npm run check`          | Build, test, lint, and format-check                                            |
| `npm run smoke`          | Fast unit invariants (53 files: motion, export, schema, generator, lazy packs) |
| `npm run smoke:e2e`      | Playwright browser smoke (self-starts Vite if `:3004` is free)                 |
| `npm run matrix:v1.2`    | H.1 visual matrix PNGs → `output/playwright/v1.2/`                             |
| `npm run smoke:all`      | Unit smoke + Playwright e2e                                                    |
| `npm run screenshots`    | R5.2 canvas pixel gate (not part of smoke:e2e)                                 |
| `npm run check:release`  | Full check + smoke:all (release gate)                                          |
| `npm run local-ci`       | Nightly gate: check + smoke:all → `output/local-ci/`                           |
| `npm run prepare-assets` | Regenerate local Phosphor and lazy Lucide assets                               |

Do not remove `lucide-static`: the asset preparation pipeline reads it directly.

## Keyboard shortcuts

Shortcuts are ignored while an input, button, link, slider, or editable element has focus.

| Shortcut                      | Action                          |
| ----------------------------- | ------------------------------- |
| `Space`                       | Play or pause the preview       |
| `R`                           | Generate a random seed          |
| `G`                           | Regenerate the current seed     |
| `P`                           | Cycle the palette               |
| `E`                           | Export SVG                      |
| `C`                           | Open the pattern catalog        |
| `V`                           | Open saved snapshots            |
| `1`, `2`, `3`, `4` / `B`      | Create, Assets, Palettes, Brand |
| `Ctrl/Cmd+Z`                  | Undo                            |
| `Ctrl/Cmd+Y` or `Cmd+Shift+Z` | Redo                            |

`prefers-reduced-motion` disables automatic preview playback and slideshow motion. Explicit animated exports remain unchanged.

## Export behavior

Static SVG and seamless assets use the exact current scene. PNG and WebP are rendered at 2× logical dimensions. PDF opens the browser print flow. Shared URLs contain the normalized generator configuration, not local Brand Kit logos.

Animated SVG embeds up to 31 deterministic frame snapshots. WebM requires `MediaRecorder`, `canvas.captureStream`, and a supported VP9, VP8, or generic WebM MIME type. It records in real time at up to 24 logical fps and 121 snapshots, so keep the tab active. Animated SVG is the portable fallback. GIF is intentionally not included.

Brand Kit can download a versioned JSON format-series manifest (logo source excluded) and export a ZIP of multi-format PNGs plus that sidecar. The sidecar lists filenames, canvas dimensions (and 2× raster scale), seed, palette id, semantic colors, and whether a logo mark was applied. When a kit has a sanitized SVG logo, the mark previews on the live canvas for the session and is stamped bottom-right on pack PNGs. Logo SVG is never embedded in share URLs or manifests.

## Configuration and migrations

Generator data is wrapped as `{ version, config }`. The current schema is version 9 (`patternSet` pack + exclude + extra). Version 8 hashes and `pattern-creator-config:v8` localStorage still load. Reads accept legacy unwrapped data and older version wrappers, merge missing fields from defaults, clamp unsafe numeric values, upgrade known-slow factory motion timings, reject future schemas, and discard malformed branches. Share URLs support an optional `?view=1` chrome-free preview and omit default-equal fields.

Brand Kits use a separate local version-1 store. Imported SVG logos are limited to 50 KB, sanitized on import and reload, omitted from shared URLs and manifests, previewed on the live canvas for the session, and stamped as a corner mark on brand pack rasters.

## Architecture

```text
src/app/                 React workspace, panels, modes, export actions
src/generator/           deterministic scene model and generation
src/renderers/svg/       static SVG and seamless rendering
src/renderers/animation/ deterministic timeline, animated SVG, WebM recording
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
2. Run `npm audit`, then `npm run check:release` (or `npm run local-ci`). Playwright reuses Portly on `:3004` or starts an ephemeral Vite; override with `PLAYWRIGHT_BASE_URL`.
3. Run `npm run matrix:v1.2` and review `output/playwright/v1.2/index.html` (Create/Dawn default, Sunset, Seamless wrap, Variation Lab, Brand Kit × light/dark desktop, plus 768 preview, 390 controls, and canvas crops).
4. Rebuild `dist/` and smoke-test keyboard focus and reduced motion.
5. Verify cold-load catalog chunks, static/seamless/animated exports, share URL reload, and Brand Kit local persistence.
6. Confirm `CHANGELOG.md`, package version, icon notices, and browser-specific WebM limitations.

### Playwright e2e notes

- E2E is autonomous: `webServer` starts an ephemeral Vite on `127.0.0.1:3004` when nothing listens, and **reuses Portly** (or any healthy listener) when `:3004` is already up. Portly remains the way to run a persistent interactive server (`AGENTS.md`).
- Base URL defaults to `http://127.0.0.1:3004`. Override with `PLAYWRIGHT_BASE_URL`.
- Uses system Chrome by default (`PLAYWRIGHT_CHANNEL=chrome`). For bundled Chromium: `npx playwright install chromium` then `PLAYWRIGHT_CHANNEL=`.
- Projects: `desktop`, `tablet-768`, `mobile-390`, `screenshots` (R5.2 pixel gate; `npm run screenshots`), `visual-matrix` (H.1; opt-in via `npm run matrix:v1.2`). Baselines live in `e2e/__screenshots__/`. Refresh on the Mac mini with `npx playwright test --project=screenshots --update-snapshots`. `LOCAL_CI_SCREENSHOTS=1 npm run local-ci` includes them (off by default).
- Coverage: boot, animated-icon timing, slideshow scrub, Variation Lab + choose variant, theme, Generate, undo/redo, share URL, modes, reduced motion, keyboard seed, catalog, gallery save/load/delete/undo, seamless CSS+SVG, clipboard Copy SVG, SVG/PNG/JSON/Animated SVG downloads, mobile/tablet nav and overflow, visual matrix captures.

## Local quality gate (Mac mini)

Quality is **local only** — there is no GitHub Actions workflow (cost decision). The Mac mini (or any laptop) is the gate.

| Mechanism             | What it runs                                            | When                                   |
| --------------------- | ------------------------------------------------------- | -------------------------------------- |
| `npm run check`       | build + unit tests + oxlint + dprint                    | Pre-push (optional hook)               |
| `npm run smoke:all`   | 53 unit files + Playwright desktop/768/390              | After check, or via local-ci           |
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

The current release is `1.3.0`.
