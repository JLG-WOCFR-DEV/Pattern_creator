import type { ColorRole, PixelGroup, PixelMotionConfig, PixelMotionState } from '../generator/types.js';
import { isPixelOffsetInBounds, PIXEL_MOTION_LIMITS } from '../generator/pixel-motion-limits.js';

export function pixelOccupancy(motion: PixelMotionConfig, state: PixelMotionState) {
  const cells = new Map<string, { group: PixelGroup; cellId: string; colorRole: ColorRole }>();
  for (const group of motion.groups) {
    const pose = state.poses.find((item) => item.groupId === group.id);
    if (!pose?.visible) continue;
    for (const cell of group.cells) {
      cells.set(`${pose.col + cell.col},${pose.row + cell.row}`, {
        group,
        cellId: cell.id,
        colorRole: pose.colorRole ?? cell.colorRole,
      });
    }
  }
  return cells;
}

type GroupResult = { ok: true; motion: PixelMotionConfig } | { ok: false; error: string };

/** A rigid group may only replace poses that already share their geometry in every state. */
export function groupPixelGroups(motion: PixelMotionConfig, selectedIds: string[], id: string): GroupResult {
  const selected = motion.groups.filter((group) => selectedIds.includes(group.id));
  if (selected.length < 2) return { ok: false, error: 'Select at least two groups.' };
  const active = motion.states.find((state) => state.id === motion.activeStateId) ?? motion.states[0];
  if (!active) return { ok: false, error: 'Add a state before grouping.' };
  const baseline = selected.map((group) => active.poses.find((pose) => pose.groupId === group.id));
  for (const state of motion.states) {
    const poses = selected.map((group) => state.poses.find((pose) => pose.groupId === group.id));
    const first = poses[0];
    const origin = baseline[0];
    if (
      !first ||
      !origin ||
      poses.some(
        (pose, index) =>
          !pose ||
          !baseline[index] ||
          pose.col - first.col !== baseline[index]!.col - origin.col ||
          pose.row - first.row !== baseline[index]!.row - origin.row ||
          pose.visible !== first.visible ||
          pose.colorRole !== first.colorRole,
      )
    ) {
      return {
        ok: false,
        error: `Cannot group in “${state.name}”: groups need matching relative positions, visibility and state colors. Nothing was changed.`,
      };
    }
  }
  const originCol = Math.min(...baseline.map((pose) => pose!.col));
  const originRow = Math.min(...baseline.map((pose) => pose!.row));
  const cellCount = selected.reduce((sum, group) => sum + group.cells.length, 0);
  if (cellCount > PIXEL_MOTION_LIMITS.cellsPerGroup)
    return {
      ok: false,
      error: `A group holds at most ${PIXEL_MOTION_LIMITS.cellsPerGroup} cells. Nothing was changed.`,
    };
  const merged: PixelGroup = {
    id,
    name: `Group ${motion.groups.length - selected.length + 1}`,
    cells: selected.flatMap((group, index) =>
      group.cells.map((cell) => ({
        ...cell,
        col: baseline[index]!.col + cell.col - originCol,
        row: baseline[index]!.row + cell.row - originRow,
      })),
    ),
  };
  if (merged.cells.some((cell) => !isPixelOffsetInBounds(cell.col, cell.row)))
    return { ok: false, error: 'These groups are too far apart to form one group. Nothing was changed.' };
  const states = motion.states.map((state) => {
    const poses = selected.map((group) => state.poses.find((pose) => pose.groupId === group.id)!);
    const first = poses[0]!;
    return {
      ...state,
      poses: [
        ...state.poses.filter((pose) => !selectedIds.includes(pose.groupId)),
        {
          groupId: id,
          col: Math.min(...poses.map((pose) => pose.col)),
          row: Math.min(...poses.map((pose) => pose.row)),
          visible: first.visible,
          ...(first.colorRole ? { colorRole: first.colorRole } : {}),
        },
      ],
    };
  });
  return {
    ok: true,
    motion: {
      ...motion,
      groups: [...motion.groups.filter((group) => !selectedIds.includes(group.id)), merged],
      states,
    },
  };
}

export const PIXEL_STATE_LIMIT_MESSAGE = `A sequence holds at most ${PIXEL_MOTION_LIMITS.states} states.`;
export const PIXEL_GROUP_LIMIT_MESSAGE = `A composition holds at most ${PIXEL_MOTION_LIMITS.groups} groups.`;

/** Append a blank or duplicated state after the others and make it active. */
export function addPixelState(motion: PixelMotionConfig, duplicate: boolean, id: string): GroupResult {
  if (motion.states.length >= PIXEL_MOTION_LIMITS.states) return { ok: false, error: PIXEL_STATE_LIMIT_MESSAGE };
  const active = motion.states.find((state) => state.id === motion.activeStateId) ?? motion.states[0]!;
  const state: PixelMotionState = {
    ...(duplicate ? active : motion.states.at(-1)!),
    id,
    name: `State ${motion.states.length + 1}`,
    poses: (duplicate
      ? active.poses
      : motion.groups.map((group) => ({ groupId: group.id, col: 0, row: 0, visible: false }))
    ).map((pose) => ({ ...pose })),
  };
  return { ok: true, motion: { ...motion, enabled: true, states: [...motion.states, state], activeStateId: id } };
}

/** Move groups rigidly in one state; the whole move is refused when any pose would leave the persisted range. */
export function movePixelGroups(
  motion: PixelMotionConfig,
  stateId: string,
  groupIds: string[],
  dx: number,
  dy: number,
): PixelMotionConfig {
  const state = motion.states.find((item) => item.id === stateId);
  if (!state) return motion;
  const poses = state.poses.map((pose) =>
    groupIds.includes(pose.groupId) ? { ...pose, col: pose.col + dx, row: pose.row + dy } : pose,
  );
  if (poses.some((pose) => !isPixelOffsetInBounds(pose.col, pose.row))) return motion;
  return { ...motion, states: motion.states.map((item) => (item.id === stateId ? { ...item, poses } : item)) };
}

/** Interpolate fast strokes in cell coordinates so skipped pointer events leave no holes. */
export function pixelLine(from: { col: number; row: number }, to: { col: number; row: number }) {
  const cells: { col: number; row: number }[] = [];
  let { col, row } = from;
  const dx = Math.abs(to.col - col),
    dy = -Math.abs(to.row - row);
  const sx = col < to.col ? 1 : -1,
    sy = row < to.row ? 1 : -1;
  let error = dx + dy;
  while (true) {
    cells.push({ col, row });
    if (col === to.col && row === to.row) return cells;
    const twice = 2 * error;
    if (twice >= dy) {
      error += dy;
      col += sx;
    }
    if (twice <= dx) {
      error += dx;
      row += sy;
    }
  }
}

export function paintPixelCell(
  motion: PixelMotionConfig,
  col: number,
  row: number,
  tool: 'draw' | 'erase',
  colorRole: ColorRole,
  targetGroupId: string | undefined,
  nextId: (prefix: string) => string,
): { motion: PixelMotionConfig; groupId?: string; refused?: string } {
  const active = motion.states.find((state) => state.id === motion.activeStateId) ?? motion.states[0]!;
  const occupied = pixelOccupancy(motion, active).get(`${col},${row}`);
  if (occupied) {
    if (tool === 'draw' && occupied.group.cells.find((cell) => cell.id === occupied.cellId)?.colorRole === colorRole)
      return { motion, groupId: targetGroupId };
    const removeGroup = tool === 'erase' && occupied.group.cells.length === 1;
    const groups = removeGroup
      ? motion.groups.filter((group) => group.id !== occupied.group.id)
      : motion.groups.map((group) =>
          group.id === occupied.group.id
            ? {
                ...group,
                cells:
                  tool === 'erase'
                    ? group.cells.filter((cell) => cell.id !== occupied.cellId)
                    : group.cells.map((cell) => (cell.id === occupied.cellId ? { ...cell, colorRole } : cell)),
              }
            : group,
        );
    return {
      motion: {
        ...motion,
        groups,
        states: removeGroup
          ? motion.states.map((state) => ({
              ...state,
              poses: state.poses.filter((pose) => pose.groupId !== occupied.group.id),
            }))
          : motion.states,
      },
      groupId: targetGroupId,
    };
  }
  if (tool === 'erase') return { motion, groupId: targetGroupId };
  const target = motion.groups.find((group) => group.id === targetGroupId);
  const pose = target && active.poses.find((item) => item.groupId === target.id);
  // A cell the target group cannot persist starts a new group instead of being clamped on reload.
  if (
    target &&
    pose?.visible &&
    target.cells.length < PIXEL_MOTION_LIMITS.cellsPerGroup &&
    isPixelOffsetInBounds(col - pose.col, row - pose.row)
  ) {
    return {
      motion: {
        ...motion,
        enabled: true,
        groups: motion.groups.map((group) =>
          group.id === target.id
            ? {
                ...group,
                cells: [
                  ...group.cells,
                  { id: nextId('pixel-cell'), col: col - pose.col, row: row - pose.row, colorRole },
                ],
              }
            : group,
        ),
      },
      groupId: target.id,
    };
  }
  if (motion.groups.length >= PIXEL_MOTION_LIMITS.groups)
    return { motion, groupId: targetGroupId, refused: PIXEL_GROUP_LIMIT_MESSAGE };
  const groupId = nextId('pixel-group');
  return {
    groupId,
    motion: {
      ...motion,
      // The first cell starts a new sequence, which fades; one drawn before 1.6.0 keeps its cut.
      ...(motion.groups.length === 0 ? { colorTransition: motion.colorTransition ?? 'fade' } : {}),
      enabled: true,
      groups: [
        ...motion.groups,
        {
          id: groupId,
          name: `Group ${motion.groups.length + 1}`,
          cells: [{ id: nextId('pixel-cell'), col: 0, row: 0, colorRole }],
        },
      ],
      states: motion.states.map((state) => ({
        ...state,
        poses: [...state.poses, { groupId, col, row, visible: state.id === active.id }],
      })),
    },
  };
}
