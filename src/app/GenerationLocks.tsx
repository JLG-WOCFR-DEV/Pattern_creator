import * as stylex from '@stylexjs/stylex';
import { generationLocks } from '../generator/variation.js';
import type { GenerationLocks as Locks } from '../generator/types.js';
import { studioStyles } from '../styles/studio.stylex';
import { useWorkspaceConfig } from './workspace-sidebar/workspace-contexts.js';

const OPTIONS: { key: keyof Locks; label: string }[] = [
  { key: 'format', label: 'Format' },
  { key: 'palette', label: 'Palette' },
  { key: 'patterns', label: 'Motif selection' },
  { key: 'composition', label: 'Composition' },
  { key: 'placement', label: 'Placement' },
];
/** Exact motif positions imply the format and the composition they came from. */
const FIXED_BY_PLACEMENT: ReadonlySet<keyof Locks> = new Set(['format', 'composition']);

export function GenerationLocks() {
  const { config, handlers } = useWorkspaceConfig();
  const locks = generationLocks(config);
  return (
    <details {...stylex.props(studioStyles.field)}>
      <summary>Keep when generating</summary>
      <p {...stylex.props(studioStyles.hint)}>
        Checked settings stay fixed. Generate and Compare vary the rest; Compare › Composition always tries four.
      </p>
      {OPTIONS.map(({ key, label }) => (
        <label key={key} {...stylex.props(studioStyles.check)}>
          <input
            type="checkbox"
            checked={locks[key] || (locks.placement && FIXED_BY_PLACEMENT.has(key))}
            disabled={locks.placement && FIXED_BY_PLACEMENT.has(key)}
            onChange={(event) =>
              handlers.commitConfig({
                ...config,
                generationLocks: { ...locks, [key]: event.target.checked },
                ...(key === 'placement' && !event.target.checked
                  ? { lockedPlacements: undefined, lockedTextPlacements: undefined }
                  : {}),
              })
            }
          />
          {label}
        </label>
      ))}
      {locks.placement && (
        <p {...stylex.props(studioStyles.hint)}>
          Placement keeps the current format and composition so every cell stays in position.
        </p>
      )}
    </details>
  );
}
