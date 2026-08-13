import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { getAllPalettes } from '../../palettes/palette-manager.js';
import { colorSetStyles } from '../../styles/components.stylex';

const PREVIEW_COLOR_ROLES = [
  'canvasBg',
  'panelBg',
  'panelBgAlt',
  'foreground',
  'accentA',
  'accentB',
  'accentC',
  'warning',
] as const;

export function ColorSetSelector({
  value,
  onChange,
  onEdit,
}: {
  value: string;
  onChange: (v: string) => void;
  onEdit: () => void;
}) {
  const palettes = getAllPalettes();
  return (
    <div {...stylex.props(colorSetStyles.panel)}>
      <div {...stylex.props(colorSetStyles.grid)}>
        {palettes.map((set) => {
          const colors = PREVIEW_COLOR_ROLES.map((role) => [role, set.colors[role]] as const);
          const isSelected = set.id === value;
          return (
            <Button
              key={set.id}
              {...stylex.props(
                colorSetStyles.card,
                isSelected && colorSetStyles.cardSelected,
                !set.isBuiltIn && colorSetStyles.cardCustom,
              )}
              onClick={() => onChange(set.id)}
            >
              <div {...stylex.props(colorSetStyles.preview)}>
                {colors.map(([role, color]) => (
                  <div key={role} {...stylex.props(colorSetStyles.swatch)} style={{ backgroundColor: color }} />
                ))}
              </div>
              <div {...stylex.props(colorSetStyles.name, isSelected && colorSetStyles.nameSelected)}>{set.name}</div>
            </Button>
          );
        })}
      </div>
      <Button {...stylex.props(colorSetStyles.editBtn)} onClick={onEdit}>
        Edit Palettes
      </Button>
    </div>
  );
}
