# Changelog

## 1.6.1 — 2026-12-30

Documents and shared links from 1.3.0 to 1.6.0 keep their exact rendering. Only creations using Lucide icons change: their missing icons come back.

### Fixed

- **Icon packs can be picked with the mouse again.** In the Pattern Catalog, the Pack and Category lists opened behind the window.
- **Lucide icons survive a reload.** A creation using them lost them when the page was reloaded, or when it was opened from a link or a save. They are loaded again, always in the same order, so the same seed gives the same image. Icons kept in edited cells are loaded too, even when their pack is no longer enabled.
- The preview speed button is announced by the text it shows, so voice control can press it.

### Changed

- Updated Base UI 1.10, Effect 4.2, Mediabunny, Vite 8.4.6, TypeScript 7.1, Playwright 1.66, oxlint and oxfmt. Lucide stays at 1.84.0: later versions redraw icons that existing creations use.

## 1.6.0 — 2026-12-30

Documents and shared links from 1.3.0, 1.4.0 and 1.5.0 keep their exact rendering, compositions and Pixel sequences included.

### Added

- **Pixel sequence examples.** While nothing is drawn, Motion › Pixel sequence offers four sequences: **Orbit**, **Equalizer**, **Burst** and **Checkerboard**. They fit the current grid, use the creation's palette, stay fully editable, and one Undo removes them.
- **Color change, whole sequence.** Groups can **fade** from one state's color to the next, or **cut** halfway as before. New sequences fade; existing ones keep the cut. The preview, the scrubber, the animated SVG, WebM and MP4 show the same colors.

- **Preview speed.** The canvas bar has a **Preview: Auto / Light / Full** button. Light caps previews at 24 frames per second. Auto picks it on touch screens and on machines with 4 cores or 4 GB of memory at most. Exports never change.

### Changed

- Playing a clip redraws only the artwork, not the whole interface. Playback pauses while the tab is hidden and resumes where it was.

### Fixed

- **The slideshow plays each composition and holds it for 0.8 s.** In 1.5.0 it skipped from one to the next about twenty times per second.
- Pressing the playhead of the Motion transport, or of Compare › Motion, stops playback where it is. Before, playback went on until the playhead was dragged.

## 1.5.0 — 2026-12-30

Documents, shared links and seeds from 1.3.0 and 1.4.0 keep their exact rendering, covered by documents written by the 1.4.0 code with their icons.

### Added

- **Compositions.** Besides the original even spread, motifs can be arranged as **Clusters** (dense groups and open space), **Focal** (one dominant motif), **Bands** (rows, columns or diagonals) or **Fade** (full on one side, thinning out to the other). Pick one in Create › Craft. All four respect text, pinned cells and density, and seamless tiles still match at their edges.
- **Compare › Composition** shows the current look in the four compositions side by side. Visual stays the default mode.
- **Composition lock** in Keep when generating, on by default. Uncheck it to let Generate and Compare change the composition too. Placement implies it.
- **Safari and Firefox are supported.** The same journey (generate, save, share, compare, and every export) is now tested on Chrome, WebKit and Firefox.
- The Export panel says which formats the browser cannot produce and what to use instead. Safari has no WebP encoder: WebP is disabled there, and looks that recommend it suggest PNG. MP4 is offered only after the browser confirms it can encode it.

### Changed

- **Compare no longer fills the browser.** The history keeps the last 40 variants recorded automatically. Variants you star, rename or select for export are never removed automatically, and neither is anything recorded by 1.4.0 or earlier.
- **Faster start.** On a simulated phone (4× slower CPU, 4G), the first creation appears in about 0.9 s instead of 1.6 to 4 s. Look previews no longer hold it back: they are drawn after the creation, and in milliseconds instead of up to seconds. The interface no longer waits for the icon library.
- Compare, the Motion settings and Advanced controls download just after the first render. If one fails to load, it offers to try again and the creation is safe.
- The catalog no longer lists Phosphor categories that contain no icon.
- **Clear unstarred** empties the rest of the variant history on request, with Undo.

### Fixed

- **Firefox: PNG, WebP and ZIP downloads no longer vanish.** The app announced the export but released the file before Firefox had read it. Every download now stays available for a minute.
- **Safari: PDF export opens the print dialog.** The window opened but printing never started.
- Safari: lists in the Export, cell and Pixel Motion panels were 18 px tall. They now have the same height and arrow in every browser.
- Safari: thumbnails of saved creations use JPEG instead of much heavier PNG files, which filled the storage faster.
- WebM: on a busy computer, Chrome could record no frame at all and the export failed. Frames no longer go through the graphics card.
- Copy SVG hands the text to the clipboard within the click, as Safari requires.

## 1.4.0 — 2026-12-29

Documents, shared links and project files from 1.3.0 reopen and export unchanged, covered by fixtures written by the 1.3.0 code.

### Added

- **Looks come in colour.** Each look suggests a palette and the matching canvas background, applied in one undo step (Mono stays monochrome). Five neutral palettes were added: Pastel Morning (Dawn), Warm Dusk (Sunset), Fresh Mint (Mint), Ink on Paper (Paper) and Frosted Glass (Glass); Neon uses Night Race. Each reaches WCAG AA for icons (3:1) and text (4.5:1). A blank profile opens on Dawn. **Keep current palette** next to the looks is a local preference, off by default and separate from the Generate palette lock.
- **Motion mode** (`M`). Every animation setting lives in one mode next to Create, with a transport docked under the canvas for both the classic animation and Pixel Motion: back to start, Play/Pause (`Space`), a slider read in seconds, Repeat and Export video. The inspector has three blocks: Entrance, Loop and Pixel sequence, plus a collapsed "Preview only — not exported" block. Create keeps one Motion line.
- **Pixel Motion.** Draw pixel groups on the grid, sequence states with hold, transition, easing and stagger, play and scrub them, and export 1080p / 30 fps H.264 MP4 up to 2 minutes. Schema 11.
- **Tile cycle** and **Morph** continuous loops. Morph turns icons into one another with snappy, smooth or bouncy springs; Tile cycle can wipe or morph. Motifs that cannot morph crossfade.
- **Recovery.** A crash shows a recovery screen (Reload, Download project, Restore recovery copy) instead of a blank page. Catalog, Saved creations, Assets, Palettes and Brand each have their own barrier, so a failing panel leaves the canvas and the draft untouched.
- **Two tabs no longer overwrite each other.** A tab whose draft changed elsewhere says so and holds its saves until you choose a version. Saved creations, templates, brand kits, custom palettes and variant history reload when another tab changes them.
- **Permanent Generate / Save / Saved / Export bar**, with real dimensions, 1×/2× raster scale and export progress.
- **Self-contained project files** with palette and imported motifs, optional logo, atomic import and recovery of the previous document. Saved creations and shared links embed the same resources.
- Generation locks (format, palette, motifs, placement); per-cell replacement, rotation and pinning; persistent variant favorites, names, search and selected PNG export; hero, social and repeating-background previews.
- Create header trail **Look → Generate → Export**, six featured looks with **All 12 looks**, a Still / Live icon pack choice, and a gradient ramp with draggable stops.
- SVG import accepts Iconify fragments, ellipses and bare path data, still sanitized.
- Saved creations shows how much browser storage is used.

### Changed

- **Saved creations take about ten times less space.** A creation no longer stores its full SVG next to the document that renders it. On the dense Tile look, 1.3.0 filled the browser after about 15 creations; the same 15 now use a tenth of that space. Creations from earlier versions are lightened when Saved opens or when you save, only if their document renders exactly the same SVG; otherwise they are left as they are.
- Look thumbnails are cached, render one at a time and only when their image changes. The six collapsed looks render only when **All 12 looks** opens.
- With the Generate palette lock off, variations draw from 14 palettes, so a seed may land on a different palette than in 1.3.0. Saved documents are unaffected.
- The canvas shows the placed composition when nothing plays, and continuous loops preview fully placed, as they are exported. No control is drawn over the artwork any more.
- PNG, WebP, video, comparator and Brand Kit exports can be cancelled and release their resources; their engines load on demand.
- Saved creations are no longer evicted at 25 items.
- `README.md` is now a French introduction; the detailed English guide moved to `README-GUIDE.md`.
- The quality gate is local only: the GitHub Actions workflow is gone and `npm run smoke` runs the whole unit suite. Oxfmt replaces dprint; TypeScript 7.0.2, Effect 4.1.7.

### Fixed

- A WebM recording that captured no frame now reports a failure instead of downloading an empty video.
- Saving or deleting a creation no longer drops stored entries this version cannot read.
- The Pixel Motion editor refuses edits the project schema would truncate, so every accepted edit survives reload and import.
- Shared configurations, imported icons, stored SVGs, palette colors and renderer attributes are validated or escaped before SVG injection; a restrictive CSP adds a second boundary.
- Canvas dimensions are authoritative across generation, persistence, links and exports; non-uniform grids and manual text fields survive round trips.
- Malformed look imports, partial hex or name input, mutable palette references and truncated SVG thumbnails no longer corrupt the document. Opening a shared preview no longer overwrites the recipient's draft.
- Custom palettes regenerate the live scene, deleting an imported icon updates the registry, and exports use the latest committed configuration.
- Bulk pattern toggles and uniform-grid changes make one history entry instead of hundreds of writes.
- Keyboard access, focus, labels, hover contrast, mobile anchors and target sizes were corrected in Compare, looks, palettes, sliders and SVG import.

### Known limitations

- Creations saved before September 2026 may keep their stored SVG, because it was captured from the live preview rather than from the final composition.
- Only Chromium is tested. Safari and Firefox are planned in `ROADMAP.md`.
- WebM records in real time: keep the tab active, and prefer MP4 on a busy computer.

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
