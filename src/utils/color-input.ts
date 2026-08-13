/** Native `<input type="color">` only accepts `#rrggbb`. Looks store 8-digit hex with alpha. */

const RGB_HEX = /^#([\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/iu;

function expandShortRgb(hex: string): string {
  return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`.toLowerCase();
}

export function toColorInputValue(color: string): string {
  const value = color.trim();
  if (!RGB_HEX.test(value)) return '#000000';
  if (value.length === 4) return expandShortRgb(value);
  return value.slice(0, 7).toLowerCase();
}

export function applyColorInputValue(nextRgb: string, previous: string): string {
  const rgb = toColorInputValue(nextRgb);
  const prior = previous.trim();
  if (RGB_HEX.test(prior) && prior.length === 9) {
    return `${rgb}${prior.slice(7).toLowerCase()}`;
  }
  return rgb;
}
