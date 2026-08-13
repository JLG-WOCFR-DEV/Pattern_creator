import type { GeneratorConfig } from '../generator/types.js';

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatExportTimestamp(date: Date): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;
}

export function exportBaseName(config: Pick<GeneratorConfig, 'seed' | 'seamless'>, now = new Date()): string {
  return config.seamless.enabled ? `pattern-${config.seed}` : `pattern-${config.seed}-${formatExportTimestamp(now)}`;
}
