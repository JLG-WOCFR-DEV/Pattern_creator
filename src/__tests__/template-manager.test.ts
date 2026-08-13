import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { ensureStarterTemplates } from '../app/starter-templates.js';
import { createTemplateId, loadTemplates, saveTemplate } from '../templates/template-manager.js';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
  clear() {
    this.values.clear();
  }
}

describe('template-manager', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: new MemoryStorage() });
  });

  it('creates unique ids even when saved in the same millisecond', () => {
    const ids = new Set(Array.from({ length: 8 }, () => createTemplateId()));
    expect(ids.size).toBe(8);
  });

  it('seeds six starter templates with distinct ids', () => {
    expect(ensureStarterTemplates(DEFAULT_CONFIG)).toBe(6);
    const templates = loadTemplates();
    expect(templates).toHaveLength(6);
    expect(new Set(templates.map((tmpl) => tmpl.id)).size).toBe(6);
    expect(ensureStarterTemplates(DEFAULT_CONFIG)).toBe(0);
  });

  it('reassigns colliding ids already stored', () => {
    localStorage.setItem(
      'pattern-creator-templates:v1',
      JSON.stringify([
        { id: 'template-dup', name: 'A', createdAt: 1, updatedAt: 1, config: DEFAULT_CONFIG },
        { id: 'template-dup', name: 'B', createdAt: 2, updatedAt: 2, config: DEFAULT_CONFIG },
      ]),
    );
    const templates = loadTemplates();
    expect(templates).toHaveLength(2);
    expect(new Set(templates.map((tmpl) => tmpl.id)).size).toBe(2);
    expect(templates.map((tmpl) => tmpl.name)).toEqual(['A', 'B']);
  });

  it('updates a template of the same name without minting a second row', () => {
    const first = saveTemplate('Dawn', DEFAULT_CONFIG);
    const second = saveTemplate('Dawn', { ...DEFAULT_CONFIG, seed: 'next' });
    expect(first?.id).toBe(second?.id);
    expect(loadTemplates()).toHaveLength(1);
    expect(loadTemplates()[0]?.config.seed).toBe('next');
  });
});
