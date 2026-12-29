import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  renderMp4Effect,
  type Mp4EncoderIO,
  type Mp4VideoSource,
  type Mp4ExportPlan,
} from '../renderers/animation/mp4-effect.js';
import { recordAnimationWebMEffect } from '../renderers/animation/webm-effect.js';
import { loadVideoExporter } from '../renderers/animation/video-export-loader.js';
import { abortable } from '../renderers/animation/video-export.js';
import type { RenderedAnimation } from '../renderers/animation/animated-svg.js';
import type { VideoExportOptions } from '../renderers/animation/video-export-types.js';

const never = () => new Promise<void>(() => {});
const animation: RenderedAnimation = {
  width: 40,
  height: 20,
  durationMs: 5,
  loop: false,
  frames: [0, 1, 2].map((index) => ({ index, timeMs: index * 2, progress: index / 2, svg: '<svg/>' })),
};
const plan: Mp4ExportPlan = {
  width: 1920,
  height: 1080,
  sourceWidth: 40,
  sourceHeight: 20,
  background: '#fff',
  framesPerSecond: 30,
  frameCount: 3,
  renderFrame: () => '<svg/>',
};

const browser = {
  contextSettings: vi.fn<(settings: unknown) => void>(),
  images: [] as { src: string }[],
  decode: vi.fn<() => Promise<void>>(async () => {}),
  draw: vi.fn<() => void>(),
  trackStop: vi.fn<() => void>(),
  otherTrackStop: vi.fn<() => void>(),
  requestFrame: vi.fn<() => void>(),
  canvas: { width: 40, height: 20 },
  context: true,
  videoTrack: true,
  recorderThrows: false,
  startThrows: false,
  stopThrows: false,
  emitStop: true,
  empty: false,
  headerOnly: false,
};
/** Matroska Cluster ID: the smallest recording that contains frames. */
const CLUSTER = new Uint8Array([0x1f, 0x43, 0xb6, 0x75]);
const recorders: TestRecorder[] = [];
class TestRecorder extends EventTarget {
  state = 'inactive';
  listeners = new Set<string>();
  stopCalls = 0;
  static isTypeSupported() {
    return true;
  }
  constructor() {
    super();
    if (browser.recorderThrows) throw new Error('Constructor failed');
    recorders.push(this);
  }
  override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
    this.listeners.add(type);
    super.addEventListener(type, listener);
  }
  override removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
    this.listeners.delete(type);
    super.removeEventListener(type, listener);
  }
  start() {
    if (browser.startThrows) throw new Error('Start failed');
    this.state = 'recording';
  }
  stop() {
    this.stopCalls += 1;
    if (browser.stopThrows) throw new Error('Stop failed');
    this.state = 'inactive';
    if (browser.emitStop)
      queueMicrotask(() => {
        const data = new Event('dataavailable');
        Object.defineProperty(data, 'data', {
          value: new Blob(browser.empty ? [] : [browser.headerOnly ? 'header' : CLUSTER]),
        });
        this.dispatchEvent(data);
        this.dispatchEvent(new Event('stop'));
      });
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  browser.images = [];
  browser.decode.mockImplementation(async () => {});
  browser.draw.mockImplementation(() => {});
  browser.canvas = { width: 40, height: 20 };
  browser.context = true;
  browser.videoTrack = true;
  browser.recorderThrows = false;
  browser.startThrows = false;
  browser.stopThrows = false;
  browser.emitStop = true;
  browser.empty = false;
  browser.headerOnly = false;
  recorders.length = 0;
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      constructor() {
        browser.images.push(this);
      }
      decode = browser.decode;
    },
  );
  const track = { stop: browser.trackStop, requestFrame: browser.requestFrame };
  vi.stubGlobal('document', {
    createElement: () =>
      Object.assign(browser.canvas, {
        getContext: (_type: string, settings: unknown) => {
          browser.contextSettings(settings);
          return browser.context ? { clearRect() {}, fillRect() {}, drawImage: browser.draw } : null;
        },
        captureStream: () => ({
          getVideoTracks: () => (browser.videoTrack ? [track] : []),
          getTracks: () => [track, { stop: browser.otherTrackStop }],
        }),
      }),
  });
  vi.stubGlobal('MediaRecorder', TestRecorder);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function expectReleased() {
  expect(browser.canvas.width).toBe(0);
  expect(browser.canvas.height).toBe(0);
  expect(browser.images.every((image) => image.src === '')).toBe(true);
}
function mp4IO() {
  const source = { add: vi.fn<Mp4VideoSource['add']>(async () => {}), close: vi.fn<() => void>() };
  const output = {
    addVideoTrack: vi.fn<() => void>(),
    start: vi.fn<() => Promise<void>>(async () => {}),
    finalize: vi.fn<() => Promise<Blob>>(async () => new Blob(['mp4'], { type: 'video/mp4' })),
    cancel: vi.fn<() => Promise<void>>(async () => {}),
  };
  const io = {
    createOutput: vi.fn<() => typeof output>(() => output),
    createSource: vi.fn<() => typeof source>(() => source),
  } satisfies Mp4EncoderIO;
  return { io, source, output };
}

describe('MP4 Effect resource ownership', () => {
  it('submits ordered frames and completes only after finalization and resource release', async () => {
    const { io, source, output } = mp4IO();
    const progress: number[] = [];
    output.finalize.mockImplementationOnce(async () => {
      expect(progress.at(-1)).toBeLessThan(1);
      return new Blob(['mp4'], { type: 'video/mp4' });
    });
    const blob = await renderMp4Effect(plan, io, { onProgress: (value) => progress.push(value) });
    expect(blob.type).toBe('video/mp4');
    expect(source.add.mock.calls).toEqual([
      [0, 1 / 30, { keyFrame: true }],
      [1 / 30, 1 / 30, { keyFrame: false }],
      [2 / 30, 1 / 30, { keyFrame: false }],
    ]);
    expect(source.close).toHaveBeenCalledTimes(1);
    expect(output.cancel).not.toHaveBeenCalled();
    expect(progress.at(-1)).toBe(1);
    expectReleased();
  });
  it.each(['start', 'add', 'finalize', 'decode'] as const)(
    'interrupts pending %s and consumes a late failure',
    async (operation) => {
      const { io, source, output } = mp4IO();
      const controller = new AbortController();
      let reject!: (cause: Error) => void;
      const pending = new Promise<never>((_, fail) => {
        reject = fail;
      });
      const stub = operation === 'decode' ? browser.decode : operation === 'add' ? source.add : output[operation];
      stub.mockImplementationOnce(() => pending);
      const progress: number[] = [];
      const exportPromise = renderMp4Effect(plan, io, {
        signal: controller.signal,
        onProgress: (value) => progress.push(value),
      });
      await vi.waitFor(() => expect(stub).toHaveBeenCalled());
      controller.abort();
      await expect(exportPromise).rejects.toMatchObject({ name: 'AbortError' });
      expect(output.cancel).toHaveBeenCalledTimes(1);
      expect(source.close).toHaveBeenCalledTimes(1);
      expect(progress).not.toContain(1);
      expectReleased();
      reject(new Error('Late encoder failure'));
      await Promise.resolve();
    },
  );
  it('does not acquire resources after an interrupted capability probe', async () => {
    const { io } = mp4IO();
    const prepare = vi.fn<() => Promise<void>>(never);
    const controller = new AbortController();
    const pending = renderMp4Effect(plan, { ...io, prepare }, { signal: controller.signal });
    await vi.waitFor(() => expect(prepare).toHaveBeenCalled());
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(io.createOutput).not.toHaveBeenCalled();
    expect(browser.images).toHaveLength(0);
  });
  it('releases an acquired output if source construction fails', async () => {
    const { io, output } = mp4IO();
    io.createSource.mockImplementationOnce(() => {
      throw new Error('Source failed');
    });
    await expect(renderMp4Effect(plan, io)).rejects.toMatchObject({
      _tag: 'VideoExportEncodingError',
      format: 'mp4',
      stage: 'setup',
    });
    expect(output.cancel).toHaveBeenCalledTimes(1);
    expectReleased();
  });
  it('releases source/output if adding a track fails before start', async () => {
    const { io, output, source } = mp4IO();
    output.addVideoTrack.mockImplementationOnce(() => {
      throw new Error('Track failed');
    });
    await expect(renderMp4Effect(plan, io)).rejects.toMatchObject({ _tag: 'VideoExportEncodingError', stage: 'setup' });
    expect(output.start).not.toHaveBeenCalled();
    expect(output.cancel).toHaveBeenCalledTimes(1);
    expect(source.close).toHaveBeenCalledTimes(1);
    expectReleased();
  });
  it.each(['start', 'add', 'finalize'] as const)(
    'exposes a typed %s error without masking its cause',
    async (operation) => {
      const { io, source, output } = mp4IO();
      const cause = new Error('Encoder broke');
      (operation === 'add' ? source.add : output[operation]).mockRejectedValueOnce(cause);
      await expect(renderMp4Effect(plan, io)).rejects.toMatchObject({
        _tag: 'VideoExportEncodingError',
        stage: operation === 'add' ? 'frame' : operation,
        cause,
      });
      expect(output.cancel).toHaveBeenCalledTimes(1);
      expectReleased();
    },
  );
  it.each(['svg', 'image', 'canvas'] as const)('identifies a failed frame and its %s stage', async (stage) => {
    const { io, output } = mp4IO();
    const cause = new Error('Rendering broke');
    if (stage === 'image') browser.decode.mockRejectedValueOnce(cause);
    if (stage === 'canvas')
      browser.draw.mockImplementationOnce(() => {
        throw cause;
      });
    await expect(
      renderMp4Effect(
        {
          ...plan,
          renderFrame: (index) => {
            if (stage === 'svg') throw cause;
            return plan.renderFrame(index);
          },
        },
        io,
      ),
    ).rejects.toMatchObject({ _tag: 'VideoExportRenderError', format: 'mp4', frame: 0, stage, cause });
    expect(output.cancel).toHaveBeenCalledTimes(1);
    expectReleased();
  });
  it('continues cleanup if source.close and output.cancel fail', async () => {
    const { io, source, output } = mp4IO();
    output.start.mockRejectedValueOnce(new Error('Original start error'));
    output.cancel.mockRejectedValueOnce(new Error('Cancel failed'));
    source.close.mockImplementationOnce(() => {
      throw new Error('Close failed');
    });
    await expect(renderMp4Effect(plan, io)).rejects.toMatchObject({
      stage: 'start',
      cause: { message: 'Original start error' },
    });
    expect(output.cancel).toHaveBeenCalledTimes(1);
    expect(source.close).toHaveBeenCalledTimes(1);
    expectReleased();
  });
  it('rejects empty output without reporting completion', async () => {
    const { io, output } = mp4IO();
    output.finalize.mockResolvedValueOnce(new Blob([], { type: 'video/mp4' }));
    const progress: number[] = [];
    await expect(renderMp4Effect(plan, io, { onProgress: (value) => progress.push(value) })).rejects.toMatchObject({
      _tag: 'VideoExportEncodingError',
      stage: 'output',
    });
    expect(progress).not.toContain(1);
    expectReleased();
  });
});

describe('WebM Effect resource ownership', () => {
  it('awaits stop data, releases every frame, listener, track and canvas on success', async () => {
    const progress: number[] = [];
    const blob = await recordAnimationWebMEffect(animation, { onProgress: (value) => progress.push(value) });
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toBe('video/webm;codecs=vp9');
    // Chrome can stall reading a GPU canvas back, which leaves the recording empty.
    expect(browser.contextSettings).toHaveBeenCalledWith({ willReadFrequently: true });
    expect(progress.at(-1)).toBe(1);
    expect(browser.images).toHaveLength(3);
    expect(recorders.at(-1)?.stopCalls).toBe(1);
    expect(recorders.at(-1)?.listeners.size).toBe(0);
    expect(browser.trackStop).toHaveBeenCalledTimes(1);
    expect(browser.otherTrackStop).toHaveBeenCalledTimes(1);
    expectReleased();
  });
  it('interrupts a pending decode and safely discards its late result', async () => {
    browser.decode.mockImplementationOnce(never);
    const controller = new AbortController();
    const pending = recordAnimationWebMEffect(animation, { signal: controller.signal });
    await vi.waitFor(() => expect(browser.images).toHaveLength(1));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(browser.trackStop).toHaveBeenCalledTimes(1);
    expect(recorders.at(-1)?.listeners.size).toBe(0);
    expectReleased();
  });
  it.each(['error', 'stop'] as const)('interrupts decoding immediately on an unexpected recorder %s', async (event) => {
    browser.decode.mockImplementationOnce(never);
    const pending = recordAnimationWebMEffect(animation);
    await vi.waitFor(() => expect(browser.images).toHaveLength(1));
    recorders.at(-1)!.dispatchEvent(new Event(event));
    await expect(pending).rejects.toMatchObject({ _tag: 'VideoExportEncodingError', stage: 'recording' });
    expect(recorders.at(-1)?.listeners.size).toBe(0);
    expect(browser.trackStop).toHaveBeenCalledTimes(1);
    expectReleased();
  });
  it('clears a real-time capture timer on cancellation', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const pending = recordAnimationWebMEffect({ ...animation, durationMs: 60_000 }, { signal: controller.signal });
    await vi.waitFor(() => expect(recorders.at(-1)?.state).toBe('recording'));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(vi.getTimerCount()).toBe(0);
    expect(recorders.at(-1)?.state).toBe('inactive');
    expectReleased();
  });
  it('can interrupt a recorder that never dispatches its final stop event', async () => {
    browser.emitStop = false;
    const controller = new AbortController();
    const progress: number[] = [];
    const pending = recordAnimationWebMEffect(animation, {
      signal: controller.signal,
      onProgress: (value) => progress.push(value),
    });
    await vi.waitFor(() => expect(recorders.at(-1)?.stopCalls).toBe(1));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(progress).not.toContain(1);
    expect(recorders.at(-1)?.listeners.size).toBe(0);
    expectReleased();
  });
  it.each(['context', 'videoTrack', 'recorder', 'start', 'decode', 'draw', 'stop', 'empty', 'headerOnly'] as const)(
    'cleans up after %s failure with a typed error',
    async (failure) => {
      if (failure === 'context') browser.context = false;
      if (failure === 'videoTrack') browser.videoTrack = false;
      if (failure === 'recorder') browser.recorderThrows = true;
      if (failure === 'start') browser.startThrows = true;
      if (failure === 'decode') browser.decode.mockRejectedValueOnce(new Error('Bad image'));
      if (failure === 'draw')
        browser.draw.mockImplementationOnce(() => {
          throw new Error('Draw failed');
        });
      if (failure === 'stop') browser.stopThrows = true;
      if (failure === 'empty') browser.empty = true;
      if (failure === 'headerOnly') browser.headerOnly = true;
      const tags = {
        context: 'VideoExportCapabilityError',
        videoTrack: 'VideoExportCapabilityError',
        recorder: 'VideoExportEncodingError',
        start: 'VideoExportEncodingError',
        decode: 'VideoExportRenderError',
        draw: 'VideoExportRenderError',
        stop: 'VideoExportEncodingError',
        empty: 'VideoExportEncodingError',
        headerOnly: 'VideoExportEncodingError',
      };
      await expect(recordAnimationWebMEffect(animation)).rejects.toMatchObject({ _tag: tags[failure], format: 'webm' });
      expect(browser.trackStop).toHaveBeenCalledTimes(failure === 'context' ? 0 : 1);
      expect(recorders.at(-1)?.listeners.size ?? 0).toBe(0);
      expectReleased();
    },
  );
});

it.each(['mp4', 'webm'] as const)('does not allocate resources for a pre-cancelled %s export', async (format) => {
  const controller = new AbortController();
  controller.abort();
  const { io } = mp4IO();
  const options: VideoExportOptions = { signal: controller.signal };
  await expect(
    format === 'mp4' ? renderMp4Effect(plan, io, options) : recordAnimationWebMEffect(animation, options),
  ).rejects.toMatchObject({ name: 'AbortError' });
  expect(io.createOutput).not.toHaveBeenCalled();
  expect(browser.images).toHaveLength(0);
  expect(recorders.at(-1)).toBeUndefined();
});

it.each(['mp4', 'webm'] as const)('cancels %s at each reported phase without reaching completion', async (format) => {
  for (const phase of ['preparing', 'rendering', 'finalizing'] as const) {
    const controller = new AbortController();
    const { io } = mp4IO();
    const progress: number[] = [];
    const options: VideoExportOptions = {
      signal: controller.signal,
      onPhase: (value) => {
        if (value === phase) controller.abort();
      },
      onProgress: (value) => progress.push(value),
    };
    await expect(
      format === 'mp4' ? renderMp4Effect(plan, io, options) : recordAnimationWebMEffect(animation, options),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(progress).not.toContain(1);
  }
});

it('cancels lazy loading promptly and detaches the abort listener before a late import rejection', async () => {
  const controller = new AbortController();
  const remove = vi.spyOn(controller.signal, 'removeEventListener');
  let reject!: (cause: Error) => void;
  const pending = loadVideoExporter(
    () =>
      new Promise<void>((_, fail) => {
        reject = fail;
      }),
    'mp4',
    controller.signal,
  );
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
  reject(new Error('Late module failure'));
  await Promise.resolve();
});

it('cleans the preparation listener even if the operation never settles', async () => {
  const controller = new AbortController();
  const remove = vi.spyOn(controller.signal, 'removeEventListener');
  const pending = abortable(never(), controller.signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
});
