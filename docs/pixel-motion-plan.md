# Pixel motion — implementation and acceptance

User-approved scope (19 September 2026): extend Pattern Creator with editable pixel compositions, authored A → B → C sequences, and a constant-frame-rate MP4 export. Preserve the existing generator and the uncommitted Tile cycle changes.

## Required result

- Draw, erase and recolor grid cells, with pointer and keyboard controls.
- Select cells and group them so a multi-cell shape can move as a unit.
- Create, duplicate, reorder and delete composition states. Author positions and colors per state, with adjustable hold/transition durations, easing and stagger order.
- Preview and scrub the complete sequence using the same deterministic evaluator as export; explicit playback, pause and reduced-motion behavior.
- Save/reopen the document, undo/redo authoring changes, and preserve the sequence in portable project files and relevant persisted configuration paths. Validate imported data atomically and retain older projects.
- Export a complete MP4 at constant 30 fps, including a 1080p format. Do not inherit the current 121-frame ceiling. Show progress and actionable capability/errors; preserve existing exports.
- Include useful editable examples of geometric motion, without copying Mistral trademarks or shipping their media.

## Design direction

This is an extension of the existing Operate surface: neutral Base UI / StyleX controls, canvas first, contextual authoring tools and compact sequence thumbnails. Preserve the incumbent light/dark design and responsive layout. Reuse existing controls and undo/persistence boundaries. No replacement visual identity is needed.

The existing reveal and Tile cycle effects remain independent of the new authored sequence. A real state-to-state evaluator is required; replaying an entrance on successive random scenes does not satisfy this scope. Likewise, importing a single pixel-art SVG does not replace cell-level drawing and grouping.

## Completion evidence

- Focused evaluator tests: state boundaries, holds, color/position interpolation, group identity, stagger order and deterministic seeking.
- Persistence tests: valid round trips, malformed input, legacy configuration, undo/redo.
- Browser exercise: drawing/recoloring/erasing, grouping and moving a shape, adding/reordering states, play/pause/scrub, project download/import and reopening.
- Actual MP4 download: inspect codec, dimensions, duration/frame cadence and sample frames; verify the exported movement corresponds to preview. A successful Blob creation alone is insufficient.
- Build, appropriate tests, lint and formatting, followed by required repository checks. React diagnostics and bounded Impeccable review for the changed UI.
- Desktop/mobile screenshots and dark-theme verification. Record genuine unresolved limitations; do not mark the goal complete with a required capability missing.

## Environment and cost

- Continue implementation with GPT-5.6 Sol; high effort for architecture/integration, lower effort for bounded routine work where available. Do not use Astra for basic implementation chores.
- Servers must run under Portly. The first `portly status --json` attempted to launch an application whose executable was missing (`kLSNoExecutableErr`); its exec session was 87251. Inspect that session and the installed CLI/app paths before retrying, and do not start a server directly.
- Impeccable context ran successfully once for `src/app/App.tsx`. Its new-work reference was read. This is a local extension, so no visual-world concept round is needed. Read craft-floor before UI edits and use the required fresh finish reviewer/documenter at the end.
- No application source has been changed by this goal yet. Initial git status already contained changes in motion, renderer, schema and package files, plus untracked Tile cycle code/tests; preserve them.
