import { describe, expect, it } from 'vitest';
import { buildZipStore, crc32 } from '../export/zip.js';

describe('zip STORE archive', () => {
  it('writes a PK-signed archive that contains both entries', () => {
    const hello = new TextEncoder().encode('hello');
    const zip = buildZipStore([
      { name: 'a.txt', bytes: hello },
      { name: 'nested/b.json', bytes: new TextEncoder().encode('{"ok":true}') },
    ]);
    const asText = new TextDecoder().decode(zip);
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(asText).toContain('a.txt');
    expect(asText).toContain('nested/b.json');
    expect(asText).toContain('hello');
    expect(crc32(hello)).toBe(0x3610a686);
  });
});
