# Test fixtures

`documents-1.3.0.json` holds five documents produced by the **1.3.0** code (commit `3be7f81`, schema 11): a compact shared-link hash, a project file and a stored draft for each, plus what 1.3.0 reopened from them (palette, matching look, SHA-256 of the normalized config and of the settled SVG).

`look-palettes.test.ts` reopens each one with the current code and requires the same result. Do not regenerate the file from a newer version: its value is that it was written by 1.3.0.

To rebuild it from 1.3.0 (only if the fixture itself is lost), extract that commit outside the repository, link `node_modules`, copy `make-documents-1.3.0.ts.txt` to `src/__tests__/make-fixtures.test.ts` in the extracted tree and run it with `npx vitest run`. It writes the JSON file into this folder.

`animated-1.3.0.json` holds what 1.3.0 exported for seven animated documents: the five above (read from their project files), a repeated entrance and a Pixel Motion sequence (stored inline). For each one: export duration, loop flag, the progress of every 30 fps frame, the SHA-256 of all frame SVGs, and of the animated SVG file. `motion-model.test.ts` requires the current exporter to produce the same, and the Motion transport to use the same duration and frame clock. It was written by `make-animated-1.3.0.ts.txt` in the 1.3.0 tree, after `documents-1.3.0.json`.
