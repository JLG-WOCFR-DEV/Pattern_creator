import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/app/app-config.js';
import { createProjectFile, parseProjectFile } from '../../src/templates/project-file.js';
import { renderPixelMotionSvg } from '../../src/renderers/motion/pixel-sequence.js';
import { COLOR_SETS } from '../../src/palettes/palettes.js';
import { addPixelState, movePixelGroups } from '../../src/app/pixel-authoring.js';

// These acceptance probes failed on the audited working tree. The fix refuses out-of-range
// edits in the editor, so the first two probes check that refusal plus a lossless boundary.
// They are not included in npm test; run with the adjacent explicit config.
function fixture() {
  const config = structuredClone(DEFAULT_CONFIG);
  config.pixelMotion.enabled = true;
  config.pixelMotion.loop = false;
  config.pixelMotion.groups = [
    {
      id: 'group-a',
      name: 'A',
      cells: [{ id: 'cell-a', col: 0, row: 0, colorRole: 'accentA' }],
    },
  ];
  config.pixelMotion.states[0]!.poses = [{ groupId: 'group-a', col: 0, row: 0, visible: true }];
  return config;
}

describe('Audit acceptance probes — 28 October 2026', () => {
  it('refuses a 65th state in the editor and preserves all 64 accepted states through a round trip', () => {
    const config = fixture();
    while (config.pixelMotion.states.length < 64) {
      const result = addPixelState(config.pixelMotion, true, `state-${config.pixelMotion.states.length + 1}`);
      if (!result.ok) throw new Error(result.error);
      config.pixelMotion = result.motion;
    }
    expect(addPixelState(config.pixelMotion, true, 'state-65').ok).toBe(false);
    const restored = parseProjectFile(JSON.stringify(createProjectFile(config)), DEFAULT_CONFIG);
    expect(restored.config.pixelMotion.states).toHaveLength(64);
    expect(restored.config.pixelMotion.activeStateId).toBe('state-64');
  });

  it('refuses a move to column 32 and preserves the accepted column 31', () => {
    const config = fixture();
    config.pixelMotion.states[0]!.poses[0]!.col = 31;
    const state = config.pixelMotion.states[0]!.id;
    expect(movePixelGroups(config.pixelMotion, state, ['group-a'], 1, 0)).toBe(config.pixelMotion);
    const restored = parseProjectFile(JSON.stringify(createProjectFile(config)), DEFAULT_CONFIG);
    expect(restored.config.pixelMotion.states[0]!.poses[0]!.col).toBe(31);
  });

  it('extends coordinates consistently beyond the positive edge of the grid', () => {
    const config = fixture();
    const grid = { ...config.grid, cols: 2, rows: 2, cellSize: 100, columnWidths: [100, 100], rowHeights: [100, 100] };
    const positions = [0, 1, 2, 3, 4].map((col) => {
      config.pixelMotion.states[0]!.poses[0]!.col = col;
      const svg = renderPixelMotionSvg(config.pixelMotion, grid, COLOR_SETS[0]!, 0);
      return Number(svg.match(/<rect[^>]*\sx="([^"]+)"/)![1]);
    });
    expect(positions).toEqual([0, 100, 200, 300, 400]);
  });
});
