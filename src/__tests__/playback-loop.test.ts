import { describe, expect, it, vi } from 'vitest';
import {
  SLIDESHOW_HOLD_MS,
  startComparisonLoop,
  startPlaybackLoop,
  type PlaybackLoopHost,
} from '../app/motion/playback-loop.js';
import { comparisonFrameIntervalMs, previewFrameIntervalMs } from '../app/performance-mode.js';

interface FakeHost extends PlaybackLoopHost {
  advanceBy: (ms: number) => void;
  runNextFrame: (deltaMs?: number) => boolean;
  setHidden: (hidden: boolean) => void;
  pendingFrameCount: () => number;
  pendingTimerCount: () => number;
}

function createFakeHost(): FakeHost {
  let currentTime = 0;
  let hidden = false;
  let nextFrameId = 1;
  let nextTimerId = 1;
  const frames = new Map<number, () => void>();
  const timers = new Map<number, { runAt: number; cb: () => void }>();
  const visibilityListeners = new Set<() => void>();

  const flushTimersUpTo = (targetTime: number) => {
    while (true) {
      let earliestId: number | null = null;
      let earliestTime = Number.POSITIVE_INFINITY;
      for (const [id, entry] of timers) {
        if (entry.runAt <= targetTime && entry.runAt < earliestTime) {
          earliestTime = entry.runAt;
          earliestId = id;
        }
      }
      if (earliestId === null) break;
      const entry = timers.get(earliestId)!;
      timers.delete(earliestId);
      currentTime = entry.runAt;
      entry.cb();
    }
  };

  return {
    now: () => currentTime,
    requestFrame: (callback) => {
      const id = nextFrameId++;
      frames.set(id, callback);
      return id;
    },
    cancelFrame: (id) => {
      frames.delete(id);
    },
    setTimer: (callback, ms) => {
      const id = nextTimerId++;
      timers.set(id, { runAt: currentTime + ms, cb: callback });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimer: (id) => {
      if (id !== undefined) timers.delete(id as unknown as number);
    },
    isHidden: () => hidden,
    subscribeVisibility: (onChange) => {
      visibilityListeners.add(onChange);
      return () => visibilityListeners.delete(onChange);
    },
    runNextFrame: (deltaMs = 0) => {
      if (deltaMs > 0) {
        const target = currentTime + deltaMs;
        flushTimersUpTo(target);
        currentTime = target;
      }
      const next = frames.entries().next();
      if (next.done) return false;
      const [id, cb] = next.value;
      frames.delete(id);
      cb();
      return true;
    },
    advanceBy: (ms) => {
      const target = currentTime + ms;
      flushTimersUpTo(target);
      currentTime = target;
    },
    setHidden: (nextHidden) => {
      hidden = nextHidden;
      for (const listener of visibilityListeners) listener();
    },
    pendingFrameCount: () => frames.size,
    pendingTimerCount: () => timers.size,
  };
}

describe('startPlaybackLoop', () => {
  it('waits 800 ms at the end of a slideshow slide before committing the next seed and replaying from 0', () => {
    const host = createFakeHost();
    const emittedFrames: number[] = [];
    const uiUpdates: number[] = [];
    const seeds: string[] = [];
    let playheadRef = 0;
    const activeLoop = { stop: () => {} };

    const mountLoop = (durationMs: number) => {
      activeLoop.stop();
      activeLoop.stop = startPlaybackLoop(
        {
          durationMs,
          repeats: false,
          isSlideshow: true,
          initialPlayhead: playheadRef,
          getFrameIntervalMs: () => 0,
          onFrame: (p) => {
            playheadRef = p;
            emittedFrames.push(p);
          },
          onUiPlayhead: (p) => {
            uiUpdates.push(p);
          },
          onSlideshowAdvance: () => {
            playheadRef = 0;
            seeds.push(`seed-${seeds.length + 1}`);
            // Simulate React re-running the effect with a new clip reference when commitConfig updates the seed.
            mountLoop(durationMs);
            return 0;
          },
          onComplete: vi.fn<() => void>(),
        },
        host,
      );
    };

    mountLoop(1000);

    // Play through the first slide from 0 to 1.
    expect(host.runNextFrame(250)).toBe(true);
    expect(playheadRef).toBeCloseTo(0.25, 5);
    expect(host.runNextFrame(500)).toBe(true);
    expect(playheadRef).toBeCloseTo(0.75, 5);
    expect(seeds).toHaveLength(0);

    // Reach end of clip (1000 ms): must settle at 1 and hold for 800 ms without advancing seed yet.
    expect(host.runNextFrame(250)).toBe(true);
    expect(playheadRef).toBe(1);
    expect(uiUpdates.at(-1)).toBe(1);
    expect(seeds).toHaveLength(0);
    expect(host.pendingTimerCount()).toBe(1);
    expect(host.pendingFrameCount()).toBe(0);

    // 799 ms later: still holding on the settled slide.
    host.advanceBy(SLIDESHOW_HOLD_MS - 1);
    expect(seeds).toHaveLength(0);
    expect(playheadRef).toBe(1);

    // At 800 ms: seed advances once and the restarted loop replays cleanly from 0.
    host.advanceBy(1);
    expect(seeds).toEqual(['seed-1']);
    expect(playheadRef).toBe(0);
    expect(host.pendingFrameCount()).toBe(1);

    // Next frame of slide 2 plays from near 0 (not immediately triggering another seed).
    expect(host.runNextFrame(100)).toBe(true);
    expect(playheadRef).toBeCloseTo(0.1, 5);
    expect(seeds).toEqual(['seed-1']);

    activeLoop.stop();
  });

  it('throttles UI playhead state updates while keeping direct SVG frame updates smooth', () => {
    const host = createFakeHost();
    let frameCount = 0;
    let uiCount = 0;

    const stop = startPlaybackLoop(
      {
        durationMs: 1000,
        repeats: false,
        isSlideshow: false,
        initialPlayhead: 0,
        getFrameIntervalMs: () => 0,
        onFrame: () => {
          frameCount += 1;
        },
        onUiPlayhead: () => {
          uiCount += 1;
        },
        onSlideshowAdvance: () => 0,
        onComplete: vi.fn<() => void>(),
      },
      host,
    );

    // Drive 119 frames at ~120 Hz (8.33 ms each).
    for (let i = 0; i < 119; i++) {
      host.runNextFrame(1000 / 120);
    }

    expect(frameCount).toBe(119);
    // UI updates are throttled to ~15 Hz (~15 updates per second, far fewer than 119).
    expect(uiCount).toBeGreaterThanOrEqual(12);
    expect(uiCount).toBeLessThanOrEqual(18);
    stop();
  });

  it('caps preview frame emissions to 24 fps in light mode', () => {
    const host = createFakeHost();
    let frameCount = 0;

    const stop = startPlaybackLoop(
      {
        durationMs: 1000,
        repeats: false,
        isSlideshow: false,
        initialPlayhead: 0,
        getFrameIntervalMs: () => previewFrameIntervalMs('light'),
        onFrame: () => {
          frameCount += 1;
        },
        onUiPlayhead: vi.fn<(playhead: number) => void>(),
        onSlideshowAdvance: () => 0,
        onComplete: vi.fn<() => void>(),
      },
      host,
    );

    // Drive 59 frames at 60 Hz (~16.67 ms each).
    for (let i = 0; i < 59; i++) {
      host.runNextFrame(1000 / 60);
    }

    expect(frameCount).toBeGreaterThanOrEqual(20);
    expect(frameCount).toBeLessThanOrEqual(26);
    stop();
  });

  it('pauses rAF and slideshow hold when document.hidden is true and resumes on visibility', () => {
    const host = createFakeHost();
    let lastPlayhead = 0;
    const onComplete = vi.fn<() => void>();

    const stop = startPlaybackLoop(
      {
        durationMs: 1000,
        repeats: false,
        isSlideshow: false,
        initialPlayhead: 0,
        getFrameIntervalMs: () => 0,
        onFrame: (p) => {
          lastPlayhead = p;
        },
        onUiPlayhead: vi.fn<(playhead: number) => void>(),
        onSlideshowAdvance: () => 0,
        onComplete,
      },
      host,
    );

    host.runNextFrame(400);
    expect(lastPlayhead).toBeCloseTo(0.4, 5);
    expect(host.pendingFrameCount()).toBe(1);

    // Hide document: rAF must be cancelled immediately.
    host.setHidden(true);
    expect(host.pendingFrameCount()).toBe(0);

    // Time passes while hidden (5 seconds), nothing advances.
    host.advanceBy(5000);
    expect(lastPlayhead).toBeCloseTo(0.4, 5);
    expect(onComplete).not.toHaveBeenCalled();

    // Unhide document: playback resumes cleanly from 0.4, not jumping to 1.
    host.setHidden(false);
    expect(host.pendingFrameCount()).toBe(1);
    host.runNextFrame(100);
    expect(lastPlayhead).toBeCloseTo(0.5, 5);
    expect(onComplete).not.toHaveBeenCalled();

    stop();
  });
});

describe('startComparisonLoop', () => {
  it('pauses when document.hidden is true and caps fps more aggressively in light mode', () => {
    const host = createFakeHost();
    const ticksFull: number[] = [];
    const stopFull = startComparisonLoop(
      {
        durationMs: 3200,
        initialTimeMs: 0,
        getFrameIntervalMs: () => comparisonFrameIntervalMs('full'),
        onTick: (elapsed) => ticksFull.push(elapsed),
      },
      host,
    );

    for (let i = 0; i < 60; i++) {
      host.runNextFrame(1000 / 60);
    }
    expect(ticksFull.length).toBeGreaterThanOrEqual(11);
    expect(ticksFull.length).toBeLessThanOrEqual(14);

    host.setHidden(true);
    expect(host.pendingFrameCount()).toBe(0);
    host.advanceBy(2000);
    const countWhileHidden = ticksFull.length;

    host.setHidden(false);
    expect(host.pendingFrameCount()).toBe(1);
    host.runNextFrame(100);
    expect(ticksFull.length).toBe(countWhileHidden + 1);
    stopFull();

    const lightHost = createFakeHost();
    const ticksLight: number[] = [];
    const stopLight = startComparisonLoop(
      {
        durationMs: 3200,
        initialTimeMs: 0,
        getFrameIntervalMs: () => comparisonFrameIntervalMs('light'),
        onTick: (elapsed) => ticksLight.push(elapsed),
      },
      lightHost,
    );

    for (let i = 0; i < 60; i++) {
      lightHost.runNextFrame(1000 / 60);
    }
    expect(ticksLight.length).toBeLessThan(ticksFull.length);
    expect(ticksLight.length).toBeGreaterThanOrEqual(7);
    expect(ticksLight.length).toBeLessThanOrEqual(10);
    stopLight();
  });
});
