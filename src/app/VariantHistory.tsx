import { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import type { GeneratorConfig } from '../generator/types.js';
import type { SavedVariant } from '../templates/comparison-history.js';
import { studioStyles } from '../styles/studio.stylex';
import { buttonStyles, inputStyles } from '../styles/components.stylex';

export function VariantHistory({
  records,
  selected,
  onSelect,
  onUpdate,
  onDelete,
  onChoose,
  onExport,
  exporting,
  disposable,
  cleared,
  onClear,
  onUndoClear,
}: {
  records: SavedVariant[];
  selected: Set<string>;
  onSelect: (id: string) => void;
  onUpdate: (id: string, patch: Partial<Pick<SavedVariant, 'name' | 'favorite'>>) => void;
  onDelete: (id: string) => void;
  onChoose: (config: GeneratorConfig) => void;
  onExport: () => void;
  exporting: boolean;
  /** Records neither starred, renamed nor selected. */
  disposable: number;
  /** Records removed by the last clear, while it can still be undone. */
  cleared: number;
  onClear: () => void;
  onUndoClear: () => void;
}) {
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const visible = records.filter(
    (record) =>
      (!favoritesOnly || record.favorite) &&
      `${record.name} ${record.config.seed}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <details open {...stylex.props(studioStyles.history)}>
      <summary>Variant history · {records.length}</summary>
      <div {...stylex.props(studioStyles.group)}>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search variant history"
          placeholder="Search variants…"
          {...stylex.props(inputStyles.textInput)}
        />
        <label {...stylex.props(studioStyles.check)}>
          <input type="checkbox" checked={favoritesOnly} onChange={(event) => setFavoritesOnly(event.target.checked)} />
          Favorites only
        </label>
        <Button {...stylex.props(buttonStyles.base)} onClick={onExport} disabled={!selected.size || exporting}>
          Export selected ({selected.size})
        </Button>
        {disposable > 0 && (
          <Button {...stylex.props(buttonStyles.base)} onClick={onClear}>
            Clear unstarred ({disposable})
          </Button>
        )}
      </div>
      {cleared > 0 && (
        <div role="status" {...stylex.props(studioStyles.group)}>
          <span {...stylex.props(studioStyles.hint)}>
            Removed {cleared} unstarred variant{cleared > 1 ? 's' : ''}.
          </span>
          <Button {...stylex.props(buttonStyles.base)} onClick={onUndoClear}>
            Undo
          </Button>
        </div>
      )}
      {!visible.length && (
        <p {...stylex.props(studioStyles.hint)}>No variants match. Try another name or show all variants.</p>
      )}
      <div {...stylex.props(studioStyles.historyList)}>
        {visible.map((record) => (
          <div key={record.id} {...stylex.props(studioStyles.historyRow)}>
            <input
              type="checkbox"
              checked={selected.has(record.id)}
              onChange={() => onSelect(record.id)}
              aria-label={`Select ${record.name} for export`}
            />
            <Button
              {...stylex.props(buttonStyles.base)}
              aria-pressed={record.favorite}
              aria-label={`${record.favorite ? 'Unfavorite' : 'Favorite'} ${record.name}`}
              onClick={() => onUpdate(record.id, { favorite: !record.favorite })}
            >
              {record.favorite ? '★' : '☆'}
            </Button>
            <input
              key={`${record.id}-${record.name}`}
              type="text"
              defaultValue={record.name}
              aria-label={`Rename ${record.name}`}
              onBlur={(event) => {
                if (event.target.value.trim() !== record.name) onUpdate(record.id, { name: event.target.value });
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
                if (event.key === 'Escape') {
                  event.currentTarget.value = record.name;
                  event.currentTarget.blur();
                }
              }}
              {...stylex.props(inputStyles.textInput)}
            />
            <Button
              {...stylex.props(buttonStyles.base)}
              onClick={() => onChoose(record.config)}
              aria-label={`Open variant ${record.name}`}
            >
              Open
            </Button>
            <Button
              {...stylex.props(buttonStyles.base)}
              onClick={() => onDelete(record.id)}
              aria-label={`Remove variant ${record.name} from history`}
            >
              Remove
            </Button>
          </div>
        ))}
      </div>
    </details>
  );
}
