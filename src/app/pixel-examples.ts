import type {
  ColorRole,
  GridSpec,
  PixelGroup,
  PixelGroupPose,
  PixelMotionConfig,
  PixelMotionState,
} from '../generator/types.js';

type Size = Pick<GridSpec, 'cols' | 'rows'>;
type Placed = Omit<PixelGroupPose, 'groupId' | 'visible'>;

export type PixelExample = {
  id: string;
  name: string;
  hint: string;
  /** An ordinary editable sequence, sized and centered for the grid. */
  build: (grid: Size) => PixelMotionConfig;
};

const ORBIT_ROLES: ColorRole[] = ['accentA', 'accentB', 'accentC', 'foreground'];

/** Every cell of a rectangle, or only those `keep` accepts. */
function cells(
  groupId: string,
  width: number,
  height: number,
  colorRole: ColorRole,
  keep: (col: number, row: number) => boolean = () => true,
): PixelGroup['cells'] {
  return Array.from({ length: width * height }, (_, index) => ({ col: index % width, row: Math.floor(index / width) }))
    .filter(({ col, row }) => keep(col, row))
    .map(({ col, row }, index) => ({ id: `${groupId}-cell-${index + 1}`, col, row, colorRole }));
}

function sequence(
  groups: PixelGroup[],
  states: Array<{
    name: string;
    poses: Placed[];
    timing: Pick<PixelMotionState, 'holdMs' | 'transitionMs' | 'stagger'>;
  }>,
): PixelMotionConfig {
  return {
    enabled: true,
    loop: true,
    fps: 30,
    colorTransition: 'fade',
    activeStateId: 'state-1',
    groups,
    states: states.map(({ name, poses, timing }, index) => ({
      id: `state-${index + 1}`,
      name,
      easing: 'ease-in-out',
      ...timing,
      poses: poses.map((pose, groupIndex) => ({ groupId: groups[groupIndex]!.id, visible: true, ...pose })),
    })),
  };
}

function buildOrbit({ cols, rows }: Size): PixelMotionConfig {
  const side = Math.min(cols, rows, 8);
  const tile = Math.max(1, Math.floor(side / 3));
  const travel = side - tile;
  const left = Math.floor((cols - side) / 2);
  const top = Math.floor((rows - side) / 2);
  const corners = [
    { col: left, row: top },
    { col: left + travel, row: top },
    { col: left + travel, row: top + travel },
    { col: left, row: top + travel },
  ];
  const groups = ORBIT_ROLES.map((role, index) => {
    const id = `tile-${index + 1}`;
    return { id, name: `Tile ${index + 1}`, cells: cells(id, tile, tile, role) };
  });
  return sequence(
    groups,
    ['Start', 'Quarter turn', 'Half turn', 'Three quarters'].map((name, step) => ({
      name,
      poses: groups.map((_, index) => {
        const corner = (index + step) % 4;
        return { ...corners[corner]!, ...(step > 0 ? { colorRole: ORBIT_ROLES[corner]! } : {}) };
      }),
      timing: { holdMs: 250, transitionMs: 750, stagger: 'together' },
    })),
  );
}

function buildEqualizer({ cols, rows }: Size): PixelMotionConfig {
  const width = Math.max(1, Math.floor(cols / 9));
  const count = Math.min(5, Math.floor((cols + width) / (width * 2)));
  const left = Math.floor((cols - (count * 2 - 1) * width) / 2);
  const tallest = rows - 1;
  const levels = [
    [0.4, 0.8, 0.6, 1, 0.3],
    [1, 0.5, 0.9, 0.4, 0.7],
    [0.6, 1, 0.3, 0.8, 0.5],
  ];
  const groups = Array.from({ length: count }, (_, index) => {
    const id = `bar-${index + 1}`;
    return { id, name: `Bar ${index + 1}`, cells: cells(id, width, tallest, 'accentA') };
  });
  return sequence(
    groups,
    levels.map((state, step) => ({
      name: `Level ${step + 1}`,
      // Bars slide up from below the canvas: what is off the grid is not drawn.
      poses: groups.map((_, index) => {
        const level = state[index]!;
        const role: ColorRole | undefined = level >= 0.8 ? 'accentB' : level <= 0.4 ? 'accentC' : undefined;
        return {
          col: left + index * width * 2,
          row: rows - Math.max(1, Math.round(level * tallest)),
          ...(role ? { colorRole: role } : {}),
        };
      }),
      timing: { holdMs: 150, transitionMs: 600, stagger: 'forward' },
    })),
  );
}

function buildBurst({ cols, rows }: Size): PixelMotionConfig {
  const reach = Math.min(6, Math.floor((Math.min(cols, rows) - 1) / 2));
  const center = { col: Math.floor((cols - 1) / 2), row: Math.floor((rows - 1) / 2) };
  const directions = [
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
  ] as const;
  // Outer ring first; small grids have room for one ring only.
  const rings = reach > 1 ? [reach, Math.floor(reach / 2)] : [reach];
  const rays = rings.flatMap((distance, ring) =>
    directions.map((_, index) => {
      const id = `ray-${ring * directions.length + index + 1}`;
      return { distance, ring, index, id, name: `Ray ${ring * directions.length + index + 1}` };
    }),
  );
  const groups: PixelGroup[] = [
    ...rays.map(({ id, name }) => ({ id, name, cells: cells(id, 1, 1, 'accentA') })),
    // Last, so the core stays on top of the gathered rays.
    { id: 'core', name: 'Core', cells: cells('core', 1, 1, 'foreground') },
  ];
  /** The rings turn in opposite directions. */
  const open = (turn: number): Placed[] => [
    ...rays.map(({ distance, ring, index }) => {
      const spot = (index + (ring === 0 ? turn : directions.length - turn)) % directions.length;
      const [x, y] = directions[spot]!;
      return {
        col: center.col + x * distance,
        row: center.row + y * distance,
        colorRole: (spot + ring) % 2 === 0 ? ('accentB' as const) : ('accentC' as const),
      };
    }),
    { ...center, colorRole: 'accentA' },
  ];
  return sequence(groups, [
    {
      name: 'Gathered',
      poses: groups.map(() => center),
      timing: { holdMs: 300, transitionMs: 700, stagger: 'together' },
    },
    { name: 'Open', poses: open(0), timing: { holdMs: 200, transitionMs: 700, stagger: 'forward' } },
    { name: 'Turned', poses: open(1), timing: { holdMs: 300, transitionMs: 600, stagger: 'together' } },
  ]);
}

function buildCheckerboard({ cols, rows }: Size): PixelMotionConfig {
  const side = Math.min(cols - 2, rows, 8) & ~1;
  const left = Math.floor((cols - side) / 2);
  const top = Math.floor((rows - side) / 2);
  const groups = [
    { id: 'light', name: 'Light', cells: cells('light', side, side, 'accentA', (col, row) => (col + row) % 2 === 0) },
    { id: 'dark', name: 'Dark', cells: cells('dark', side, side, 'foreground', (col, row) => (col + row) % 2 === 1) },
  ];
  const timing = { holdMs: 400, transitionMs: 700, stagger: 'together' } as const;
  return sequence(groups, [
    {
      name: 'Set',
      poses: [
        { col: left, row: top },
        { col: left, row: top },
      ],
      timing,
    },
    {
      name: 'Swap',
      poses: [
        { col: left + 1, row: top, colorRole: 'accentB' },
        { col: left - 1, row: top, colorRole: 'accentC' },
      ],
      timing,
    },
  ]);
}

/** Offered while a sequence is empty. Colors are palette roles, so they follow the creation. */
export const PIXEL_EXAMPLES: readonly PixelExample[] = [
  { id: 'orbit', name: 'Orbit', hint: 'Four tiles circle a square', build: buildOrbit },
  { id: 'equalizer', name: 'Equalizer', hint: 'Bars rise and fall in turn', build: buildEqualizer },
  { id: 'burst', name: 'Burst', hint: 'Two rings open and turn', build: buildBurst },
  { id: 'checkerboard', name: 'Checkerboard', hint: 'Two layers slide and swap', build: buildCheckerboard },
];
