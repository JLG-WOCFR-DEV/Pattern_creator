# Changelog

## Unreleased — improvement plan, 2026-11

- `npm run smoke` runs the whole unit suite instead of a hand-maintained list that had dropped 13 of the 71 test files.
- README, `PRODUCT.md` and `scripts/local-ci.sh` now agree: `.github/workflows/ci.yml` exists, GitHub Actions is disabled on the repository, and the local gate is the reference.
- Vitest workers start with `--no-experimental-webstorage`, which removes the Node `ExperimentalWarning: localStorage` noise from test runs.
- Looks come in colour: each look suggests a palette and the matching canvas background, applied in one undo step (Mono stays monochrome). Five neutral palettes were added for the promised moods: Pastel Morning (Dawn), Warm Dusk (Sunset), Fresh Mint (Mint), Ink on Paper (Paper) and Frosted Glass (Glass); Neon uses Night Race. Every new palette reaches WCAG AA for icons (3:1) and text (4.5:1).
- **Keep current palette** next to the looks keeps your palette while switching looks. It is a local preference, off by default, and separate from the Generate palette lock, which stays on by default. Look thumbnails follow it.
- A blank profile opens on Dawn with Pastel Morning. Drafts, shared links and project files from 1.3.0 reopen unchanged, covered by fixtures written by the 1.3.0 code. Imported look packs still keep the current palette.
- With the Generate palette lock off, variations now draw from 14 palettes, so a seed may land on a different palette than in 1.3.0; saved documents are unaffected.
- Look thumbnails re-render only when their image changes (seed, motifs, icon pack, text, cell edits, or the palette when it is kept). Motion and Craft sliders, Generate locks and, with the toggle off, palette changes no longer trigger any thumbnail work. Renders are cached (48 entries), run one at a time, and a request superseded before it starts is dropped; the previous image stays until the new one is ready. The six collapsed looks render only when **All 12 looks** opens, and reopening the grid is served from cache.
- Fixed: a look whose palette was already selected now still applies its matching canvas background.
- **Motion mode** (lot 5, requested on 11 November 2026): every animation setting now lives in one mode next to Create (`M`). A transport docked under the canvas drives both the classic animation and Pixel Motion: back to start, Play/Pause (`Space`), a slider read in seconds, Repeat and Export video. Its duration and frame clock are the exported ones. The inspector has three blocks with one vocabulary — Entrance (None or one of eight recipe cards, Intensity, Fill style, Timing), Loop (None, Drift, Breathe, Rotate, Parallax, Tile cycle) and Pixel sequence (the former floating editor, now inline) — plus a collapsed "Preview only — not exported" block for the seed-change preview and the slideshow. Create keeps one Motion line with Play motion and Edit motion; Appear, the Motion section and Advanced › Motion details are gone. Remix motion moved from Craft to Motion.
- The canvas is never empty without a reason: when nothing plays and the playhead was not placed by the user, it shows the placed composition. A continuous loop is previewed fully placed, as it is exported; 1.3.0 replayed the entrance inside every loop and showed an empty canvas at 0 %.
- No control is drawn over the artwork any more: the view options take their own row (a View menu under 480 px) and the canvas facts and undo/zoom dock sit below it. Box assertions cover 390, 768, 1280 and 1920 px in both themes.
- 1.3.0 animated documents (entrance, repeated entrance, two continuous loops, a Pixel sequence) export identically: fixtures written by the 1.3.0 code pin every 30 fps frame and the animated SVG.
- Error barriers (lot 3): a crash shows a recovery screen instead of a blank page, with Reload, Download project (from the last valid draft or its recovery copy) and Restore recovery copy (the current draft becomes the recovery copy). The Catalog, Saved creations, Assets, Palettes and Brand surfaces each have their own barrier: a failure there, including a chunk that fails to load, leaves the canvas and the draft untouched, and Try again really reloads the chunk.
- Two tabs no longer overwrite each other: when another tab saves a different draft, this tab says so and holds its own saves until you choose Load the other tab's version (one undo step brings yours back) or Keep this version (the other tab's draft becomes the recovery copy, and that tab is warned in turn). Saved creations, templates, brand kits, custom palettes and variant history reload when another tab changes them; the custom palette cache no longer writes a stale list back.
- Saving a draft identical to the stored one no longer rotates the recovery copy, so a reload after Restore recovery copy keeps the version it replaced.

## Unreleased — Pixel Motion, 2026-10/11

- Added Pixel Motion: grid authoring of pixel groups, state sequences with hold, transition, easing and stagger, playback and scrubbing, project and draft persistence (schema 11), and 1080p / 30 fps H.264 MP4 export of the sequence.
- Added the Tile cycle continuous loop.
- Fixed classic MP4 export, which an early Pixel Motion build had restricted to pixel sequences.
- The editor now refuses states, moves, groups and timings that the project schema would truncate or clamp, so every accepted edit survives reload and import. Off-grid pixel coordinates keep a steady pace past the positive edge.
- Pixel MP4 exports show their duration and stop at 2 minutes with an actionable message.
- Pixel Motion browser-test outputs are ignored by Git, and the roadmap test no longer overwrites its committed capture.

## Unreleased — audit roadmap, 2026-09-05

- Added a permanent creation bar, real look/saved thumbnails, stable export settings with dimensions and 1×/2× raster scale, live Palette/Brand previews and a compact mobile palette strip.
- Added self-contained project files, explicit optional logo inclusion, atomic imports, previous-document recovery, and faithful palette/motif resources in saved creations and shared links. Removed automatic eviction of the oldest creation at 25 saves.
- Added generation locks, persistent variant favorites/names/search/selected PNG export, and per-cell replacement/rotation/pinning with undo/redo and project/share persistence.
- Added hero, social and repeating-background context previews. Flat preview now affects display only and survives editing-mode switches.
- Fixed malformed nested look imports, partial hex/name input, mutable palette references, truncated SVG thumbnails, active-tab hover contrast and mobile anchor offsets. Shared preview entry no longer overwrites the recipient’s draft.
- Simplified entrance/continuous animation controls and improved keyboard access to palettes and editable SVG cells. Local browser-test servers are managed exclusively through Portly; disposable Linux CI fixtures remain automated.
- Validation evidence and accepted scope: `ROADMAP_IA_EFFORT.md`, `output/roadmap-2026-09-05/`.

## Unreleased

### Added

- Sticky Create header keeps the journey in view: **Look → Generate → Export · Craft · Motion · More**. The current block is marked; jumping to More stays on More instead of snapping back to Motion. **Create › Palettes** (or Assets / Brand / Compare) is the crumb elsewhere. Preview Play sits with Motion; Patterns / Saved move to the end so they no longer split the recipe.
- Create shows six featured looks (Hero, Tile, Dawn, Neon, Sunset, Paper). **All 12 looks** reveals the rest.
- Create splits **Pack** (Still / Live icons) from **Appear** (Instant / Stagger). Instant places the grid at once; Stagger still uses the Motion reveal recipe. Looks keep the user's Appear choice.
- Gradient overlay uses a Figma-style ramp: drag stops on the bar, click to add a color, + / − to add or remove (2–6 stops).

### Fixed

- Native color pickers no longer receive 8-digit look shadow hex (`#00000026`), which spammed console warnings on every Play frame.
- Starter templates no longer share one `Date.now()` id, so Advanced Templates stops warning about duplicate React keys.
- Shared configurations, imported icons, stored gallery SVGs, custom palette colors, and renderer attributes are validated or escaped before SVG injection; a restrictive CSP adds a second boundary.
- Canvas dimensions are authoritative across generation, persistence, share links, and every export; non-uniform grid and manual text fields survive round trips.
- Custom palettes regenerate the live scene, imported icon deletion updates the runtime registry, and exports regenerate from the latest committed configuration.
- Pattern bulk toggles and uniform-grid changes use one history/persistence commit instead of hundreds of intermediate writes.
- Compare focus, look roving focus, gradient sliders, Palette Editor labels, SVG import controls, 200% zoom panning, mobile target sizes, and 1280px palette overflow are corrected.
- Gallery and Catalog lazy chunks stay unloaded until opened; animation playback no longer drives the entire Create sidebar at frame rate.
- Playwright now covers the production bundle at 390, 768, desktop, and 1920 widths; GitHub Actions runs the quality and browser release gates.
- `lint:all` is now a usable zero-warning correctness gate; noisy complexity and generated-asset advice remains available through `lint:advisory`.

## 1.3.0 — 2026-08-13

### Added

- Advanced **Show seam grid** overlay (dashed tile edges) for seamless gutter/wrap QA. Session-only; omitted from SVG/PNG/ZIP export.
- Brand Kit **logo corner** chips (TL / TR / BL / BR) persist on the kit, drive the live preview, and write `logoCorner` into the pack manifest.
- Local Mac mini quality gate (**R0**): Playwright `webServer` reuses Portly on `:3004` or starts an ephemeral Vite; `scripts/local-ci.sh` + launchd template + `.githooks/pre-push`; `npm run smoke` covers all 53 unit files.
- Phosphor / ItsHover icon packs load **on demand** (**R2.1**): catalog open, Animated icon mode, or a generate whose `enabledPatterns` references `phosphor-*` / `itshover-*`. Boot `DEFAULT_CONFIG` keeps the 376 Phosphor IDs without pulling SVG payloads.
- **R2.2** `patternSet` (`pack` + `exclude` + `extra`): share URLs store a pack reference instead of 376 flat IDs. Schema **v9**; v8 hashes and localStorage still load.
- **R2.3b** live preview keeps one `<svg>` node during Play / scrub; frames patch clip / opacity / transform. Exports still serialize a full settled string.
- **R3.1** domain modules no longer import `app/`: settled export lives in `renderers/svg`, gallery tags in `templates/`.
- **R3.2** Create sidebar reads config / playback / exports from three targeted contexts instead of a ~50-prop bag.
- **R3.3** shared `appendClassName` helper (e2e class hooks unchanged).
- **R4.1** Create splits into Look / Generate / Export and a **Craft** disclosure (collapsed by default under 800px).
- **R4.2** Tile / Mint (and any enabled seamless config) expose **Seamless tile** + **3×3 preview** on Create, without opening Advanced.
- **R4.3** Brand Kit is a fourth workspace mode (tab + shortcut `4` / `B`). Palettes no longer embeds Brand.
- **R4.4** Look/seed listboxes are arrow-keyable; look-pack errors toast; compact chips are 44px; UI type is at least 12px; R/G hints distinguish new vs same seed.
- **R4.5** Primary export follows the look’s `recommendedFormat` (Dawn → PNG, Hero → Animated SVG).
- **R5.1** Pure undo stack (`config-history`) and export filenames (`export-names`), tested without React Testing Library.
- **R5.2** Four canvas `toHaveScreenshot` gates (`npm run screenshots`); not part of `smoke:e2e`.
- **R1** local-data robustness: explicit schema migrations (`migrate` 1→8), `safeStorageSet` with quota toasts, compressed gallery thumbs, honest share URLs (`null` instead of the current page).

### Changed

- `lint:all` is a check only (oxlint `--deny-warnings`, no `--fix`). Dead ESLint stack removed; `@webgpu/types` dropped. `engines.node` is `>=22.12.0`.
- Config persistence key is `pattern-creator-config:v8` (legacy `:v3` / `:v2` / `:v1` still read). Future envelopes are rejected and never overwritten.
- Share URLs omit fields that match defaults, omit a derived `enabledPatterns` list when `patternSet` agrees, and refuse hashes longer than 12 000 characters.

### Fixed

- `unwrapConfig` no longer treats a future `version` as current schema.
- `saveBrandKit` / `saveConfig` / gallery saves surface `QuotaExceededError` instead of failing silently or crashing.
- Gallery reloads snapshots through `normalizeConfig`.
- `encodeConfigToUrl` no longer returns `window.location.href` on failure.

## 1.2.2 — 2026-08-13

### Changed

- Brand Kit puts **Export brand pack ZIP** on the heading action row so the title and ZIP share the first viewport; pack formats sit immediately below.
- Preview and Variation Lab scrubbers use the Base UI slider (no native range on playback chrome).
- Soft Dawn wash / paper / vignette are stronger so the default still reads as atmosphere, not a flat Lucide grid.

## 1.2.1 — 2026-08-13

### Fixed

- Compact Create keeps **More formats** on the same export row, fully above the 390 tab bar.
- Visual-matrix canvas crops hide the floating toolbar and meta bar so the PNG is the composition only.
- Brand Kit matrix scenes stay scrolled to the **Brand kit** heading (ZIP remains in the delivery block below).

## 1.2.0 — 2026-08-13

### Added (V1.2 A–F + E + B slice)

- `backgroundMaterial` + Create **Material** chips (paper / noise / grid / dots).
- `maskOverlay` + Create **Frame** chips (vignette / glow focus / rounded frame).
- Per-layer **opacity** + **blend mode**.
- All 12 looks author material and/or mask.
- **Remix** (seed / density / patterns / motion) + **Recent seeds** history.
- Variation Lab **Export 4 PNG**.
- **Import look pack** JSON (round-trip with export).
- **Share preview** links (`?view=1#…`) with **Open in editor**.
- Seamless **edge mode**: `gutter` (1.0) or `wrap` (dual-stamp); Tile/Mint default to wrap.
- Brand Kit **Export brand pack PNG** (hero/social/story/square from live scene).
- Brand pack **logo corner mark** when a kit has a sanitized SVG logo (default bottom-right; not in share URLs).
- Brand pack **enriched sidecar manifest** (filenames, dimensions, seed, palette roles, logo mark flag; no logo SVG).
- **Flat preview** toggle (strip atmosphere / material / frame).
- **Copy look JSON** clipboard; Gallery **tags + filter** (hero/social/story/tile/motion).
- Advanced craft: **SelectInput** → Base UI `FormSelect` row; **NumberInput** → Base UI Slider + number field; **CheckboxInput** → Base UI Checkbox; `FormSlider` supports `layout="row"`.
- Motion IA: timeline phase help (Reveal / Hold / Loop), essentials grouped as entrance vs continuous, Base UI tooltips on reveal/loop intensity.
- Gradient overlay craft: live preview strip, palette-role swatch chips (incl. `accentA`–`C`), angle presets 0–315°, offset sliders.
- Secondary surfaces on Base UI: **Asset Generator** (weight/direction/reveal), **Pattern Catalog** pack/category selects + rotation/flip checkboxes, **Brand Kit** current-kit select.
- Schema **v8**.
- Regression suite: atmosphere Soft wash / Vignette / Sunset never black out the composition (no global blend on layers).
- First-class controls inventory smoke test (no native `<select>` / range on primary surfaces).
- **H.1 visual matrix** e2e (`npm run matrix:v1.2`) writes 15 PNGs to `output/playwright/v1.2/` (1280 light/dark × 5 surfaces, 768 preview × 3, 390 controls × 2) for manual QA.
- Looks author hex washes (Dawn / Sunset / Neon / Paper and the rest) so atmosphere still reads on Monochrome; paper / vignette / wash intensities raised so Flat vs full is visible.
- Create first viewport is Look → Generate / Compare → Export; Remix, Preview, and Motion sit below.
- Variation Lab desktop sidebar is Apply / Export 4 PNG / Back only (inspector chrome hidden while comparing).
- Brand Kit delivery (logo, formats, pack PNG) sits above semantic role editing.
- Compact: Generate is above the fold on 390; look cards no longer sit under the tab bar; 768 preview fills the stage under the toolbar.
- Atmosphere chips no longer report **None** when a look authors a custom wash (`Look wash`).
- First visit opens **Soft Dawn** (saved configs and share URLs unchanged).
- Variation Lab captions sit under the cards; Visual mode hints at Motion for timing.
- **More formats** is a Base UI menu (no clipped `<details>` on 390).
- Brand pack downloads as a single **ZIP** (PNGs + sidecar manifest).
- Brand kit logo mark previews on the live canvas (session only; still omitted from share URLs).
- Dark theme gives the canvas a surface plate so the composition is not a raw white stamp.
- H.1.1 matrix writes canvas crops + `output/playwright/v1.2/index.html`; Sunset replaces the redundant Dawn slot.

### Known limitations

- WebM depends on browser codec and canvas recording support and runs in real time.
- Brand pack logo mark previews on the live canvas for the session only; size/padding stay fixed defaults (~12% short side). Logo SVG is never in share URLs.
- Seamless **wrap** dual-stamps edge primitives; complex blend stacks may still need visual QA on export.
- Native `type=color` remains for free hex editing in palette/depth/text panels.
- Visual matrix is capture-only (no pixel-diff gate). Review `output/playwright/v1.2/index.html` for regressions.
- Scene-to-scene motion (G) deferred.

## 1.0.0 — 2026-08-11

### Added (V1.1 roadmap P0–P5 slices)

- 12 look presets with gradient atmosphere (`visualDepth`), look cards in Create, and Atmosphere chips (None / Soft wash / Vignette / Glow / Sunset).
- Clickable motion timeline (Reveal / Hold / Loop), onboarding three-step banner, and six seeded starter templates.
- Base UI Select + Slider on the Create path (palette / density), primary press micro-interaction, toast success/error feedback.
- Shared palette-role gradient mapping, look export pack JSON, and Brand Kit **Apply to scene** (auto-duplicates built-ins).
- Template empty-state CTA and Soft Dawn e2e coverage for gradient atmosphere.

### Fixed

- Animated ItsHover icons no longer motion during reveal; decorative CSS starts only after placement while idle.
- Variation Lab SVG `clipPath` / filter id collisions across the four inlined canvases.
- Scrubbing now exits slideshow and one-shot transition modes so the UI matches the scrubbed frame.
- Generate / transition no longer inherits a leftover slideshow cycle.
- Reduced-motion Replay jumps to a fully placed frame.
- Static SVG/PNG/WebP/PDF exports always capture the fully placed composition, not a mid-scrub preview.

### Added

- `npm run smoke` invariant suite for motion, export, id isolation, and schema.
- Playwright e2e smoke (`npm run smoke:e2e` / `check:release`): desktop + tablet-768 + mobile-390; gallery; seamless; clipboard; SVG/PNG/JSON/Animated SVG downloads; share URL; undo/redo; choose variant; animated-icon timing; slideshow scrub; Variation Lab; reduced motion; mobile/tablet nav.
- MIT license for the Pattern Creator project source.
- Mode-aware sidebar guidance when Assets or Palettes is active, with a clear return to Create.
- Primary export actions always visible (SVG, Copy SVG, PNG), with secondary formats under More formats.
- Gallery delete undo, refresh on open, and a clearer empty state.
- Asset search empty-state copy when no match is found.

### Changed

- Versioned release packaging and documentation aligned on configuration schema v4.
- Repository hygiene: removed temporary lint dump and empty renderer stubs.

### Known limitations

- WebM depends on browser codec and canvas recording support and runs in real time.
- Brand Kit format export is a JSON manifest, not a batch renderer.
- Seamless mode uses a quiet uniform edge gutter rather than wrapping primitives across tile boundaries.

## 1.0.0-rc.1 — 2026-08-09

### Added

- Neutral Base UI / StyleX workspace with responsive Preview and Controls views.
- Deterministic 2×2 variant comparison and simplified generate-first flow.
- Seamless tiles, 3×3 repeat preview, CSS snippet, and WebP tile export.
- Deterministic animated SVG and browser-recorded WebM exports.
- Motion Studio with eight reveal recipes, five continuous loop modes, six regenerate transitions, independent motion seeds, and per-block clip/fade/scale/draw fills.
- Local Brand Kits with semantic locks, safe SVG logos, WCAG checks, color-vision approximations, and format manifests.
- Versioned configuration schema v4 with legacy v1/v2/v3 normalization.
- Lazy Lucide category chunks and a split workspace sidebar.

### Changed

- Replaced the former neon console styling with a restrained light-first professional interface and a neutral dark theme.
- Moved advanced controls and exports behind progressive disclosure.
- Made reduced-motion behavior preview-only so explicit exports preserve requested motion.
- Separated reveal and loop phases so continuous motion keeps fully revealed artwork visible and closes exactly at export boundaries.

### Fixed

- Duplicate React keys in palette swatches.
- Light-theme propagation into Base UI dialog portals.
- Dark-theme keyboard focus contrast and secondary light-theme text contrast.
- Silent lazy-loading states for catalog, gallery, asset, and palette surfaces.
- Legacy configuration recovery, invalid numeric fields, keyboard shortcut interference, and export failure feedback.

### Known limitations

- WebM depends on browser codec and canvas recording support and runs in real time.
- Brand Kit format export is a JSON manifest, not a batch renderer.
- Seamless mode uses a quiet uniform edge gutter rather than wrapping primitives across tile boundaries.
