import { describe, expect, it } from 'vitest';
import { exportBaseName, formatExportTimestamp, pad2 } from '../app/export-names.js';

describe('export names', () => {
  it('pads single-digit date parts', () => {
    expect(pad2(3)).toBe('03');
    expect(pad2(12)).toBe('12');
  });

  it('formats a stable timestamp', () => {
    expect(formatExportTimestamp(new Date(2026, 7, 13, 9, 5, 7))).toBe('20260813-090507');
  });

  it('omits the clock stamp for seamless tiles', () => {
    const now = new Date(2026, 0, 1, 0, 0, 0);
    expect(exportBaseName({ seed: 'abc', seamless: { enabled: true, preview: true, mode: 'wrap' } }, now)).toBe(
      'pattern-abc',
    );
    expect(exportBaseName({ seed: 'abc', seamless: { enabled: false, preview: true, mode: 'gutter' } }, now)).toBe(
      'pattern-abc-20260101-000000',
    );
  });
});
