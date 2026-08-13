import type { GeneratorConfig } from '../generator/types.js';

export type ConfigTemplate = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  config: GeneratorConfig;
};

const STORAGE_KEY = 'pattern-creator-templates:v1';

export function loadTemplates(): ConfigTemplate[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTemplate(name: string, config: GeneratorConfig): ConfigTemplate | null {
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
        id: `template-${now}`,
        name,
        createdAt: now,
        updatedAt: now,
        config,
      };
      templates.push(tmpl);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
    return tmpl;
  } catch {
    return null;
  }
}

export function deleteTemplate(id: string): void {
  try {
    const templates = loadTemplates().filter((t) => t.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
  } catch {
    // ignore
  }
}
