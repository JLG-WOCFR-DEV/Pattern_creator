import { useState } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { exportVariantsAsPng } from '../batch-export.js';
import { createComparisonVariants } from '../comparison-variants.js';
import { useWorkspaceConfig } from './workspace-contexts.js';
import type { WorkspaceSidebarProps } from './types.js';

export function CompareContextPanel({
  onCloseComparator,
  onStatusMessage,
}: Pick<WorkspaceSidebarProps, 'onCloseComparator' | 'onStatusMessage'>) {
  const { config } = useWorkspaceConfig();
  const [exporting, setExporting] = useState(false);

  const handleExportAllPng = async () => {
    if (exporting) return;
    setExporting(true);
    onStatusMessage?.('Exporting 4 PNG variants…');
    try {
      const items = createComparisonVariants(config, 'visual').map((variant) => ({
        config: variant.config,
        label: variant.label,
      }));
      const result = await exportVariantsAsPng(items);
      if (result.failed.length === 0) {
        onStatusMessage?.(`Exported ${result.exported} PNG variants.`);
      } else if (result.exported === 0) {
        onStatusMessage?.('PNG batch export failed. Try a single PNG from Create.');
      } else {
        onStatusMessage?.(`Exported ${result.exported} PNG; failed: ${result.failed.join(', ')}.`);
      }
    } catch {
      onStatusMessage?.('PNG batch export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <section {...stylex.props(workspaceStyles.modeContext)} aria-labelledby="compare-context-title">
      <div {...stylex.props(workspaceStyles.quickStartHeader)}>
        <span id="compare-context-title" {...stylex.props(workspaceStyles.eyebrow)}>
          Comparing
        </span>
      </div>
      <p {...stylex.props(workspaceStyles.usageDescription)}>Click a card to apply it.</p>
      <div {...stylex.props(workspaceStyles.modeContextActions)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.primary, workspaceStyles.primaryAction)}
          onClick={() => {
            void handleExportAllPng();
          }}
          disabled={exporting}
          title="Download PNG for each of the four variants"
        >
          {exporting ? 'Exporting…' : 'Export 4 PNG'}
        </Button>
        <Button {...stylex.props(buttonStyles.base, workspaceStyles.primaryAction)} onClick={onCloseComparator}>
          Back to canvas
        </Button>
      </div>
    </section>
  );
}
