import * as stylex from '@stylexjs/stylex';
import { appStyles } from '../../styles/components.stylex';

const SHORTCUTS = [
  ['Space', 'Play'],
  ['M', 'Motion'],
  ['R', 'New seed'],
  ['G', 'Same seed'],
  ['P', 'Palette'],
  ['E', 'SVG'],
  ['C', 'Catalog'],
  ['V', 'Saved'],
  ['4', 'Brand'],
  ['Ctrl+Z', 'Undo'],
] as const;

export function ShortcutHints() {
  return (
    <div {...stylex.props(appStyles.shortcutsHint)}>
      {SHORTCUTS.map(([key, label]) => (
        <span key={key} {...stylex.props(appStyles.shortcutItem)}>
          <kbd {...stylex.props(appStyles.kbd)}>{key}</kbd> {label}
        </span>
      ))}
    </div>
  );
}
