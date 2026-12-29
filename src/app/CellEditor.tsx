import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import type { GeneratorConfig, PatternBlockSpec, SceneSpec } from '../generator/types.js';
import { editSceneCell } from '../generator/cell-edits.js';
import { resolveDocumentPattern, resolveDocumentPatterns } from '../templates/document-resources.js';
import { buttonStyles, inputStyles } from '../styles/components.stylex';
import { studioStyles } from '../styles/studio.stylex';

export function CellEditor({
  config,
  scene,
  selected,
  onSelect,
  onChange,
  onClose,
}: {
  config: GeneratorConfig;
  scene: SceneSpec;
  selected?: PatternBlockSpec;
  onSelect: (id: string) => void;
  onChange: (config: GeneratorConfig) => void;
  onClose: () => void;
}) {
  const blocks = scene.blocks
    .filter((block) => block.patternId !== 'cell-background')
    .toSorted((a, b) => a.row - b.row || a.col - b.col);
  const pinned =
    selected &&
    config.cellEdits?.some((edit) => edit.pinned && edit.block.col === selected.col && edit.block.row === selected.row);
  const patterns = resolveDocumentPatterns(config);
  if (selected && !patterns.some((pattern) => pattern.id === selected.patternId)) {
    const pattern = resolveDocumentPattern(selected.patternId, config.resources);
    if (pattern) patterns.push(pattern);
  }
  return (
    <section aria-label="Edit cell" {...stylex.props(studioStyles.cellPanel)}>
      <div {...stylex.props(studioStyles.group)}>
        <h2 {...stylex.props(studioStyles.title)}>Edit cell</h2>
        <Button {...stylex.props(buttonStyles.base)} onClick={onClose}>
          Done
        </Button>
      </div>
      <p {...stylex.props(studioStyles.hint)}>Select a motif on the canvas, or choose its position below.</p>
      <label {...stylex.props(studioStyles.field)}>
        Cell
        <select
          aria-label="Cell"
          value={selected?.id ?? ''}
          onChange={(event) => onSelect(event.target.value)}
          {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
        >
          <option value="" disabled>
            Choose a cell
          </option>
          {blocks.map((block) => (
            <option key={block.id} value={block.id}>
              Row {block.row + 1}, column {block.col + 1}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <>
          <label {...stylex.props(studioStyles.field)}>
            Motif
            <select
              aria-label="Motif"
              value={selected.patternId}
              onChange={(event) => onChange(editSceneCell(config, scene, selected, { patternId: event.target.value }))}
              {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
            >
              {patterns.map((pattern) => (
                <option key={pattern.id} value={pattern.id}>
                  {pattern.label}
                </option>
              ))}
            </select>
          </label>
          <div {...stylex.props(studioStyles.group)}>
            <Button
              {...stylex.props(buttonStyles.base)}
              onClick={() =>
                onChange(
                  editSceneCell(config, scene, selected, {
                    rotation: ((selected.rotation + 90) % 360) as PatternBlockSpec['rotation'],
                  }),
                )
              }
            >
              Rotate 90°
            </Button>
            <Button
              {...stylex.props(buttonStyles.base, pinned && buttonStyles.active)}
              aria-pressed={Boolean(pinned)}
              onClick={() => onChange(editSceneCell(config, scene, selected, {}, !pinned))}
            >
              {pinned ? 'Unpin cell' : 'Pin cell'}
            </Button>
          </div>
          <p {...stylex.props(studioStyles.hint)}>
            {pinned
              ? 'Pinned: this motif stays in place when you generate again.'
              : 'Pin to keep this motif on the next generation. Undo restores any edit.'}
          </p>
        </>
      )}
    </section>
  );
}
