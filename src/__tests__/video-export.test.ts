import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { renderPixelMotionMp4 } from '../renderers/animation/mp4.js';
import { pixelMp4DurationError } from '../renderers/animation/mp4-capabilities.js';
import { abortable, waitForVideo, type VideoExportPhase } from '../renderers/animation/video-export.js';

const encoder = vi.hoisted(() => ({
  start: vi.fn<() => Promise<void>>(async () => {}),
  add: vi.fn<(time: number, duration: number, options: { keyFrame: boolean }) => Promise<void>>(async () => {}),
  close: vi.fn<() => void>(),
  finalize: vi.fn<() => Promise<void>>(async () => {}),
  cancel: vi.fn<() => Promise<void>>(async () => {}),
  supported: vi.fn<() => Promise<boolean>>(async () => true),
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
    finalize = encoder.finalize;
    cancel = encoder.cancel;
  },
  canEncodeVideo: encoder.supported,
}));

function fixture() {
  const config = structuredClone(DEFAULT_CONFIG);
  config.pixelMotion.enabled = true;
  config.pixelMotion.loop = false;
  config.pixelMotion.groups = [{ id: 'a', name: 'A', cells: [{ id: 'c', col: 0, row: 0, colorRole: 'accentA' }] }];
  config.pixelMotion.states[0]!.holdMs = 6000;
  config.pixelMotion.states[0]!.poses = [{ groupId: 'a', col: 0, row: 0, visible: true }];
  return config;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('window', { VideoEncoder: Object, setTimeout, clearTimeout });
  vi.stubGlobal('HTMLCanvasElement', Object);
  vi.stubGlobal(
    'Image',
    class {
      decode = async () => {};
    },
  );
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillRect() {}, drawImage() {} }) }) });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('video export lifecycle', () => {
  it('encodes the whole six-second sequence and reports completion only after finalization', async () => {
    const config = fixture();
    const phases: VideoExportPhase[] = [];
    const progress: number[] = [];
    encoder.finalize.mockImplementationOnce(async () => {
      expect(progress.at(-1)).toBeLessThan(1);
    });
    const blob = await renderPixelMotionMp4(generateScene(config), config, {
      onPhase: (phase) => phases.push(phase),
      onProgress: (value) => progress.push(value),
    });
    expect(blob.type).toBe('video/mp4');
    expect(encoder.add).toHaveBeenCalledTimes(180);
    expect(encoder.add.mock.calls.at(-1)?.slice(0, 2)).toEqual([179 / 30, 1 / 30]);
    expect(phases).toEqual(['preparing', 'rendering', 'finalizing']);
    expect(progress.at(-1)).toBe(1);
    expect(encoder.cancel).not.toHaveBeenCalled();
  });

  it.each(['preparing', 'rendering', 'finalizing'] as const)(
    'cancels during %s and produces no blob',
    async (phase) => {
      const config = fixture();
      const controller = new AbortController();
      const progress: number[] = [];
      await expect(
        renderPixelMotionMp4(generateScene(config), config, {
          signal: controller.signal,
          onPhase: (current) => {
            if (current === phase) controller.abort();
          },
          onProgress: (value) => progress.push(value),
        }),
      ).rejects.toMatchObject({ name: 'AbortError' });
      expect(progress).not.toContain(1);
      expect(encoder.cancel.mock.calls.length > 0).toBe(phase !== 'preparing');
    },
  );

  it('reports actionable H.264 capability failure', async () => {
    const config = fixture();
    encoder.supported.mockResolvedValueOnce(false);
    await expect(renderPixelMotionMp4(generateScene(config), config)).rejects.toThrow(/H.264.*WebM/);
    expect(encoder.start).not.toHaveBeenCalled();
  });

  it('refuses a pixel sequence longer than two minutes before probing the encoder', async () => {
    const config = fixture();
    config.pixelMotion.states[0]!.holdMs = 30_000;
    config.pixelMotion.states = Array.from({ length: 5 }, (_, index) => ({
      ...structuredClone(config.pixelMotion.states[0]!),
      id: `state-${index + 1}`,
    }));
    await expect(renderPixelMotionMp4(generateScene(config), config)).rejects.toThrow(
      'This sequence lasts 152.8 s; MP4 export stops at 2 min. Shorten holds or transitions.',
    );
    expect(encoder.supported).not.toHaveBeenCalled();
    expect(pixelMp4DurationError(120_000)).toBeNull();
  });

  it('interrupts an unresolved preparation promise immediately', async () => {
    const controller = new AbortController();
    const pending = abortable(new Promise<void>(() => {}), controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('clears real-time capture timers on cancellation', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const pending = waitForVideo(60_000, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(vi.getTimerCount()).toBe(0);
  });
});

const recording = {
  stop: vi.fn<() => void>(),
  trackStop: vi.fn<() => void>(),
};
class TestRecorder extends EventTarget {
  state = 'inactive';
  static isTypeSupported() {
    return true;
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    recording.stop();
    queueMicrotask(() => {
      const data = new Event('dataavailable');
      Object.defineProperty(data, 'data', { value: new Blob([new Uint8Array([0x1f, 0x43, 0xb6, 0x75])]) });
      this.dispatchEvent(data);
      this.dispatchEvent(new Event('stop'));
    });
  }
}

// Exercise stream ownership and asynchronous recorder stop events, not just capability hints.
describe('WebM cleanup', () => {
  beforeEach(() => {
    vi.stubGlobal('MediaRecorder', TestRecorder);
    const track = { stop: recording.trackStop, requestFrame() {} };
    vi.stubGlobal('document', {
      createElement: () => ({
        getContext: () => ({ drawImage() {}, clearRect() {} }),
        captureStream: () => ({ getVideoTracks: () => [track], getTracks: () => [track] }),
      }),
    });
  });
  it.each(['preparing', 'rendering', 'finalizing'] as const)(
    'stops its recorder and tracks when cancelled in %s',
    async (phase) => {
      const { recordAnimationWebM } = await import('../renderers/animation/webm.js');
      const controller = new AbortController();
      const progress: number[] = [];
      await expect(
        recordAnimationWebM(
          {
            width: 10,
            height: 10,
            durationMs: 1,
            loop: false,
            frames: [{ svg: '<svg/>', timeMs: 0, progress: 0, index: 0 }],
          },
          {
            signal: controller.signal,
            onPhase: (current) => {
              if (current === phase) controller.abort();
            },
            onProgress: (value) => progress.push(value),
          },
        ),
      ).rejects.toMatchObject({ name: 'AbortError' });
      expect(recording.trackStop).toHaveBeenCalled();
      expect(recording.stop.mock.calls.length > 0).toBe(phase !== 'preparing');
      expect(progress).not.toContain(1);
    },
  );
  it('finishes only after stop and releases its tracks', async () => {
    const { recordAnimationWebM } = await import('../renderers/animation/webm.js');
    const phases: string[] = [];
    const progress: number[] = [];
    const blob = await recordAnimationWebM(
      {
        width: 10,
        height: 10,
        durationMs: 1,
        loop: false,
        frames: [{ svg: '<svg/>', timeMs: 0, progress: 0, index: 0 }],
      },
      { onPhase: (phase) => phases.push(phase), onProgress: (value) => progress.push(value) },
    );
    expect(blob.size).toBeGreaterThan(0);
    expect(phases).toEqual(['preparing', 'rendering', 'finalizing']);
    expect(progress.at(-1)).toBe(1);
    expect(recording.trackStop).toHaveBeenCalled();
  });
});
