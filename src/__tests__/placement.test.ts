import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { applyPlacement, isInstantPlacement } from '../app/placement.js';
import { applyUsagePreset } from '../app/usage-presets.js';
import { resolveMotionPhase } from '../app/motion-phase.js';
import { normalizeConfig } from '../templates/config-schema.js';

describe('placement vs icon pack', () => {
  it('toggles instant without touching iconMode or the reveal recipe', () => {
    const instant = applyPlacement(DEFAULT_CONFIG, 'instant');
    expect(instant.motion.placement).toBe('instant');
    expect(instant.iconMode).toBe(DEFAULT_CONFIG.iconMode);
    expect(instant.motion.reveal.recipe).toBe(DEFAULT_CONFIG.motion.reveal.recipe);
    expect(isInstantPlacement(instant)).toBe(true);
    expect(applyPlacement(instant, 'instant')).toBe(instant);
  });

  it('keeps Instant when a look applies its own reveal recipe', () => {
    const instant = applyPlacement(DEFAULT_CONFIG, 'instant');
    const dawn = applyUsagePreset(instant, 'soft-dawn');
    expect(dawn.config.motion.placement).toBe('instant');
    expect(dawn.config.motion.reveal.recipe).toBe('cell-fill');
    expect(dawn.config.iconMode).toBe(instant.iconMode);
  });

  it('treats Instant as a placed Hold on the timeline', () => {
    const instant = applyPlacement(DEFAULT_CONFIG, 'instant');
    expect(resolveMotionPhase(instant, 0.2)).toBe('hold');
  });

  it('fills missing placement as Reveal from defaults', () => {
    const legacy = structuredClone(DEFAULT_CONFIG);
    delete (legacy.motion as { placement?: unknown }).placement;
    const result = normalizeConfig(legacy, DEFAULT_CONFIG);
    expect(result?.motion.placement).toBe('reveal');
  });
});
