export const SLIDESHOW_HOLD_MS = 800;
export const UI_PLAYHEAD_INTERVAL_MS = 1000 / 15;

export interface PlaybackLoopHost {
  now: () => number;
  requestFrame: (callback: () => void) => number;
  cancelFrame: (id: number) => void;
  setTimer: (callback: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer: (id: ReturnType<typeof setTimeout> | undefined) => void;
  isHidden: () => boolean;
  subscribeVisibility: (onChange: () => void) => () => void;
}

export function createBrowserPlaybackHost(): PlaybackLoopHost {
  return {
    now: () => performance.now(),
    requestFrame: (callback) => requestAnimationFrame(() => callback()),
    cancelFrame: (id) => cancelAnimationFrame(id),
    setTimer: (callback, ms) => setTimeout(callback, ms),
    clearTimer: (id) => clearTimeout(id),
    isHidden: () => (typeof document !== 'undefined' ? document.hidden : false),
    subscribeVisibility: (onChange) => {
      if (typeof document === 'undefined') return () => {};
      document.addEventListener('visibilitychange', onChange);
      return () => document.removeEventListener('visibilitychange', onChange);
    },
  };
}

export interface PlaybackLoopOptions {
  durationMs: number;
  repeats: boolean;
  isSlideshow: boolean;
  initialPlayhead: number;
  /** Minimum ms between preview frame emissions (0 = uncapped native rAF). */
  getFrameIntervalMs: () => number;
  /** Minimum ms between throttled React UI playhead updates. */
  uiIntervalMs?: number;
  /** Called on every rendered preview frame (drives direct SVG patching). */
  onFrame: (playhead: number) => void;
  /** Called at throttled intervals and at clip endpoints (0, 1) to sync React UI state. */
  onUiPlayhead: (playhead: number) => void;
  /** Called after the 800 ms slideshow hold; returns the starting playhead for the next slide. */
  onSlideshowAdvance: () => number;
  /** Called when a one-shot clip reaches the end. */
  onComplete: () => void;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Drives preview playback with direct frame updates, throttled UI state updates,
 * optional FPS capping, visibility pausing, and a stable 800 ms slideshow hold.
 */
export function startPlaybackLoop(
  options: PlaybackLoopOptions,
  host: PlaybackLoopHost = createBrowserPlaybackHost(),
): () => void {
  const uiIntervalMs = options.uiIntervalMs ?? UI_PLAYHEAD_INTERVAL_MS;
  let playhead = clamp01(options.initialPlayhead);
  let startTime = host.now() - playhead * options.durationMs;
  let lastRenderTime = Number.NEGATIVE_INFINITY;
  let lastUiTime = Number.NEGATIVE_INFINITY;
  let frameId = 0;
  let slideshowTimer: ReturnType<typeof setTimeout> | undefined;
  let waitingSlideshow = false;
  let stopped = false;

  const pause = () => {
    if (frameId !== 0) {
      host.cancelFrame(frameId);
      frameId = 0;
    }
    if (slideshowTimer !== undefined) {
      host.clearTimer(slideshowTimer);
      slideshowTimer = undefined;
    }
  };

  const scheduleHold = () => {
    waitingSlideshow = true;
    playhead = 1;
    options.onFrame(1);
    options.onUiPlayhead(1);
    slideshowTimer = host.setTimer(() => {
      slideshowTimer = undefined;
      if (stopped || host.isHidden()) return;
      waitingSlideshow = false;
      const nextPlayhead = clamp01(options.onSlideshowAdvance());
      if (stopped) return;
      playhead = nextPlayhead;
      startTime = host.now() - playhead * options.durationMs;
      lastRenderTime = Number.NEGATIVE_INFINITY;
      lastUiTime = Number.NEGATIVE_INFINITY;
      options.onFrame(playhead);
      frameId = host.requestFrame(tick);
    }, SLIDESHOW_HOLD_MS);
  };

  const tick = () => {
    frameId = 0;
    if (stopped || host.isHidden()) return;
    const now = host.now();
    const elapsed = now - startTime;
    if (elapsed < options.durationMs) {
      const frameIntervalMs = options.getFrameIntervalMs();
      if (frameIntervalMs <= 0 || now - lastRenderTime >= frameIntervalMs) {
        lastRenderTime = now;
        playhead = options.durationMs > 0 ? clamp01(elapsed / options.durationMs) : 1;
        options.onFrame(playhead);
        if (now - lastUiTime >= uiIntervalMs) {
          lastUiTime = now;
          options.onUiPlayhead(playhead);
        }
      }
      frameId = host.requestFrame(tick);
      return;
    }

    if (options.isSlideshow) {
      scheduleHold();
      return;
    }

    if (options.repeats) {
      startTime = now;
      playhead = 0;
      lastRenderTime = now;
      lastUiTime = now;
      options.onFrame(0);
      options.onUiPlayhead(0);
      frameId = host.requestFrame(tick);
      return;
    }

    playhead = 1;
    options.onFrame(1);
    options.onUiPlayhead(1);
    options.onComplete();
  };

  const start = () => {
    if (stopped || host.isHidden()) return;
    if (options.isSlideshow && waitingSlideshow) {
      scheduleHold();
      return;
    }
    startTime = host.now() - playhead * options.durationMs;
    lastRenderTime = Number.NEGATIVE_INFINITY;
    lastUiTime = Number.NEGATIVE_INFINITY;
    frameId = host.requestFrame(tick);
  };

  const unsubscribeVisibility = host.subscribeVisibility(() => {
    if (stopped) return;
    if (host.isHidden()) {
      pause();
    } else {
      start();
    }
  });

  if (!host.isHidden()) {
    start();
  }

  return () => {
    stopped = true;
    pause();
    unsubscribeVisibility();
  };
}

export interface ComparisonLoopOptions {
  durationMs: number;
  initialTimeMs: number;
  getFrameIntervalMs: () => number;
  onTick: (elapsedMs: number) => void;
}

/**
 * Drives the Variation Lab comparison loop with frame throttling and automatic
 * pause/resume when the document becomes hidden.
 */
export function startComparisonLoop(
  options: ComparisonLoopOptions,
  host: PlaybackLoopHost = createBrowserPlaybackHost(),
): () => void {
  let elapsedMs = options.durationMs > 0 ? options.initialTimeMs % options.durationMs : 0;
  let startTime = host.now() - elapsedMs;
  let lastFrameTime = Number.NEGATIVE_INFINITY;
  let frameId = 0;
  let stopped = false;

  const pause = () => {
    if (frameId !== 0) {
      host.cancelFrame(frameId);
      frameId = 0;
    }
  };

  const tick = () => {
    frameId = 0;
    if (stopped || host.isHidden()) return;
    const now = host.now();
    elapsedMs = options.durationMs > 0 ? (now - startTime) % options.durationMs : 0;
    const frameIntervalMs = options.getFrameIntervalMs();
    if (now - lastFrameTime >= frameIntervalMs) {
      lastFrameTime = now;
      options.onTick(elapsedMs);
    }
    frameId = host.requestFrame(tick);
  };

  const start = () => {
    if (stopped || host.isHidden()) return;
    startTime = host.now() - elapsedMs;
    lastFrameTime = Number.NEGATIVE_INFINITY;
    frameId = host.requestFrame(tick);
  };

  const unsubscribeVisibility = host.subscribeVisibility(() => {
    if (stopped) return;
    if (host.isHidden()) {
      pause();
    } else {
      start();
    }
  });

  if (!host.isHidden()) {
    start();
  }

  return () => {
    stopped = true;
    pause();
    unsubscribeVisibility();
  };
}
