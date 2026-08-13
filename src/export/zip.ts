/** Uncompressed ZIP (STORE). Enough for a local brand pack without a dependency. */

const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index++) {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) {
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  CRC_TABLE[index] = crc >>> 0;
}

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index++) {
    crc = CRC_TABLE[(crc ^ bytes[index]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export type ZipEntry = {
  name: string;
  bytes: Uint8Array;
};

function encodeUtf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function u16(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function u32(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

/** Build a ZIP archive using STORE (no compression). */
export function buildZipStore(entries: readonly ZipEntry[]): Uint8Array {
  const files = entries.map((entry) => {
    const name = encodeUtf8(entry.name.replaceAll('\\', '/'));
    const crc = crc32(entry.bytes);
    return { name, crc, bytes: entry.bytes };
  });

  let localSize = 0;
  for (const file of files) {
    localSize += 30 + file.name.length + file.bytes.length;
  }
  let centralSize = 0;
  for (const file of files) {
    centralSize += 46 + file.name.length;
  }

  const out = new Uint8Array(localSize + centralSize + 22);
  let cursor = 0;
  const localOffsets: number[] = [];

  for (const file of files) {
    localOffsets.push(cursor);
    u32(out, cursor, 0x04034b50);
    u16(out, cursor + 4, 20);
    u16(out, cursor + 6, 1 << 11);
    u16(out, cursor + 8, 0);
    u16(out, cursor + 10, 0);
    u16(out, cursor + 12, 0);
    u32(out, cursor + 14, file.crc);
    u32(out, cursor + 18, file.bytes.length);
    u32(out, cursor + 22, file.bytes.length);
    u16(out, cursor + 26, file.name.length);
    u16(out, cursor + 28, 0);
    out.set(file.name, cursor + 30);
    out.set(file.bytes, cursor + 30 + file.name.length);
    cursor += 30 + file.name.length + file.bytes.length;
  }

  const centralStart = cursor;
  for (const [index, file] of files.entries()) {
    u32(out, cursor, 0x02014b50);
    u16(out, cursor + 4, 20);
    u16(out, cursor + 6, 20);
    u16(out, cursor + 8, 1 << 11);
    u16(out, cursor + 10, 0);
    u16(out, cursor + 12, 0);
    u16(out, cursor + 14, 0);
    u32(out, cursor + 16, file.crc);
    u32(out, cursor + 20, file.bytes.length);
    u32(out, cursor + 24, file.bytes.length);
    u16(out, cursor + 28, file.name.length);
    u16(out, cursor + 30, 0);
    u16(out, cursor + 32, 0);
    u16(out, cursor + 34, 0);
    u16(out, cursor + 36, 0);
    u32(out, cursor + 38, 0);
    u32(out, cursor + 42, localOffsets[index]!);
    out.set(file.name, cursor + 46);
    cursor += 46 + file.name.length;
  }

  u32(out, cursor, 0x06054b50);
  u16(out, cursor + 4, 0);
  u16(out, cursor + 6, 0);
  u16(out, cursor + 8, files.length);
  u16(out, cursor + 10, files.length);
  u32(out, cursor + 12, cursor - centralStart);
  u32(out, cursor + 16, centralStart);
  u16(out, cursor + 20, 0);
  return out;
}

export function zipBlob(entries: readonly ZipEntry[]): Blob {
  const bytes = buildZipStore(entries);
  return new Blob([bytes.slice().buffer], { type: 'application/zip' });
}
