import type { PatternDefinition, PatternRenderContext, VectorPrimitive } from '../generator/types.js';
import type { ImportedIcon } from '../utils/svg-parser.js';
import type { ItsHoverIcon } from '../assets/itshover-icons.js';

const PADDING = 0.12;

export type IconPatternOptions = {
  supportsRotation?: boolean;
  supportsFlip?: boolean;
};

function resolveIconColor(value: string | undefined, fg: string): string | undefined {
  if (value === undefined || value === 'currentColor') {
    return fg;
  }
  return value;
}

export function createCustomPattern(icon: ImportedIcon, options: IconPatternOptions = {}): PatternDefinition {
  const { supportsRotation = false, supportsFlip = false } = options;

  return {
    id: icon.id,
    label: icon.name,
    category: 'tactical',
    weight: 2,
    allowedSpans: [{ colSpan: 1, rowSpan: 1 }],
    supportsRotation,
    supportsFlip,
    render: (ctx: PatternRenderContext): VectorPrimitive[] => {
      const fg = ctx.palette.colors[ctx.colorRoles.foreground];

      const iconW = icon.viewBox.width || 256;
      const iconH = icon.viewBox.height || 256;

      const availableW = ctx.width * (1 - PADDING * 2);
      const availableH = ctx.height * (1 - PADDING * 2);
      const scale = Math.min(availableW / iconW, availableH / iconH);

      const renderedW = iconW * scale;
      const renderedH = iconH * scale;
      const offsetX = (ctx.width - renderedW) / 2;
      const offsetY = (ctx.height - renderedH) / 2;
      const transform = `translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scale.toFixed(4)})`;

      return icon.primitives.map((p) => {
        const primitive = { ...p, transform };

        if (
          primitive.type === 'path' ||
          primitive.type === 'polygon' ||
          primitive.type === 'circle' ||
          primitive.type === 'rect'
        ) {
          primitive.fill = resolveIconColor(primitive.fill, fg);
          primitive.stroke = resolveIconColor(primitive.stroke, fg);
        }

        if (primitive.type === 'line') {
          primitive.stroke = resolveIconColor(primitive.stroke, fg);
        }

        return primitive;
      });
    },
  };
}

export function createPhosphorPattern(icon: ImportedIcon, options: IconPatternOptions = {}): PatternDefinition {
  return createCustomPattern(icon, options);
}

function deriveAnimType(cssAnimations: ItsHoverIcon['cssAnimations']): 'pulse' | 'float' | 'shake' | 'spin' | 'none' {
  for (const anim of cssAnimations) {
    const kf = anim.keyframes.toLowerCase();
    if (kf.includes('rotate')) return 'spin';
    if (kf.includes('translate')) return 'float';
    if (kf.includes('scale')) return 'pulse';
  }
  return cssAnimations.length > 0 ? 'pulse' : 'none';
}

function hasUsableKeyframes(keyframes: string): boolean {
  return keyframes.trim().length > 0 && /\{[\s\S]*\}/u.test(keyframes);
}

export function createAnimatedPattern(icon: ItsHoverIcon, options: IconPatternOptions = {}): PatternDefinition {
  const { supportsRotation = false, supportsFlip = false } = options;

  const motions: NonNullable<NonNullable<PatternDefinition['cssAnimation']>['motions']> = [];
  for (const anim of icon.cssAnimations) {
    if (anim.className && hasUsableKeyframes(anim.keyframes)) {
      motions.push({
        className: anim.className,
        name: anim.name,
        keyframes: anim.keyframes,
        duration: Math.max(anim.duration, 0.2),
      });
    }
  }
  const hasAnimations = motions.length > 0 || icon.cssAnimations.length > 0;
  const result: PatternDefinition = {
    id: icon.id,
    label: icon.name,
    category: 'tactical',
    weight: 2,
    allowedSpans: [{ colSpan: 1, rowSpan: 1 }],
    supportsRotation,
    supportsFlip,
    ...(hasAnimations
      ? {
          cssAnimation: {
            iconId: icon.id,
            animType: deriveAnimType(icon.cssAnimations),
            duration: Math.max(...icon.cssAnimations.map((a) => a.duration), 0.5),
            viewBox: icon.viewBox,
            ...(motions.length > 0 ? { motions } : {}),
          },
        }
      : {}),
    render: (ctx: PatternRenderContext): VectorPrimitive[] => {
      const fg = ctx.palette.colors[ctx.colorRoles.foreground];

      return icon.paths
        .map((p): VectorPrimitive | null => {
          const fill = !p.fill || p.fill === 'currentColor' ? fg : p.fill;
          const stroke = !p.stroke || p.stroke === 'currentColor' ? fg : p.stroke;
          const className = p.className || undefined;

          if (p.type === 'path' && p.d) {
            return {
              type: 'path' as const,
              d: p.d,
              fill: fill || 'none',
              stroke: stroke ?? 'none',
              strokeWidth: p.strokeWidth ?? 1,
              className,
            };
          }
          if (p.type === 'circle' && p.cx && p.cy && p.r) {
            return {
              type: 'circle' as const,
              cx: parseFloat(p.cx),
              cy: parseFloat(p.cy),
              r: parseFloat(p.r),
              fill: fill || 'none',
              stroke: stroke ?? 'none',
              strokeWidth: p.strokeWidth ?? 1,
              className,
            };
          }
          if (p.type === 'rect' && p.x && p.y && p.width && p.height) {
            return {
              type: 'rect' as const,
              x: parseFloat(p.x),
              y: parseFloat(p.y),
              width: parseFloat(p.width),
              height: parseFloat(p.height),
              rx: p.rx ? parseFloat(p.rx) : 0,
              fill: fill || 'none',
              stroke: stroke ?? 'none',
              strokeWidth: p.strokeWidth ?? 1,
              className,
            };
          }
          return null;
        })
        .filter((p): p is VectorPrimitive => p !== null);
    },
  };
  return result;
}
