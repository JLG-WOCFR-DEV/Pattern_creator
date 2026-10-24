import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { useComparisonExport } from '../ComparisonExportContext.js';
import type { WorkspaceSidebarProps } from './types.js';

export function CompareContextPanel({
  onCloseComparator,
  onStatusMessage,
}: Pick<WorkspaceSidebarProps, 'onCloseComparator' | 'onStatusMessage'>) {
  const { items, exporting, start, cancel } = useComparisonExport();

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
            if (items) void start(items, onStatusMessage);
          }}
          disabled={exporting || !items}
          title="Download PNG for each of the four variants"
        >
          {exporting ? 'Exporting…' : 'Export 4 PNG'}
        </Button>
        {exporting && (
          <Button {...stylex.props(buttonStyles.base, workspaceStyles.primaryAction)} onClick={cancel}>
            Cancel PNG batch
          </Button>
        )}
        <Button {...stylex.props(buttonStyles.base, workspaceStyles.primaryAction)} onClick={onCloseComparator}>
          Back to canvas
        </Button>
      </div>
    </section>
  );
}
