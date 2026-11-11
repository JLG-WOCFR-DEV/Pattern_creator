import { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import type { GeneratorConfig } from '../generator/types.js';
import { loadTemplates, saveTemplate, deleteTemplate, type ConfigTemplate } from '../templates/template-manager.js';
import { useCollectionRefresh } from './hooks/useCollectionRefresh.js';
import { panelStyles, buttonStyles, templateStyles } from '../styles/components.stylex';

interface TemplateManagerProps {
  config: GeneratorConfig;
  onLoad: (tmpl: ConfigTemplate) => void;
}

export function TemplateManager({ config, onLoad }: TemplateManagerProps) {
  const [templates, setTemplates] = useState(() => loadTemplates());
  useCollectionRefresh('templates', () => setTemplates(loadTemplates()));
  const [saveName, setSaveName] = useState('');
  const [showSave, setShowSave] = useState(false);

  const handleSave = () => {
    const name = saveName.trim() || `Template ${templates.length + 1}`;
    saveTemplate(name, config);
    setTemplates(loadTemplates());
    setSaveName('');
    setShowSave(false);
  };

  const handleDelete = (id: string) => {
    deleteTemplate(id);
    setTemplates(loadTemplates());
  };

  const handleLoad = (tmpl: ConfigTemplate) => {
    onLoad(tmpl);
  };

  return (
    <div {...stylex.props(panelStyles.panel)}>
      <div {...stylex.props(panelStyles.panelTitleRow)}>
        <span {...stylex.props(panelStyles.panelTitle)}>Templates</span>
        <Button {...stylex.props(buttonStyles.iconBtn)} onClick={() => setShowSave(!showSave)}>
          {showSave ? '✕' : '+'}
        </Button>
      </div>
      {showSave && (
        <div {...stylex.props(templateStyles.saveRow)}>
          <input
            {...stylex.props(templateStyles.nameInput)}
            type="text"
            placeholder="Template name…"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
          />
          <Button {...stylex.props(buttonStyles.saveBtn)} onClick={handleSave}>
            Save
          </Button>
        </div>
      )}
      {templates.length === 0 ? (
        <div {...stylex.props(templateStyles.emptyState)}>
          <span {...stylex.props(templateStyles.emptyTitle)}>No saved templates yet</span>
          <span {...stylex.props(templateStyles.empty)}>
            Starter looks seed on first launch. Save the current config to reuse it later.
          </span>
          <Button {...stylex.props(buttonStyles.base, buttonStyles.primary)} onClick={() => setShowSave(true)}>
            Save current as template
          </Button>
        </div>
      ) : (
        <div {...stylex.props(templateStyles.list)}>
          {templates.map((tmpl) => (
            <div key={tmpl.id} {...stylex.props(templateStyles.item)}>
              <Button {...stylex.props(templateStyles.loadBtn)} onClick={() => handleLoad(tmpl)}>
                {tmpl.name}
              </Button>
              <Button {...stylex.props(buttonStyles.deleteBtn)} onClick={() => handleDelete(tmpl.id)} title="Delete">
                ✕
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
