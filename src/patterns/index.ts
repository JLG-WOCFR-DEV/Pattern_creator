import type { PatternDefinition, PatternRenderContext, VectorPrimitive } from '../generator/types.js';

function cellBackground(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  return [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
}

function diagonalSplit(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  return [
    { type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg },
    { type: 'polygon', points: `0,0 ${ctx.width},0 ${ctx.width},${ctx.height}`, fill: fg, opacity: 0.9 },
  ];
}

function verticalStripes(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const count = 4 + Math.floor(ctx.variant * 4);
  const stripeW = ctx.width / (count * 2);
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let i = 0; i < count; i++) {
    prims.push({
      type: 'rect',
      x: i * stripeW * 2,
      y: 0,
      width: stripeW,
      height: ctx.height,
      fill: fg,
      opacity: 0.85,
    });
  }
  return prims;
}

function horizontalStripes(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const count = 3 + Math.floor(ctx.variant * 5);
  const stripeH = ctx.height / (count * 2);
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let i = 0; i < count; i++) {
    prims.push({
      type: 'rect',
      x: 0,
      y: i * stripeH * 2,
      width: ctx.width,
      height: stripeH,
      fill: fg,
      opacity: 0.85,
    });
  }
  return prims;
}

function checkerboard(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const cols = 3 + Math.floor(ctx.variant * 3);
  const rows = 3 + Math.floor(ctx.variant * 3);
  const cw = ctx.width / cols;
  const ch = ctx.height / rows;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((r + c) % 2 === 0) {
        prims.push({
          type: 'rect',
          x: c * cw,
          y: r * ch,
          width: cw,
          height: ch,
          fill: fg,
          opacity: 0.8,
        });
      }
    }
  }
  return prims;
}

function dotMatrix(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const cols = 4 + Math.floor(ctx.variant * 4);
  const rows = 4 + Math.floor(ctx.variant * 4);
  const cw = ctx.width / cols;
  const ch = ctx.height / rows;
  const r = Math.min(cw, ch) * 0.25;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      prims.push({
        type: 'circle',
        cx: col * cw + cw / 2,
        cy: row * ch + ch / 2,
        r,
        fill: fg,
        opacity: 0.8,
      });
    }
  }
  return prims;
}

function concentricCircles(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const accent = ctx.colorRoles.accent ? ctx.palette.colors[ctx.colorRoles.accent] : fg;
  const cx = ctx.width / 2;
  const cy = ctx.height / 2;
  const maxR = Math.min(ctx.width, ctx.height) * 0.45;
  const rings = 3 + Math.floor(ctx.variant * 3);
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let i = rings; i >= 1; i--) {
    const ringR = (maxR / rings) * i;
    prims.push({
      type: 'circle',
      cx,
      cy,
      r: ringR,
      fill: 'none',
      stroke: i % 2 === 0 ? fg : accent,
      strokeWidth: 2,
      opacity: 0.8,
    });
  }
  return prims;
}

function quarterCircleCorners(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const r = Math.min(ctx.width, ctx.height) * 0.4;
  return [
    { type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg },
    { type: 'path', d: `M0,0 A${r},${r} 0 0,1 ${r},0 L0,0 Z`, fill: fg, opacity: 0.8 },
    {
      type: 'path',
      d: `M${ctx.width},${ctx.height} A${r},${r} 0 0,1 ${ctx.width - r},${ctx.height} L${ctx.width},${ctx.height} Z`,
      fill: fg,
      opacity: 0.8,
    },
  ];
}

function halfCircle(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const r = Math.min(ctx.width, ctx.height) * 0.4;
  const cx = ctx.width / 2;
  const cy = ctx.height / 2;
  return [
    { type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg },
    { type: 'path', d: `M${cx - r},${cy} A${r},${r} 0 0,1 ${cx + r},${cy} Z`, fill: fg, opacity: 0.85 },
  ];
}

function crossPlus(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const armW = ctx.width * 0.15;
  const armH = ctx.height * 0.6;
  const cx = ctx.width / 2;
  const cy = ctx.height / 2;
  return [
    { type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg },
    { type: 'rect', x: cx - armW / 2, y: cy - armH / 2, width: armW, height: armH, fill: fg, opacity: 0.85 },
    { type: 'rect', x: cx - armH / 2, y: cy - armW / 2, width: armH, height: armW, fill: fg, opacity: 0.85 },
  ];
}

function zigzag(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const count = 4 + Math.floor(ctx.variant * 4);
  const segH = ctx.height / count;
  const amp = ctx.width * 0.3;
  const mid = ctx.width / 2;
  let d = `M${mid},${0}`;
  for (let i = 0; i < count; i++) {
    const x = i % 2 === 0 ? mid + amp : mid - amp;
    const y = (i + 1) * segH;
    d += ` L${x},${y}`;
  }
  return [
    { type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg },
    { type: 'path', d, fill: 'none', stroke: fg, strokeWidth: 3, opacity: 0.85 },
  ];
}

function frameBorder(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const inset = Math.min(ctx.width, ctx.height) * 0.1;
  return [
    { type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg },
    {
      type: 'rect',
      x: inset,
      y: inset,
      width: ctx.width - inset * 2,
      height: ctx.height - inset * 2,
      fill: 'none',
      stroke: fg,
      strokeWidth: 2,
      opacity: 0.8,
    },
    {
      type: 'rect',
      x: inset * 1.8,
      y: inset * 1.8,
      width: ctx.width - inset * 3.6,
      height: ctx.height - inset * 3.6,
      fill: 'none',
      stroke: fg,
      strokeWidth: 1,
      opacity: 0.4,
    },
  ];
}

function speedlineField(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const count = 6 + Math.floor(ctx.variant * 8);
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let i = 0; i < count; i++) {
    const y = ctx.rng() * ctx.height;
    const len = ctx.width * (0.3 + ctx.rng() * 0.7);
    const x = ctx.rng() * (ctx.width - len);
    prims.push({
      type: 'line',
      x1: x,
      y1: y,
      x2: x + len,
      y2: y,
      stroke: fg,
      strokeWidth: 1 + ctx.rng() * 2,
      opacity: 0.3 + ctx.rng() * 0.5,
    });
  }
  return prims;
}

function coordinateGrid(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const muted = ctx.palette.colors.mutedText;
  const cols = 4 + Math.floor(ctx.variant * 3);
  const rows = 4 + Math.floor(ctx.variant * 3);
  const cw = ctx.width / cols;
  const ch = ctx.height / rows;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let c = 1; c < cols; c++) {
    prims.push({
      type: 'line',
      x1: c * cw,
      y1: 0,
      x2: c * cw,
      y2: ctx.height,
      stroke: muted,
      strokeWidth: 0.5,
      opacity: 0.4,
    });
  }
  for (let r = 1; r < rows; r++) {
    prims.push({
      type: 'line',
      x1: 0,
      y1: r * ch,
      x2: ctx.width,
      y2: r * ch,
      stroke: muted,
      strokeWidth: 0.5,
      opacity: 0.4,
    });
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      prims.push({
        type: 'line',
        x1: c * cw - 3,
        y1: r * ch,
        x2: c * cw + 3,
        y2: r * ch,
        stroke: fg,
        strokeWidth: 1,
        opacity: 0.6,
      });
    }
  }
  return prims;
}

function hazardDiagonal(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const warn = ctx.palette.colors.warning;
  const stripeW = Math.min(ctx.width, ctx.height) * 0.12;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  const count = Math.ceil((ctx.width + ctx.height) / (stripeW * 2));
  for (let i = 0; i < count; i++) {
    const offset = i * stripeW * 2 - ctx.height;
    prims.push({
      type: 'polygon',
      points: `${offset},0 ${offset + stripeW},0 ${offset + stripeW + ctx.height},${ctx.height} ${offset + ctx.height},${ctx.height}`,
      fill: warn,
      opacity: 0.7,
    });
  }
  return prims;
}

function dataDots(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const accent = ctx.colorRoles.accent ? ctx.palette.colors[ctx.colorRoles.accent] : fg;
  const cols = 6 + Math.floor(ctx.variant * 6);
  const rows = 6 + Math.floor(ctx.variant * 6);
  const cw = ctx.width / cols;
  const ch = ctx.height / rows;
  const r = Math.min(cw, ch) * 0.2;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (ctx.rng() > 0.5) {
        prims.push({
          type: 'circle',
          cx: col * cw + cw / 2,
          cy: row * ch + ch / 2,
          r,
          fill: ctx.rng() > 0.7 ? accent : fg,
          opacity: 0.4 + ctx.rng() * 0.5,
        });
      }
    }
  }
  return prims;
}

function radialBurst(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const cx = ctx.width / 2;
  const cy = ctx.height / 2;
  const count = 8 + Math.floor(ctx.variant * 8);
  const maxLen = Math.max(ctx.width, ctx.height) * 0.6;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const len = maxLen * (0.5 + ctx.rng() * 0.5);
    prims.push({
      type: 'line',
      x1: cx,
      y1: cy,
      x2: cx + Math.cos(angle) * len,
      y2: cy + Math.sin(angle) * len,
      stroke: fg,
      strokeWidth: 1 + ctx.rng(),
      opacity: 0.4 + ctx.rng() * 0.4,
    });
  }
  return prims;
}

function hexagonGrid(ctx: PatternRenderContext): VectorPrimitive[] {
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const size = Math.min(ctx.width, ctx.height) / (3 + ctx.variant * 3);
  const h = size * Math.sqrt(3);
  const prims: VectorPrimitive[] = [];
  for (let row = -1; row < Math.ceil(ctx.height / h) + 1; row++) {
    for (let col = -1; col < Math.ceil(ctx.width / (size * 3)) + 1; col++) {
      const cx = col * size * 3 + (row % 2 === 1 ? size * 1.5 : 0);
      const cy = row * h * 0.5;
      const pts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        pts.push(`${(cx + size * Math.cos(a)).toFixed(1)},${(cy + size * Math.sin(a)).toFixed(1)}`);
      }
      prims.push({ type: 'polygon', points: pts.join(' '), fill: 'none', stroke: fg, strokeWidth: 1, opacity: 0.5 });
    }
  }
  return prims;
}

function waveform(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const amp = ctx.height * (0.15 + ctx.variant * 0.2);
  const freq = 2 + Math.floor(ctx.variant * 3);
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  const steps = Math.floor(ctx.width / 4);
  const d: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * ctx.width;
    const y = ctx.height / 2 + Math.sin((i / steps) * freq * Math.PI * 2) * amp;
    d.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  prims.push({ type: 'path', d: d.join(' '), fill: 'none', stroke: fg, strokeWidth: 2, opacity: 0.7 });
  return prims;
}

function cornerAccents(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const size = Math.min(ctx.width, ctx.height) * (0.2 + ctx.variant * 0.15);
  const prims: VectorPrimitive[] = [
    { type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg },
    { type: 'path', d: `M0,0 L${size},0 L0,${size} Z`, fill: fg, opacity: 0.8 },
    { type: 'path', d: `M${ctx.width},0 L${ctx.width - size},0 L${ctx.width},${size} Z`, fill: fg, opacity: 0.8 },
    { type: 'path', d: `M0,${ctx.height} L${size},${ctx.height} L0,${ctx.height - size} Z`, fill: fg, opacity: 0.8 },
    {
      type: 'path',
      d: `M${ctx.width},${ctx.height} L${ctx.width - size},${ctx.height} L${ctx.width},${ctx.height - size} Z`,
      fill: fg,
      opacity: 0.8,
    },
  ];
  return prims;
}

function circuitTraces(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const accent = ctx.colorRoles.accent ? ctx.palette.colors[ctx.colorRoles.accent] : fg;
  const segments = 3 + Math.floor(ctx.variant * 4);
  const pad = Math.min(ctx.width, ctx.height) * 0.1;
  const x0 = pad;
  const y0 = pad;
  const x1 = ctx.width - pad;
  const y1 = ctx.height - pad;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  const routes = 2 + Math.floor(ctx.variant * 2);
  for (let r = 0; r < routes; r++) {
    let cx = x0 + ctx.rng() * (x1 - x0);
    let cy = y0 + ctx.rng() * (y1 - y0);
    const d: string[] = [`M${cx.toFixed(1)},${cy.toFixed(1)}`];
    for (let i = 0; i < segments; i++) {
      const dir = Math.floor(ctx.rng() * 2);
      if (dir === 0) {
        cx = x0 + ctx.rng() * (x1 - x0);
      } else {
        cy = y0 + ctx.rng() * (y1 - y0);
      }
      d.push(`L${cx.toFixed(1)},${cy.toFixed(1)}`);
    }
    prims.push({
      type: 'path',
      d: d.join(' '),
      fill: 'none',
      stroke: r === 0 ? fg : accent,
      strokeWidth: 1.5,
      opacity: 0.7,
      strokeLinecap: 'round',
    });
  }
  const nodeCount = 3 + Math.floor(ctx.rng() * 4);
  for (let i = 0; i < nodeCount; i++) {
    const nx = x0 + ctx.rng() * (x1 - x0);
    const ny = y0 + ctx.rng() * (y1 - y0);
    prims.push({ type: 'circle', cx: nx, cy: ny, r: 3, fill: ctx.rng() > 0.5 ? accent : fg, opacity: 0.9 });
  }
  return prims;
}

function isometricGrid(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const accent = ctx.colorRoles.accent ? ctx.palette.colors[ctx.colorRoles.accent] : fg;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  const spacing = Math.min(ctx.width, ctx.height) / (4 + Math.floor(ctx.variant * 2));
  const halfW = spacing * 0.5;
  const halfH = spacing * 0.3;
  const cols = Math.ceil(ctx.width / spacing) + 1;
  const rows = Math.ceil(ctx.height / spacing) + 2;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cx = col * spacing + (row % 2) * halfW;
      const cy = row * halfH;
      const pts = [
        `${cx.toFixed(1)},${(cy - halfH).toFixed(1)}`,
        `${(cx + halfW).toFixed(1)},${cy.toFixed(1)}`,
        `${cx.toFixed(1)},${(cy + halfH).toFixed(1)}`,
        `${(cx - halfW).toFixed(1)},${cy.toFixed(1)}`,
      ];
      const fill = (row + col) % 3 === 0 && ctx.rng() > 0.5 ? accent : 'none';
      prims.push({
        type: 'polygon',
        points: pts.join(' '),
        fill,
        stroke: fill !== 'none' ? accent : fg,
        strokeWidth: fill !== 'none' ? 0 : 1,
        opacity: fill !== 'none' ? 0.3 : 0.5,
      });
    }
  }
  return prims;
}

function hudElements(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const accent = ctx.colorRoles.accent ? ctx.palette.colors[ctx.colorRoles.accent] : fg;
  const cx = ctx.width / 2;
  const cy = ctx.height / 2;
  const r = Math.min(ctx.width, ctx.height) * 0.35;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  prims.push({ type: 'circle', cx, cy, r, fill: 'none', stroke: fg, strokeWidth: 1, opacity: 0.5 });
  prims.push({ type: 'circle', cx, cy, r: r * 0.15, fill: 'none', stroke: fg, strokeWidth: 1, opacity: 0.6 });
  prims.push({
    type: 'line',
    x1: cx - r * 1.1,
    y1: cy,
    x2: cx + r * 1.1,
    y2: cy,
    stroke: fg,
    strokeWidth: 0.5,
    opacity: 0.4,
  });
  prims.push({
    type: 'line',
    x1: cx,
    y1: cy - r * 1.1,
    x2: cx,
    y2: cy + r * 1.1,
    stroke: fg,
    strokeWidth: 0.5,
    opacity: 0.4,
  });
  const tickCount = 8;
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const inner = r * 0.85;
    const outer = r * (i % 2 === 0 ? 0.95 : 1.0);
    prims.push({
      type: 'line',
      x1: cx + Math.cos(angle) * inner,
      y1: cy + Math.sin(angle) * inner,
      x2: cx + Math.cos(angle) * outer,
      y2: cy + Math.sin(angle) * outer,
      stroke: i % 2 === 0 ? accent : fg,
      strokeWidth: i % 2 === 0 ? 2 : 1,
      opacity: 0.7,
    });
  }
  const sweepAngle = 0.2 + ctx.rng() * 0.4;
  const sweepStart = -Math.PI / 2 - sweepAngle * Math.PI;
  const sweepEnd = -Math.PI / 2 + sweepAngle * Math.PI;
  const arcSteps = 20;
  const arcD: string[] = [];
  for (let i = 0; i <= arcSteps; i++) {
    const a = sweepStart + (i / arcSteps) * (sweepEnd - sweepStart);
    const px = cx + Math.cos(a) * r * 0.7;
    const py = cy + Math.sin(a) * r * 0.7;
    arcD.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
  }
  prims.push({ type: 'path', d: arcD.join(' '), fill: 'none', stroke: accent, strokeWidth: 2.5, opacity: 0.8 });
  return prims;
}

function speedTrails(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const accent = ctx.colorRoles.accent ? ctx.palette.colors[ctx.colorRoles.accent] : fg;
  const count = 4 + Math.floor(ctx.variant * 6);
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  const dir = Math.floor(ctx.rng() * 2);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    if (dir === 0) {
      const y = ctx.height * (0.1 + t * 0.8);
      const startX = 0;
      const endX = ctx.width * (0.3 + ctx.rng() * 0.7);
      const taper = 1 + ctx.rng() * 3;
      const midY = y + (ctx.rng() - 0.5) * 6;
      prims.push({
        type: 'polygon',
        points: `${startX},${y - taper} ${endX},${midY} ${startX},${y + taper}`,
        fill: ctx.rng() > 0.5 ? accent : fg,
        opacity: 0.2 + ctx.rng() * 0.5,
      });
    } else {
      const x = ctx.width * (0.1 + t * 0.8);
      const startY = 0;
      const endY = ctx.height * (0.3 + ctx.rng() * 0.7);
      const taper = 1 + ctx.rng() * 3;
      const midX = x + (ctx.rng() - 0.5) * 6;
      prims.push({
        type: 'polygon',
        points: `${x - taper},${startY} ${midX},${endY} ${x + taper},${startY}`,
        fill: ctx.rng() > 0.5 ? accent : fg,
        opacity: 0.2 + ctx.rng() * 0.5,
      });
    }
  }
  return prims;
}

function dataVizMini(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const accent = ctx.colorRoles.accent ? ctx.palette.colors[ctx.colorRoles.accent] : fg;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  const mode = Math.floor(ctx.variant * 3 + ctx.rng() * 2.9);
  if (mode === 0) {
    const bars = 4 + Math.floor(ctx.rng() * 4);
    const gap = ctx.width * 0.1;
    const barW = (ctx.width - gap * (bars + 1)) / bars;
    const maxH = ctx.height * 0.8;
    for (let i = 0; i < bars; i++) {
      const h = maxH * (0.2 + ctx.rng() * 0.8);
      const x = gap + i * (barW + gap);
      const y = ctx.height - h;
      prims.push({ type: 'rect', x, y, width: barW, height: h, fill: i % 2 === 0 ? fg : accent, opacity: 0.7, rx: 1 });
    }
  } else if (mode === 1) {
    const points = 6 + Math.floor(ctx.rng() * 6);
    const d: string[] = [];
    for (let i = 0; i < points; i++) {
      const x = (i / (points - 1)) * ctx.width;
      const y = ctx.height * (0.1 + ctx.rng() * 0.8);
      d.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    prims.push({
      type: 'path',
      d: d.join(' '),
      fill: 'none',
      stroke: accent,
      strokeWidth: 2,
      opacity: 0.8,
      strokeLinecap: 'round',
    });
    for (let i = 0; i < points; i++) {
      const x = (i / (points - 1)) * ctx.width;
      const y = ctx.height * (0.1 + (() => ctx.rng() * 0.8)());
      prims.push({ type: 'circle', cx: x, cy: y, r: 2.5, fill: fg, opacity: 0.9 });
    }
  } else {
    const gaugeR = Math.min(ctx.width, ctx.height) * 0.35;
    const cx = ctx.width / 2;
    const cy = ctx.height / 2 + gaugeR * 0.3;
    prims.push({
      type: 'path',
      d: `M${cx - gaugeR},${cy} A${gaugeR},${gaugeR} 0 0,1 ${cx + gaugeR},${cy}`,
      fill: 'none',
      stroke: fg,
      strokeWidth: 3,
      opacity: 0.4,
    });
    const fillAngle = ctx.rng() * Math.PI;
    const fillEndX = cx + gaugeR * Math.cos(Math.PI - fillAngle);
    const fillEndY = cy - gaugeR * Math.sin(Math.PI - fillAngle);
    const largeArc = fillAngle > Math.PI / 2 ? 1 : 0;
    prims.push({
      type: 'path',
      d: `M${cx - gaugeR},${cy} A${gaugeR},${gaugeR} 0 ${largeArc},1 ${fillEndX.toFixed(1)},${fillEndY.toFixed(1)}`,
      fill: 'none',
      stroke: accent,
      strokeWidth: 3,
      opacity: 0.8,
      strokeLinecap: 'round',
    });
    const needleAngle = Math.PI - ctx.rng() * Math.PI;
    const needleLen = gaugeR * 0.85;
    prims.push({
      type: 'line',
      x1: cx,
      y1: cy,
      x2: cx + Math.cos(needleAngle) * needleLen,
      y2: cy - Math.sin(needleAngle) * needleLen,
      stroke: fg,
      strokeWidth: 1.5,
      opacity: 0.9,
    });
    prims.push({ type: 'circle', cx, cy, r: 3, fill: fg, opacity: 1 });
  }
  return prims;
}

function mazeCellKey(row: number, column: number): string {
  return `${row},${column}`;
}

function mazePattern(ctx: PatternRenderContext): VectorPrimitive[] {
  const bg = ctx.palette.colors[ctx.colorRoles.background];
  const fg = ctx.palette.colors[ctx.colorRoles.foreground];
  const accent = ctx.colorRoles.accent ? ctx.palette.colors[ctx.colorRoles.accent] : fg;
  const prims: VectorPrimitive[] = [{ type: 'rect', x: 0, y: 0, width: ctx.width, height: ctx.height, fill: bg }];
  const cols = 4 + Math.floor(ctx.variant * 3);
  const rows = 4 + Math.floor(ctx.variant * 3);
  const cw = ctx.width / cols;
  const ch = ctx.height / rows;
  const grid: boolean[][][] = [];
  for (let r = 0; r < rows; r++) {
    grid[r] = [];
    for (let c = 0; c < cols; c++) {
      grid[r]![c] = [true, true, true, true];
    }
  }
  const visited = new Set<string>();
  const stack: Array<[number, number]> = [];
  const neighbors = (r: number, c: number): Array<[number, number, number]> => {
    const n: Array<[number, number, number]> = [];
    if (r > 0) n.push([r - 1, c, 0]);
    if (r < rows - 1) n.push([r + 1, c, 1]);
    if (c > 0) n.push([r, c - 1, 2]);
    if (c < cols - 1) n.push([r, c + 1, 3]);
    return n;
  };
  const startR = Math.floor(ctx.rng() * rows);
  const startC = Math.floor(ctx.rng() * cols);
  visited.add(mazeCellKey(startR, startC));
  stack.push([startR, startC]);
  while (stack.length > 0) {
    const [cr, cc] = stack.at(-1)!;
    const unvisited: Array<[number, number, number]> = neighbors(cr, cc).filter(
      ([nr, nc]) => !visited.has(mazeCellKey(nr, nc)),
    );
    if (unvisited.length > 0) {
      const [nr, nc, dir] = unvisited[Math.floor(ctx.rng() * unvisited.length)]!;
      const opposite = dir === 0 ? 1 : dir === 1 ? 0 : dir === 2 ? 3 : 2;
      grid[cr]![cc]![dir] = false;
      grid[nr]![nc]![opposite] = false;
      visited.add(mazeCellKey(nr, nc));
      stack.push([nr, nc]);
    } else {
      stack.pop();
    }
  }
  const wallColor = fg;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * ch;
      const entry = grid[r]![c]!;
      if (entry[0])
        prims.push({
          type: 'line',
          x1: x,
          y1: y,
          x2: x + cw,
          y2: y,
          stroke: wallColor,
          strokeWidth: 1.5,
          opacity: 0.6,
        });
      if (entry[1])
        prims.push({
          type: 'line',
          x1: x,
          y1: y + ch,
          x2: x + cw,
          y2: y + ch,
          stroke: wallColor,
          strokeWidth: 1.5,
          opacity: 0.6,
        });
      if (entry[2])
        prims.push({
          type: 'line',
          x1: x,
          y1: y,
          x2: x,
          y2: y + ch,
          stroke: wallColor,
          strokeWidth: 1.5,
          opacity: 0.6,
        });
      if (entry[3])
        prims.push({
          type: 'line',
          x1: x + cw,
          y1: y,
          x2: x + cw,
          y2: y + ch,
          stroke: wallColor,
          strokeWidth: 1.5,
          opacity: 0.6,
        });
    }
  }
  const solvR = Math.floor(ctx.rng() * rows);
  const solvC = Math.floor(ctx.rng() * cols);
  prims.push({ type: 'circle', cx: solvC * cw + cw / 2, cy: solvR * ch + ch / 2, r: 3, fill: accent, opacity: 0.9 });
  return prims;
}

export const PATTERN_DEFINITIONS: PatternDefinition[] = [
  {
    id: 'cell-background',
    label: 'Cell Background',
    category: 'material',
    weight: 0,
    allowedSpans: [{ colSpan: 1, rowSpan: 1 }],
    supportsRotation: false,
    supportsFlip: false,
    render: cellBackground,
  },
  {
    id: 'diagonal-split',
    label: 'Diagonal Split',
    category: 'material',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: diagonalSplit,
  },
  {
    id: 'vertical-stripes',
    label: 'Vertical Stripes',
    category: 'material',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 3, rowSpan: 1 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: verticalStripes,
  },
  {
    id: 'horizontal-stripes',
    label: 'Horizontal Stripes',
    category: 'speed',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
      { colSpan: 1, rowSpan: 3 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: horizontalStripes,
  },
  {
    id: 'checkerboard',
    label: 'Checkerboard',
    category: 'material',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 2 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: checkerboard,
  },
  {
    id: 'dot-matrix',
    label: 'Dot Matrix',
    category: 'signal',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: dotMatrix,
  },
  {
    id: 'concentric-circles',
    label: 'Concentric Circles',
    category: 'schematic',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 2 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: concentricCircles,
  },
  {
    id: 'quarter-circle-corners',
    label: 'Quarter Circle Corners',
    category: 'schematic',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: quarterCircleCorners,
  },
  {
    id: 'half-circle',
    label: 'Half Circle',
    category: 'schematic',
    weight: 2,
    allowedSpans: [{ colSpan: 1, rowSpan: 1 }],
    supportsRotation: true,
    supportsFlip: true,
    render: halfCircle,
  },
  {
    id: 'cross-plus',
    label: 'Cross / Plus',
    category: 'tactical',
    weight: 2,
    allowedSpans: [{ colSpan: 1, rowSpan: 1 }],
    supportsRotation: false,
    supportsFlip: false,
    render: crossPlus,
  },
  {
    id: 'zigzag',
    label: 'Zigzag',
    category: 'speed',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
      { colSpan: 1, rowSpan: 3 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: zigzag,
  },
  {
    id: 'frame-border',
    label: 'Frame / Border',
    category: 'corporate',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
      { colSpan: 2, rowSpan: 2 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: frameBorder,
  },
  {
    id: 'speedline-field',
    label: 'Speedline Field',
    category: 'speed',
    weight: 3,
    allowedSpans: [
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 3, rowSpan: 1 },
      { colSpan: 3, rowSpan: 2 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: speedlineField,
  },
  {
    id: 'coordinate-grid',
    label: 'Coordinate Grid',
    category: 'schematic',
    weight: 2,
    allowedSpans: [
      { colSpan: 2, rowSpan: 2 },
      { colSpan: 3, rowSpan: 2 },
      { colSpan: 2, rowSpan: 3 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: coordinateGrid,
  },
  {
    id: 'hazard-diagonal',
    label: 'Hazard Diagonal',
    category: 'tactical',
    weight: 2,
    allowedSpans: [
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 3, rowSpan: 1 },
      { colSpan: 2, rowSpan: 2 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: hazardDiagonal,
  },
  {
    id: 'data-dots',
    label: 'Data Dots',
    category: 'signal',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 2, rowSpan: 2 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: dataDots,
  },
  {
    id: 'radial-burst',
    label: 'Radial Burst',
    category: 'speed',
    weight: 2,
    allowedSpans: [
      { colSpan: 2, rowSpan: 2 },
      { colSpan: 3, rowSpan: 2 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: radialBurst,
  },
  {
    id: 'hexagon-grid',
    label: 'Hexagon Grid',
    category: 'schematic',
    weight: 2,
    allowedSpans: [
      { colSpan: 2, rowSpan: 2 },
      { colSpan: 2, rowSpan: 3 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: hexagonGrid,
  },
  {
    id: 'waveform',
    label: 'Waveform',
    category: 'signal',
    weight: 2,
    allowedSpans: [
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 3, rowSpan: 1 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: waveform,
  },
  {
    id: 'corner-accents',
    label: 'Corner Accents',
    category: 'corporate',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
    ],
    supportsRotation: false,
    supportsFlip: true,
    render: cornerAccents,
  },
  {
    id: 'circuit-traces',
    label: 'Circuit Traces',
    category: 'tactical',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
      { colSpan: 2, rowSpan: 2 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: circuitTraces,
  },
  {
    id: 'isometric-grid',
    label: 'Isometric Grid',
    category: 'schematic',
    weight: 2,
    allowedSpans: [
      { colSpan: 2, rowSpan: 2 },
      { colSpan: 3, rowSpan: 2 },
      { colSpan: 2, rowSpan: 3 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: isometricGrid,
  },
  {
    id: 'hud-elements',
    label: 'HUD Elements',
    category: 'signal',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
      { colSpan: 2, rowSpan: 2 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: hudElements,
  },
  {
    id: 'speed-trails',
    label: 'Speed Trails',
    category: 'speed',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
      { colSpan: 3, rowSpan: 1 },
    ],
    supportsRotation: false,
    supportsFlip: false,
    render: speedTrails,
  },
  {
    id: 'data-viz-mini',
    label: 'Data Viz Mini',
    category: 'signal',
    weight: 2,
    allowedSpans: [
      { colSpan: 1, rowSpan: 1 },
      { colSpan: 2, rowSpan: 1 },
      { colSpan: 1, rowSpan: 2 },
      { colSpan: 2, rowSpan: 2 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: dataVizMini,
  },
  {
    id: 'maze-pattern',
    label: 'Maze',
    category: 'tactical',
    weight: 2,
    allowedSpans: [
      { colSpan: 2, rowSpan: 2 },
      { colSpan: 3, rowSpan: 2 },
      { colSpan: 2, rowSpan: 3 },
      { colSpan: 3, rowSpan: 3 },
    ],
    supportsRotation: true,
    supportsFlip: true,
    render: mazePattern,
  },
];

let customPatternRegistry: PatternDefinition[] = [];
let allDefsCache: PatternDefinition[] | null = null;
const customPatternGroups = new Map<string, Set<string>>();

export function registerCustomPatterns(patterns: PatternDefinition[]): void {
  const existingIds = new Set(patterns.map((p) => p.id));
  customPatternRegistry = [...customPatternRegistry.filter((p) => !existingIds.has(p.id)), ...patterns];
  allDefsCache = null; // invalidate cache
}

/** Atomically replace a named custom source so deleted imports leave the runtime registry. */
export function replaceCustomPatternGroup(group: string, patterns: PatternDefinition[]): void {
  const previousIds = customPatternGroups.get(group) ?? new Set<string>();
  const nextIds = new Set(patterns.map((pattern) => pattern.id));
  customPatternRegistry = customPatternRegistry.filter(
    (pattern) => !previousIds.has(pattern.id) || nextIds.has(pattern.id),
  );
  registerCustomPatterns(patterns);
  customPatternGroups.set(group, nextIds);
  allDefsCache = null;
}

export function getPatternDefinition(id: string): PatternDefinition | undefined {
  return customPatternRegistry.find((p) => p.id === id) ?? PATTERN_DEFINITIONS.find((p) => p.id === id);
}

export function getAllPatternDefinitions(): PatternDefinition[] {
  if (!allDefsCache) {
    allDefsCache = [...PATTERN_DEFINITIONS, ...customPatternRegistry];
  }
  return allDefsCache;
}
