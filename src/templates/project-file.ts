import type { GeneratorConfig } from '../generator/types.js';
import type { BrandPreviewMark } from '../brand-kit/preview-logo.js';
import { sanitizeBrandLogo } from '../brand-kit/logo.js';
import { captureDocument } from './document-resources.js';
import { migrate, normalizeConfig, wrapConfig } from './config-schema.js';

export const PROJECT_FILE_VERSION = 1;
export const MAX_PROJECT_FILE_CHARS = 8_000_000;

export function createProjectFile(config: GeneratorConfig, logo?: BrandPreviewMark | null) {
  return {
    kind: 'pattern-creator-project',
    version: PROJECT_FILE_VERSION,
    document: wrapConfig(captureDocument(config)),
    ...(logo ? { logo } : {}),
  };
}

export function parseProjectFile(
  text: string,
  defaults: GeneratorConfig,
): { config: GeneratorConfig; logo: BrandPreviewMark | null } {
  if (text.length > MAX_PROJECT_FILE_CHARS) throw new Error('Project file exceeds 8 MB.');
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || !('kind' in value) || value.kind !== 'pattern-creator-project') {
    throw new Error('Choose a Pattern Creator project file (.pattern.json).');
  }
  const raw = value as Record<string, unknown>;
  if (raw.version !== PROJECT_FILE_VERSION) throw new Error('This project version is not supported.');
  const migrated = migrate(raw.document);
  if (!migrated.ok) throw new Error('This project uses an unsupported document version.');
  const source = migrated.config as Partial<GeneratorConfig> | null;
  if (!source || typeof source.seed !== 'string' || !source.canvas || !source.grid)
    throw new Error('The project document is incomplete.');
  const config = normalizeConfig(source, defaults);
  if (!config || (source.resources && !config.resources)) throw new Error('The project resources are invalid.');
  let logo: BrandPreviewMark | null = null;
  if (raw.logo !== undefined) {
    const mark = raw.logo as BrandPreviewMark;
    if (
      !mark?.logo ||
      typeof mark.logo.svg !== 'string' ||
      typeof mark.logo.name !== 'string' ||
      !['tl', 'tr', 'bl', 'br'].includes(mark.corner)
    ) {
      throw new Error('The project logo is invalid.');
    }
    logo = { logo: sanitizeBrandLogo(mark.logo.svg, mark.logo.name), corner: mark.corner };
  }
  return { config, logo };
}
