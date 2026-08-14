import { memo } from 'react';
import * as stylex from '@stylexjs/stylex';
import { panelStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { DEFAULT_ENABLED_PATTERNS } from '../app-config.js';
import { CanvasGridPanel } from '../panels/CanvasGridPanel.js';
import { CellBackgroundPanel } from '../panels/CellBackgroundPanel.js';
import { DepthLayersPanel } from '../panels/DepthLayersPanel.js';
import { TextPanel } from '../panels/TextPanel.js';
import { TemplateManager } from '../TemplateManager.js';
import { useWorkspaceConfig } from './workspace-contexts.js';
import type { WorkspaceSidebarProps } from './types.js';

export const AdvancedControls = memo(function AdvancedControls({
  mode,
  onOpenCatalog,
  setMode,
}: Pick<WorkspaceSidebarProps, 'mode' | 'onOpenCatalog' | 'setMode'>) {
  const {
    canvasPreset,
    config,
    configRef,
    handlers,
    onLoadTemplate,
    onRandomSeed,
    setCanvasPreset,
    setShowSeamGrid,
    showSeamGrid,
  } = useWorkspaceConfig();

  return (
    <details id="create-step-advanced" {...stylex.props(workspaceStyles.advanced, workspaceStyles.createStepAnchor)}>
      <summary {...stylex.props(workspaceStyles.advancedSummary)}>Advanced controls</summary>
      <TemplateManager config={config} onLoad={onLoadTemplate} />
      <div {...stylex.props(panelStyles.panel)}>
        <CanvasGridPanel
          canvasPreset={canvasPreset}
          config={config}
          configRef={configRef}
          handleRandomSeed={onRandomSeed}
          handlers={handlers}
          setCanvasPreset={setCanvasPreset}
          setMode={setMode}
          setShowSeamGrid={setShowSeamGrid}
          showCanvasGrid={mode === 'live'}
          showSeamGrid={showSeamGrid}
        />
        {mode === 'live' && (
          <>
            <CellBackgroundPanel config={config} handlers={handlers} />
            <TextPanel config={config} handlers={handlers} />
            <DepthLayersPanel
              config={config}
              configRef={configRef}
              defaultEnabledPatterns={DEFAULT_ENABLED_PATTERNS}
              handlers={handlers}
              setCatalogOpen={(open) => open && onOpenCatalog()}
            />
          </>
        )}
      </div>
    </details>
  );
});
