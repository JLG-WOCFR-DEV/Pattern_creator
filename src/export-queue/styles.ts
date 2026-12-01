import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../styles/components.stylex';
import { tokens } from '../styles/theme.stylex';

const styles = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: 12,
    color: tokens.text,
    fontFamily: tokens.fontSans,
    fontSize: 13,
    backgroundColor: tokens.floatingSurface,
    borderColor: tokens.border,
    borderStyle: 'solid',
    borderWidth: 1,
    borderRadius: tokens.radiusLg,
    backdropFilter: 'blur(12px)',
  },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { margin: 0, fontSize: 13, fontWeight: 600 },
  actions: { display: 'flex', gap: 6 },
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 },
  row: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    padding: 8,
    borderRadius: tokens.radiusMd,
    backgroundColor: tokens.surface2,
  },
  line: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  status: { color: tokens.textDim, fontSize: 12 },
  error: { margin: 0, color: tokens.warning, fontSize: 12 },
  hint: { margin: 0, color: tokens.textDim, fontSize: 12 },
  progress: { display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 6 },
  progressLabel: { color: tokens.textDim, fontSize: 12 },
  progressValue: { color: tokens.textDim, fontSize: 12, fontVariantNumeric: 'tabular-nums' },
  track: {
    gridColumn: '1 / -1',
    position: 'relative',
    height: 4,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: tokens.border,
  },
  indicator: { position: 'absolute', backgroundColor: tokens.accent, transition: 'width 0.16s' },
});

/** StyleX gives a className; Effect UI's builder takes class strings, so resolve them once. */
const sx = (...input: ReadonlyArray<stylex.StyleXStyles>) => stylex.props(...input).className ?? '';

export const classes = {
  button: sx(buttonStyles.base),
  root: sx(styles.root),
  header: sx(styles.header),
  title: sx(styles.title),
  actions: sx(styles.actions),
  list: sx(styles.list),
  row: sx(styles.row),
  line: sx(styles.line),
  name: sx(styles.name),
  status: sx(styles.status),
  error: sx(styles.error),
  hint: sx(styles.hint),
  progress: sx(styles.progress),
  progressLabel: sx(styles.progressLabel),
  progressValue: sx(styles.progressValue),
  track: sx(styles.track),
  indicator: sx(styles.indicator),
} as const;
