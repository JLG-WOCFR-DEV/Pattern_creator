import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { describeMotion, formatSeconds, motionClip, previewFrame } from '../app/motion/motion-model.js';
import { applyUsagePreset } from '../app/usage-presets.js';
import type { GeneratorConfig } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import {
  getAnimationExportDurationMs,
  renderAnimatedSvg,
  renderAnimationFrames,
} from '../renderers/animation/animated-svg.js';
import { parseProjectFile } from '../templates/project-file.js';
import animatedFile from './fixtures/animated-1.3.0.json';
import documentsFile from './fixtures/documents-1.3.0.json';

type AnimatedFixture = {
  projectDocument?: GeneratorConfig;
  durationMs: number;
  loop: boolean;
  frameCount: number;
  frameProgress: number[];
  framesSha256: string;
  animatedSvgSha256: string;
};
const animated = (animatedFile as unknown as { documents: Record<string, AnimatedFixture> }).documents;
const projects = (documentsFile as { documents: Record<string, { projectFile: string }> }).documents;

/** Reopens each 1.3.0 animated document exactly as the app would. */
function fixtureConfig(name: string): GeneratorConfig {
  const inline = animated[name]!.projectDocument;
  if (inline)
    return parseProjectFile(
      JSON.stringify({ kind: 'pattern-creator-project', version: 1, document: { version: 11, config: inline } }),
      DEFAULT_CONFIG,
    ).config;
  return parseProjectFile(projects[name]!.projectFile, DEFAULT_CONFIG).config;
}

async function sha(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

describe('1.3.0 animated documents export unchanged', () => {
  it.each(Object.keys(animated))('%s', async (name) => {
    const expected = animated[name]!;
    const config = fixtureConfig(name);
    const scene = generateScene(config);
    const frames = renderAnimationFrames(scene, config, { framesPerSecond: 30, maxFrames: 400 });
    expect(getAnimationExportDurationMs(config)).toBe(expected.durationMs);
    expect(frames.loop).toBe(expected.loop);
    expect(frames.frames.map((frame) => Number(frame.progress.toFixed(6)))).toEqual(expected.frameProgress);
    expect(await sha(frames.frames.map((frame) => frame.svg).join('\n'))).toBe(expected.framesSha256);
    expect(await sha(renderAnimatedSvg(scene, config))).toBe(expected.animatedSvgSha256);
  });
});

describe('Motion transport clip', () => {
  it.each(Object.keys(animated))('%s uses the export duration, loop flag and frame clock', (name) => {
    const expected = animated[name]!;
    const config = fixtureConfig(name);
    const clip = motionClip(config);
    expect({ durationMs: clip.durationMs, repeats: clip.repeats }).toEqual({
      durationMs: expected.durationMs,
      repeats: expected.loop,
    });
    const last = expected.frameProgress.length - 1;
    // Export frame `index` is sampled at index / last of the clip duration.
    const samples = [0, Math.floor(last / 3), Math.floor(last / 2), last].map((index) => {
      const frame = previewFrame(config, index / last, true);
      return clip.kind === 'pixel'
        ? { index, value: frame.pixelTimeMs!, expected: (index / last) * expected.durationMs }
        : { index, value: frame.progress, expected: expected.frameProgress[index]! };
    });
    for (const sample of samples) expect(sample.value).toBeCloseTo(sample.expected, 6);
  });

  it('never shows an empty canvas when idle, and keeps a continuous loop placed', () => {
    const idle = Object.keys(animated).map((name) => previewFrame(fixtureConfig(name), 0, false).revealProgress);
    expect(idle).toEqual(Object.keys(animated).map(() => 1));
    // The 1.3.0 preview revealed a continuous loop from nothing at 0 %; the export never does.
    const neon = fixtureConfig('neon-custom-palette');
    expect(motionClip(neon).kind).toBe('continuous');
    expect(previewFrame(neon, 0, true)).toMatchObject({ revealProgress: 1, progress: 0 });
    // An entrance placed by the user at 0 % is shown as such: the transport shows the position.
    expect(previewFrame(fixtureConfig('first-visit-dawn'), 0, true).revealProgress).toBe(0);
  });

  it('shows the active pixel state when idle and the sequence clock while active', () => {
    const config = fixtureConfig('pixel-sequence');
    expect(previewFrame(config, 0.5, false).pixelTimeMs).toBe(0);
    expect(previewFrame(config, 0.5, true).pixelTimeMs).toBe(1650);
  });
});

describe('Motion summary', () => {
  it('names the entrance, loop and length with one vocabulary', () => {
    expect(formatSeconds(1178)).toBe('1.2 s');
    expect(describeMotion(fixtureConfig('first-visit-dawn'))).toBe('Cell fill entrance · no loop · 1.2 s');
    expect(describeMotion(fixtureConfig('neon-custom-palette'))).toBe('Glitch snap entrance · Drift loop · 3.8 s');
    expect(describeMotion(fixtureConfig('dawn-repeat-entrance'))).toBe(
      'Cell fill entrance · no loop · repeats · 2.4 s',
    );
    expect(describeMotion(fixtureConfig('pixel-sequence'))).toBe('Pixel sequence · 3 states · 3.3 s');
    const instant = applyUsagePreset(DEFAULT_CONFIG, 'paper-grid').config;
    expect(describeMotion({ ...instant, motion: { ...instant.motion, placement: 'instant' } })).toMatch(
      /^No entrance · no loop/,
    );
  });
});
