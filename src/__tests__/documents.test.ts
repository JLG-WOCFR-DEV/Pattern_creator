import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { ensureIconPacksForConfig } from '../app/icon-pack-runtime.js';
import { generateScene } from '../generator/generateScene.js';
import { renderAnimatedSvg } from '../renderers/animation/animated-svg.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { decodeConfigFromUrl } from '../templates/url-share.js';
import file14 from './fixtures/documents-1.4.0.json';
import file15 from './fixtures/documents-1.5.0.json';

type Fixture = {
  shareHash: string;
  motifs: number;
  configSha256: string;
  svgSha256: string;
  animatedSvgSha256?: string;
};
const versions: Array<{ version: string; documents: Record<string, Fixture> }> = [
  { version: '1.4.0', documents: file14.documents },
  { version: '1.5.0', documents: file15.documents },
];

async function sha(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Written by the code of each version with its icons loaded; see fixtures/README.md. */
describe.each(versions)('$version documents reopen and export unchanged', ({ documents }) => {
  beforeAll(() => ensureIconPacksForConfig(DEFAULT_CONFIG));
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(Object.entries(documents))(
    '%s',
    async (_name, expected) => {
      vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
      vi.stubGlobal('window', {
        location: { origin: 'https://studio.test', pathname: '/', hash: `#${expected.shareHash}`, search: '' },
        history: { replaceState() {} },
      });
      const config = decodeConfigFromUrl(DEFAULT_CONFIG)!;
      const scene = generateScene(config);
      expect(scene.blocks.filter((block) => block.patternId !== 'cell-background')).toHaveLength(expected.motifs);
      expect(expected.motifs).toBeGreaterThan(0);
      expect(await sha(JSON.stringify(config))).toBe(expected.configSha256);
      expect(await sha(renderSettledExportSvg(scene, config))).toBe(expected.svgSha256);
      const animated = expected.animatedSvgSha256 ? await sha(renderAnimatedSvg(scene, config)) : undefined;
      expect(animated).toBe(expected.animatedSvgSha256);
    },
    // Rendering every frame of a morph takes seconds on a busy machine.
    30_000,
  );
});
