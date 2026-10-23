import { describe, expect, it, vi } from 'vitest';
import { bytesToBase64 } from '../utils/base64.js';

describe('byte base64 encoding', () => {
  it('encodes empty, Unicode and large payloads without changing their bytes', () => {
    for (const text of ['', '<svg>été — 日本語 🎨</svg>', 'é🎨'.repeat(50_000)]) {
      const bytes = new TextEncoder().encode(text);
      const decoded = Uint8Array.from(atob(bytesToBase64(bytes)), (character) => character.charCodeAt(0));
      expect(new TextDecoder().decode(decoded)).toBe(text);
    }
  });

  it('uses the native encoder when available', () => {
    const bytes = new Uint8Array([0, 127, 128, 255]);
    const toBase64 = vi.fn<() => string>(() => 'AH+A/w==');
    Object.defineProperty(bytes, 'toBase64', { value: toBase64 });

    expect(bytesToBase64(bytes)).toBe('AH+A/w==');
    expect(toBase64).toHaveBeenCalledExactlyOnceWith();
  });

  it('preserves byte-equivalent output without native base64 support', () => {
    for (const text of ['', '<svg>été — 日本語 🎨</svg>', 'é🎨'.repeat(50_000)]) {
      const bytes = new TextEncoder().encode(text);
      Object.defineProperty(bytes, 'toBase64', { value: undefined });

      const decoded = Uint8Array.from(atob(bytesToBase64(bytes)), (character) => character.charCodeAt(0));
      expect(new TextDecoder().decode(decoded)).toBe(text);
    }
  });
});
