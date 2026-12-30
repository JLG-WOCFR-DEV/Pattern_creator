---
name: Pattern Creator
description: A calm, local workspace for generating, refining, comparing, and exporting reproducible SVG compositions.
colors:
  light-canvas: '#f4f4f5'
  light-surface: '#ffffff'
  light-surface-muted: '#f4f4f5'
  light-floating-surface: 'rgba(255, 255, 255, 0.82)'
  light-border: '#e4e4e7'
  light-text: '#18181b'
  light-text-muted: '#696970'
  light-accent: '#18181b'
  light-accent-muted: '#3f3f46'
  light-warning: '#dc2626'
  dark-canvas: '#09090b'
  dark-surface: '#18181b'
  dark-surface-muted: '#27272a'
  dark-floating-surface: 'rgba(24, 24, 27, 0.82)'
  dark-border: '#3f3f46'
  dark-text: '#fafafa'
  dark-text-muted: '#a1a1aa'
  dark-accent: '#fafafa'
  dark-accent-muted: '#d4d4d8'
  dark-warning: '#f87171'
typography:
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.5
  title:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: '18px'
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: '-0.02em'
  label:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: '12px'
    fontWeight: 600
    lineHeight: 1.4
  mono:
    fontFamily: '"SF Mono", "Fira Code", "JetBrains Mono", monospace'
    fontSize: '12px'
    fontWeight: 400
    lineHeight: 1.4
rounded:
  sm: '6px'
  md: '8px'
  lg: '12px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '24px'
components:
  button-primary:
    backgroundColor: '{colors.light-accent}'
    textColor: '{colors.light-canvas}'
    rounded: '{rounded.sm}'
    padding: '8px 12px'
    height: '36px'
  button-secondary:
    backgroundColor: '{colors.light-surface-muted}'
    textColor: '{colors.light-text}'
    rounded: '{rounded.sm}'
    padding: '8px 12px'
    height: '36px'
  input:
    backgroundColor: '{colors.light-surface}'
    textColor: '{colors.light-text}'
    rounded: '{rounded.sm}'
    padding: '7px 10px'
    height: '36px'
  card:
    backgroundColor: '{colors.light-canvas}'
    textColor: '{colors.light-text}'
    rounded: '{rounded.md}'
    padding: '8px'
---

# Design System: Pattern Creator

## Overview

**Creative North Star: "The Quiet Generative Desk"**

Pattern Creator is a focused creative workspace: the generated composition is the visual hero, while controls stay familiar, restrained, and close at hand. Its current world uses a zinc-neutral palette, white or near-black work surfaces, quiet borders, system sans typography, and Base UI-style controls implemented with StyleX. The product identity comes from the quality and reproducibility of the generated work, not from decorative chrome.

The interface is intentionally neutral and professional. The former black-console/acid-green treatment is an explicit anti-reference in `PRODUCT.md`; no neon cockpit language should return as a default. Mono typography is reserved for seeds, measurements, and compact technical readouts. The layout supports a desktop canvas with a 360px inspector and a two-view mobile workspace.

**Key Characteristics:**

- Calm zinc neutrals with a single restrained text accent.
- Canvas-first composition and contextual advanced controls.
- Familiar buttons, fields, tabs, details, dialogs, and visible focus states.
- Flat tonal layering with small structural shadows only where needed.
- Local, deterministic, export-oriented interaction model.

## Colors

The palette is semantic and dual-theme: light mode is the default, while dark mode keeps the same relationships with inverted tonal values. The generated art may be colorful; the application chrome remains neutral.

### Primary

- **Ink Accent** (`#18181b` light / `#fafafa` dark): Primary actions, active tabs, and selected states. It is intentionally close to the text color rather than a decorative brand hue.

### Neutral

- **Canvas Zinc** (`#f4f4f5` light / `#09090b` dark): Main preview background and page-level canvas.
- **Surface White** (`#ffffff` light / `#18181b` dark): Sidebar, controls, and raised work surfaces.
- **Muted Surface** (`#f4f4f5` light / `#27272a` dark): Secondary controls, keyboard hints, tabs, and quiet containers.
- **Border Zinc** (`#e4e4e7` light / `#3f3f46` dark): Dividers, field strokes, cards, and dialog boundaries.
- **Text Ink** (`#18181b` light / `#fafafa` dark): Primary text and headings.
- **Muted Text** (`#696970` light / `#a1a1aa` dark): Labels, hints, metadata, and secondary navigation.
- **Muted Accent** (`#3f3f46` light / `#d4d4d8` dark): Secondary accent and focus-ring relationship.
- **Warning Red** (`#dc2626` light / `#f87171` dark): Destructive actions and warning feedback only.

**The Chrome Restraint Rule.** Keep the application shell neutral; let generated patterns carry chroma. Use warning red only for a meaningful destructive or invalid state.

## Typography

**Display Font:** None; the product does not use a separate display face.
**Body Font:** `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
**Label/Mono Font:** `"SF Mono", "Fira Code", "JetBrains Mono", monospace` for seeds, measurements, and technical metadata.

**Character:** System sans keeps the workspace familiar and compact across operating systems. The mono face is an instrument readout, not the personality of the whole interface.

### Hierarchy

- **Title** (600, 18px, 1.3, -0.02em): Dialog and compare-view headings.
- **Body** (400, 14px, 1.5): Default application copy and controls.
- **Label** (500–650, 12–13px, 1.4): Section titles, field labels, tabs, and action labels.
- **Mono** (400, 11–12px, 1.4): Seed, dimensions, grid counts, and compact technical values.

**The One Instrument Rule.** Use monospace only where a value is technical or reproducibility-related; use system sans everywhere else.

## Layout

The desktop workspace is a full-viewport two-column shell: a dominant flexible canvas and a right inspector/sidebar fixed at `360px` (`280px` between 801px and 900px). The canvas is centered with responsive padding from `16px` to `40px`; the inspector scrolls independently. A permanent 64px creation bar sits above the workspace; while advanced controls are progressively disclosed with native `details` sections.

At widths up to `800px`, the shell becomes a single mobile view with a fixed bottom navigation bar (`56px` plus safe-area inset). The preview and controls occupy separate mobile views; primary fields and actions use at least `44px` heights. The compare grid changes from two columns to one below `560px`. Validate the built world at `390px`, `768px`, `1280px`, and `1920px` before adding new surfaces.

Spacing follows the small scale already present in StyleX: `4px`, `6px`, `8px`, `10px`, `12px`, `14px`, `16px`, and `24px` are common increments. Prefer the existing component rhythm over introducing arbitrary one-off gaps.

## Elevation & Depth

The shell is flat by default and gains depth through tonal layering and restrained structural dividers. Shadows are quiet structural cues: the preview SVG uses `0 18px 48px rgba(9, 9, 11, 0.22)`, overlays use `0 8px 24px rgba(9, 9, 11, 0.12)`, dialogs use `0 8px 32px rgba(0, 0, 0, 0.5)`, and transient notices use `0 12px 32px rgba(9, 9, 11, 0.16)`. Do not turn ordinary controls into floating cards.

**The Flat-by-Default Rule.** Establish hierarchy with tonal surface changes first, then use borders only for structural boundaries, fields, and selectable cards; reserve shadows for the canvas, dialogs, overlays, and transient feedback.

## Shapes

Forms are gently rounded rather than pill-shaped: `6px` for compact controls and fields, `8px` for grouped surfaces and selected cards, and `12px` for dialogs and compare cards. Action buttons are borderless; inputs, dividers, dialogs, and selectable cards may use the 1px semantic border. Inputs retain a conventional rectangular silhouette, and selected states change border/accent rather than growing or shifting the component.

## Components

### Buttons

- **Shape:** Compact, gently rounded rectangles (`6px`); grouped/large actions may use `8px` (`buttonStyles.seedBtn`, `fullBtn`).
- **Primary:** Accent background with canvas-colored text, `8px 12px` padding, `36px` minimum height; the quick-start action is `44px` on small screens.
- **Secondary / Ghost:** Borderless muted surface or transparent background with text-muted color. Dense toolbars use ghost actions; mode tabs use a transparent inactive state and accent-filled active state.
- **Hover / Focus:** Hover changes only the tonal fill and text color. All buttons receive the global `2px` focus outline with `2px` offset using `--ring`; this keyboard-only ring must not be confused with a resting border.

### Cards / Containers

- **Corner Style:** `8px` for palette cards, compare cards, and grouped surfaces; `12px` for modal shells.
- **Background:** Canvas or muted surface depending on whether the card is an item or a control group.
- **Shadow Strategy:** Flat at rest; dialog and overlay depth follows Elevation & Depth.
- **Border:** 1px solid semantic border; selected cards use the accent border and a muted surface.
- **Internal Padding:** Usually `8px`, `12px`, `16px`, or `20px` according to component scale.

### Inputs / Fields

- **Style:** Conventional `36px` fields with `7px 10px` padding, surface background, 1px border, `6px` radius, and inherited system sans. On small screens, text/select controls become `44px` high.
- **Focus:** Visible `2px` outline in `--ring`, offset `2px`; the ring is dark in light mode and light in dark mode.
- **Error / Disabled:** Warnings use the semantic warning red. Disabled actions reduce opacity to `0.35` and use `not-allowed` cursor treatment.

### Navigation

- **Desktop:** Product identity, theme control, and five semantic workspace tabs (`Create`, `Motion`, `Assets`, `Palettes`, `Brand`) sit at the top of the 360px inspector.
- **Mobile:** A fixed, two-column bottom navigation switches between `Preview` and `Controls`, with the active view using the accent fill.
- **Progressive disclosure:** Craft, generation locks and advanced settings use `details`/`summary`. Export opens one stable Base UI popover with format, size, scale and progress; playback lives in the Motion transport.

### Signature Component: Generated Canvas

The generated SVG is the primary surface. It is centered inside the flexible canvas and exposes a descriptive `role="img"` label. Nothing is drawn over it: the view options (preview context, Edit cells) take their own row above it and fold into a `View` menu under 480 px; below it, a footer row carries the metadata (dimensions, block count, grid, copyable seed — only the seed under 480 px) and a compact dock for Undo, Redo, zoom out, reset zoom and zoom in. Seamless mode can show a repeated 3×3 preview while keeping the exported tile as the source artifact.

### Signature Component: Brand Kit

Brand Kit is a contextual workspace section, not a global chrome layer. It groups semantic colors, optional local SVG logo import, WCAG contrast audit, color-vision simulation, palette application, and a reusable JSON format manifest. Local kits are explicitly not added to shared URLs.

## Do's and Don'ts

### Do:

- **Do** keep the generated canvas visually dominant and the inspector contextual.
- **Do** use Base UI primitives and StyleX token references for interactive controls.
- **Do** preserve the light/dark relationship on both `document.documentElement` (`data-theme` and `--ring`) and the themed app root.
- **Do** keep lazy-loaded Assets and Palettes states explicit with `role="status"` and `aria-busy`.
- **Do** preserve visible keyboard focus and the `prefers-reduced-motion: reduce` behavior in any new transition or animation.
- **Do** test the four committed widths and small-screen `44px` action targets.

### Don't:

- **Don't** reintroduce neon green, decorative console chrome, or a full-interface monospace treatment.
- **Don't** hide primary generation/export actions behind ambiguous icon-only controls.
- **Don't** add dense permanent controls when a contextual `details` section is sufficient.
- **Don't** use a new radius, shadow, or spacing value when an existing token or scale step covers the need.
- **Don't** claim that local Brand Kit data is shared; the current implementation explicitly keeps it local.

## Creation studio additions — 2026-09-05

The 64px top bar carries Generate, Save, Saved and Export in a fixed order. Mobile keeps this bar and the 56px Preview/Controls navigation visible. Export is a viewport-constrained popover with native format/scale selects and explicit labels. Its controls do not change position based on the selected look.

Look cards use generated thumbnails in each look's suggested palette, or in the active palette when **Keep current palette** is on. The compact Create header includes a small live preview; its measured height drives anchor offsets. Palette choices become a horizontal strip below 800px, with one outer vertical scroll. Palette/Brand modes retain a preview on both device classes and Brand has a preview-format selector.

Artwork controls expose preview contexts and cell editing. A selected cell has a two-tone outline; keyboard arrows, Home/End and Enter/Space operate the SVG motifs. The cell panel is bounded by the canvas viewport. Editing settles playback. Context mockups are clearly previews and leave downloads unchanged.

Variation Lab uses two columns above 560px, one below, with fixed minimum card space, separate favorite buttons, and a history area that cannot overlap the cards. History supports editable names, search, favorites and export selection. All chrome continues to use the existing neutral tokens and light/dark themes.

`src/styles/studio.stylex.ts` owns the new surfaces. `useCreationPreview` owns rendering and brand preview composition; `useWorkspaceBindings` owns memoized inspector contexts. The existing Base UI/StyleX design language remains authoritative.

## Motion mode — 2026-11

Animation has one home: the **Motion** mode, next to Create. Create keeps a single Motion line (what plays, `Play motion`, `Edit motion`); `M` opens the mode from Create.

- **Transport** — docked under the canvas, in flow, never over the artwork: back to start, Play/Pause, a `Playback position` slider read in seconds (`1.2 / 2.4 s`), `Repeat`, and `Export video…`. Its duration and frame clock are those of the animated exports. For a Pixel sequence, the state track (thumbnails with hold and transition times) sits above the slider. Pressing the playhead stops playback where it is. `Space` plays and pauses. With `prefers-reduced-motion`, playback stays stopped and the slider still scrubs; a one-line note says so.
- **Inspector** — three blocks with one vocabulary: **Entrance** (`None` or one of eight recipe cards, Intensity, Fill style, and a `Timing` disclosure), **Loop** (None, Drift, Breathe, Rotate, Parallax, Tile cycle; Intensity, Duration), **Pixel sequence** (drawing, groups and states, inline; four example cards above the tools while nothing is drawn). Cards are Base UI radio groups: arrow keys move, the selected card takes the accent border. A collapsed `Preview only — not exported` block holds the seed-change preview and the slideshow. The header shows the summary line, the motion seed, `New seed`, `Remix motion` and `Export video…`.
- **Canvas rule** — when nothing plays and the playhead was not placed by the user, the canvas shows the placed composition. A continuous loop is always shown fully placed, as in the exported file.
- **Compact layouts** — Preview shows the canvas and the transport; Controls shows the inspector. The Pixel grid takes the inspector width and grows in height rather than scrolling inside it; its tool row sits directly above it.
- **Words** — `Entrance` (not Appear, Reveal or Stagger), `Loop` (not Keep moving or Continuous motion), `Repeat` (the transport toggle that replays the clip), `Pixel sequence` (not Pixel motion editor).

## Resilience surfaces — 2026-11

- **Recovery screen** — a crash replaces the app with one centred panel (`12px` radius, surface background): the title "Pattern Creator stopped working", one sentence, and three actions — `Reload` (primary), `Download project`, `Restore recovery copy` — plus collapsed technical details. It uses the same tokens, so it follows the current theme.
- **Surface fallback** — a failing lazy surface shows an inline `role="alert"` card in its own area (`8px` radius), or centred over a dimmed canvas for overlays: "{Surface} could not open", "Your creation and its draft are safe.", `Try again` (primary) and `Back to Create` or `Close`.
- **Other-tab banner** — a floating `role="alert"` card at the bottom centre, like the status toast, never moving the canvas: the message and `Load the other tab's version` (primary) / `Keep this version`.
