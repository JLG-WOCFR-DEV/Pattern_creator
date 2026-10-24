import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { renderAnimationMp4 } from '../renderers/animation/mp4.js';

const encoder = vi.hoisted(() => ({
  supported: vi.fn<() => Promise<boolean>>(async () => true),
  start: vi.fn<() => Promise<void>>(async () => {}),
  add: vi.fn<(time: number, duration: number) => Promise<void>>(async () => {}),
  cancel: vi.fn<() => Promise<void>>(async () => {}),
  close: vi.fn<() => void>(),
  finalize: vi.fn<() => Promise<void>>(async () => {}),
}));
vi.mock('mediabunny', () => ({
  BufferTarget: class {
    buffer = new ArrayBuffer(8);
  },
  CanvasSource: class {
    add = encoder.add;
    close = encoder.close;
  },
  Mp4OutputFormat: class {
    mimeType = 'video/mp4';
  },
  Output: class {
    addVideoTrack() {}
    start = encoder.start;
    cancel = encoder.cancel;
    finalize = encoder.finalize;
  },
  canEncodeVideo: encoder.supported,
}));
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('window', { VideoEncoder: Object });
  vi.stubGlobal('HTMLCanvasElement', Object);
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      decode = async () => {};
    },
  );
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillRect() {}, drawImage() {} }) }) });
});
afterEach(() => {
  vi.unstubAllGlobals();
});
function fixture() {
  const config = structuredClone(DEFAULT_CONFIG);
  config.animation.mode = 'launch';
  config.animation.durationMs = 6000;
  config.cellAnimation.enabled = false;
  config.cellAnimation.durationMs = 1;
  config.cellAnimation.staggerMs = 0;
  return config;
}
it('bridges Mediabunny to Effect without truncating a six-second animation', async () => {
  const config = fixture();
  const phases: string[] = [];
  const blob = await renderAnimationMp4(generateScene(config), config, { onPhase: (phase) => phases.push(phase) });
  expect(blob.type).toBe('video/mp4');
  expect(encoder.add).toHaveBeenCalledTimes(180);
  expect(encoder.add.mock.calls.at(-1)?.slice(0, 2)).toEqual([179 / 30, 1 / 30]);
  expect(phases).toEqual(['preparing', 'rendering', 'finalizing']);
  expect(encoder.close).toHaveBeenCalledTimes(1);
  expect(encoder.cancel).not.toHaveBeenCalled();
});
it('reports a typed H.264 capability failure with an actionable fallback', async () => {
  const config = fixture();
  encoder.supported.mockResolvedValueOnce(false);
  await expect(renderAnimationMp4(generateScene(config), config)).rejects.toMatchObject({
    _tag: 'VideoExportCapabilityError',
    format: 'mp4',
    message: expect.stringMatching(/H.264.*WebM/),
  });
  expect(encoder.start).not.toHaveBeenCalled();
});
it('reports missing WebCodecs as a capability error before acquiring an output', async () => {
  const config = fixture();
  vi.stubGlobal('window', {});
  await expect(renderAnimationMp4(generateScene(config), config)).rejects.toMatchObject({
    _tag: 'VideoExportCapabilityError',
    format: 'mp4',
  });
  expect(encoder.start).not.toHaveBeenCalled();
});
it('interrupts H.264 probing before the encoder starts', async () => {
  const config = fixture();
  encoder.supported.mockImplementationOnce(() => new Promise<boolean>(() => {}));
  const controller = new AbortController();
  const pending = renderAnimationMp4(generateScene(config), config, { signal: controller.signal });
  await vi.waitFor(() => expect(encoder.supported).toHaveBeenCalled());
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(encoder.start).not.toHaveBeenCalled();
});
