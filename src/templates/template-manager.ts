import type { GeneratorConfig } from '../generator/types.js';
import { reportPersistFailure, safeStorageGet, safeStorageSet } from '../utils/safe-storage.js';
import { captureDocument } from './document-resources.js';

export type ConfigTemplate = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  config: GeneratorConfig;
};

const STORAGE_KEY = 'pattern-creator-templates:v1';

export function createTemplateId(): string {
  return `template-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isTemplate(value: unknown): value is ConfigTemplate {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Partial<ConfigTemplate>;
  return typeof record.id === 'string' && typeof record.name === 'string' && typeof record.config === 'object';
}

function uniquifyTemplates(templates: ConfigTemplate[]): { templates: ConfigTemplate[]; changed: boolean } {
  const seen = new Set<string>();
  let changed = false;
  const next = templates.map((tmpl) => {
    if (tmpl.id && !seen.has(tmpl.id)) {
      seen.add(tmpl.id);
      return tmpl;
    }
    changed = true;
    let id = createTemplateId();
    while (seen.has(id)) id = createTemplateId();
    seen.add(id);
    return { ...tmpl, id };
  });
  return { templates: next, changed };
}

export function loadTemplates(): ConfigTemplate[] {
  try {
    const data = safeStorageGet(STORAGE_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(isTemplate);
    const { templates, changed } = uniquifyTemplates(valid);
    if (changed) {
      reportPersistFailure(safeStorageSet(STORAGE_KEY, JSON.stringify(templates)));
    }
    return templates;
  } catch {
    return [];
  }
}

export function saveTemplate(name: string, config: GeneratorConfig): ConfigTemplate | null {
  config = captureDocument(config);
  try {
    const templates = loadTemplates();
    const now = Date.now();
    const existing = templates.find((t) => t.name === name);
    let tmpl: ConfigTemplate;
    if (existing) {
      tmpl = { ...existing, config, updatedAt: now };
      const idx = templates.findIndex((t) => t.id === tmpl.id);
      if (idx !== -1) templates[idx] = tmpl;
    } else {
      tmpl = {
        id: createTemplateId(),
        name,
        createdAt: now,
        updatedAt: now,
        config,
      };
      templates.push(tmpl);
    }
    const result = safeStorageSet(STORAGE_KEY, JSON.stringify(templates));
    reportPersistFailure(result);
    return result.ok ? tmpl : null;
  } catch {
    return null;
  }
}

export function deleteTemplate(id: string): void {
  try {
    const templates = loadTemplates().filter((t) => t.id !== id);
    reportPersistFailure(safeStorageSet(STORAGE_KEY, JSON.stringify(templates)));
  } catch {
    // ignore
  }
}
