# Test fixtures

`documents-1.3.0.json` holds five documents produced by the **1.3.0** code (commit `3be7f81`, schema 11): a compact shared-link hash, a project file and a stored draft for each, plus what 1.3.0 reopened from them (palette, matching look, SHA-256 of the normalized config and of the settled SVG).

`look-palettes.test.ts` reopens each one with the current code and requires the same result. Do not regenerate the file from a newer version: its value is that it was written by 1.3.0.

To rebuild it from 1.3.0 (only if the fixture itself is lost), extract that commit outside the repository, link `node_modules`, copy `make-documents-1.3.0.ts.txt` to `src/__tests__/make-fixtures.test.ts` in the extracted tree and run it with `npx vitest run`. It writes the JSON file into this folder.

`animated-1.3.0.json` holds what 1.3.0 exported for seven animated documents: the five above (read from their project files), a repeated entrance and a Pixel Motion sequence (stored inline). For each one: export duration, loop flag, the progress of every 30 fps frame, the SHA-256 of all frame SVGs, and of the animated SVG file. `motion-model.test.ts` requires the current exporter to produce the same, and the Motion transport to use the same duration and frame clock. It was written by `make-animated-1.3.0.ts.txt` in the 1.3.0 tree, after `documents-1.3.0.json`.

`documents-1.4.0.json` holds seventeen documents produced by the **1.4.0** code (tag `1.4.0`, schema 11): the twelve looks, Tile cycle and Morph loops, pinned cells, a Pixel Motion sequence, and text with locks. For each one: the shared-link hash, the number of motifs, and the SHA-256 of the normalized config, of the settled SVG and, for four of them, of the animated SVG file. `documents.test.ts` requires the same from the current code. `make-documents-1.4.0.ts.txt` wrote it, the same way as above, from the `1.4.0` tag.

`documents-1.5.0.json` holds eleven documents produced by the **1.5.0** code (tag `1.5.0`, schema 11), in the same form: the four compositions, alone and with seamless tiles, text, a Tile cycle loop and an unlocked composition, plus pinned cells and a Pixel Motion sequence with its color cut. `documents.test.ts` checks it too. `make-documents-1.5.0.ts.txt` wrote it from the `1.5.0` tag.

The 1.3.0 files were written without loading the icon packs, so their scenes hold backgrounds and text but no motif. The 1.4.0 and 1.5.0 files load them; keep doing so in later fixtures.
