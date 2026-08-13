// @ts-check
import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const GITHUB_RAW = 'https://raw.githubusercontent.com/itshover/itshover/master/icons';

const ICON_LIST = [
  'heart-icon',
  'star-icon',
  'rocket-icon',
  'sparkles-icon',
  'bulb-svg',
  'flame-icon',
  'like-icon',
  'bookmark-icon',
  'bell-off-icon',
  'lock-icon',
  'refresh-icon',
  'gear-icon',
  'message-circle-icon',
  'send-icon',
  'github-icon',
  'twitter-x-icon',
  'coffee-icon',
  'code-icon',
  'camera-icon',
  'moon-icon',
  'eye-icon',
  'download-icon',
  'home-icon',
  'clock-icon',
  'copy-icon',
  'trash-icon',
  'user-icon',
  'wallet-icon',
  'terminal-icon',
  'globe-icon',
  'magnifier-icon',
  'target-icon',
  'shield-check',
  'brain-circuit-icon',
  'cpu-icon',
  'gauge-icon',
  'layers-icon',
];

/** Build CSS keyframes from motion animation arrays */
function buildKeyframes(name, props, opts) {
  const duration = opts?.duration ?? 0.4;
  const arrays = {};

  // Collect all array-valued properties
  for (const [k, v] of Object.entries(props)) {
    if (Array.isArray(v)) arrays[k] = v;
  }

  if (!Object.keys(arrays).length) {
    // Simple value animation (e.g. { opacity: 0 }) - just snap
    return { name, keyframes: '', duration, isSimple: true };
  }

  // Find max length
  const len = Math.max(...Object.values(arrays).map((a) => a.length));
  const steps = [];

  for (let i = 0; i < len; i++) {
    const pct = Math.round((i / (len - 1)) * 100);
    const transforms = [];
    let opacityVal = null;

    for (const [k, arr] of Object.entries(arrays)) {
      const v = arr[Math.min(i, arr.length - 1)];
      if (k === 'scale') transforms.push(`scale(${v})`);
      else if (k === 'rotate') transforms.push(`rotate(${v}deg)`);
      else if (k === 'x') transforms.push(`translateX(${v}px)`);
      else if (k === 'y') transforms.push(`translateY(${v}px)`);
      else if (k === 'opacity') opacityVal = v;
    }

    let css = `${pct}% { `;
    if (transforms.length) css += `transform: ${transforms.join(' ')}; `;
    if (opacityVal !== null) css += `opacity: ${opacityVal}; `;
    css += '}';
    steps.push(css);
  }

  return { name, keyframes: steps.join('\n'), duration, isSimple: false };
}

function parseProps(code) {
  const props = {};
  // Match simple value props like scale: [1, 0.8, 1.2, 1] or scale: 1
  const propRegex = /(\w+):\s*(\[[^\]]*\]|[\d.]+)/g;
  let m;
  while ((m = propRegex.exec(code)) !== null) {
    let val = m[2];
    if (val.startsWith('[')) {
      val = JSON.parse(val.replace(/'/g, '"'));
    } else {
      val = parseFloat(val);
    }
    props[m[1]] = val;
  }
  return props;
}

/** Extract animation description from start() function body */
function extractAnimations(code, iconName) {
  // Find the start function body
  // Handle `const start = async () => { ... };` and `const start = useCallback(async () => { ... }, []);`
  const startMatch = code.match(
    /const\s+start\s*=\s*(?:useCallback\s*\(\s*)?async\s*\(\s*\)\s*=>\s*\{([\s\S]*?)\}(?:\s*,\s*\[[^\]]*\]\s*\))?\s*;/,
  );
  if (!startMatch) return [];

  const startBody = startMatch[1];
  const animCalls = [];
  const callRegex = /animate\s*\(\s*"([^"]+)"\s*,\s*\{([^}]*)\}\s*,\s*\{([^}]*)\}\s*,?\s*\)/g;
  let m;
  while ((m = callRegex.exec(startBody)) !== null) {
    const selector = m[1].replace(/^\./, '');
    const props = parseProps(m[2]);
    const opts = parseProps(m[3]);
    animCalls.push({ selector, props, opts });
  }

  // Deduplicate: if exactly same selector and same keyframe names, keep last
  const seen = new Set();
  const unique = [];
  for (const call of animCalls.reverse()) {
    const key = call.selector;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(call);
    }
  }
  unique.reverse();

  const result = [];
  for (const call of unique) {
    const cssName = `${iconName}-${call.selector}`;
    const kf = buildKeyframes(cssName, call.props, call.opts);
    if (kf.keyframes || kf.isSimple) {
      result.push({
        selector: call.selector,
        name: cssName,
        keyframes: kf.keyframes,
        duration: kf.duration,
        className: call.selector,
        isSimple: kf.isSimple,
      });
    }
  }
  return result;
}

/** Parse SVG content to extract paths/rects/circles */
function extractPaths(code) {
  const paths = [];

  // Track current motion.g className inheritance
  let currentGroupClass = '';
  const groupRegex = /<motion\.g\s+className="([^"]*)"[\s\S]*?>/g;
  const groupEndRegex = /<\/motion\.g>/g;

  // Strategy: find all path-like elements and check if they're inside a motion.g
  // Simpler: extract all elements, then determine group membership by position

  // Extract motion.path and motion.rect and motion.circle
  const elemRegex = /<(motion\.)?(path|rect|circle)\s+([^>]*?)>/g;
  let m;
  while ((m = elemRegex.exec(code)) !== null) {
    const isMotion = m[1] === 'motion.';
    const type = m[2];
    const attrs = m[3];

    const cls = attrs.match(/className="([^"]+)"/)?.[1] ?? '';
    const d = attrs.match(/d="([^"]+)"/)?.[1];
    const cx = attrs.match(/cx="([^"]+)"/)?.[1];
    const cy = attrs.match(/cy="([^"]+)"/)?.[1];
    const r = attrs.match(/r="([^"]+)"/)?.[1];
    const x = attrs.match(/x="([^"]+)"/)?.[1];
    const y = attrs.match(/y="([^"]+)"/)?.[1];
    const width = attrs.match(/width="([^"]+)"/)?.[1];
    const height = attrs.match(/height="([^"]+)"/)?.[1];
    const rx = attrs.match(/rx="([^"]+)"/)?.[1];

    // Parse fill/stroke - default to "none" for fill, undefined for stroke
    const fill = attrs.match(/fill="([^"]+)"/)?.[1] ?? 'none';
    const stroke = attrs.match(/stroke="([^"]+)"/)?.[1];
    const strokeWidth = attrs.match(/strokeWidth="([^"]+)"/)?.[1];

    // Extract transformOrigin from style
    const style = attrs.match(/style=\{([^}]+)\}/)?.[1];
    let transformOrigin = '50% 50%';
    if (style) {
      const toMatch = style.match(/transformOrigin:\s*([^,}]+)/);
      if (toMatch) transformOrigin = toMatch[1].replace(/["']/g, '').trim();
    }

    paths.push({
      className: cls || currentGroupClass,
      type,
      isMotion,
      d,
      cx,
      cy,
      r,
      x,
      y,
      width,
      height,
      rx,
      fill: fill === '{color}' ? 'currentColor' : fill,
      stroke: stroke === '{color}' ? 'currentColor' : stroke,
      strokeWidth: strokeWidth ? parseFloat(strokeWidth) : undefined,
      transformOrigin,
    });
  }

  // Also extract regular <path> elements (not motion.path) that are inside groups
  // These don't have className but inherit from parent group
  const pathOnlyRegex = /<path\s+([^>]*?)>/g;
  while ((m = pathOnlyRegex.exec(code)) !== null) {
    const attrs = m[1];
    // Skip if it has motion. prefix (already caught above)
    const prevChar = code[Math.max(0, m.index - 7)];
    if (prevChar === 'n') continue; // "motion." ends with 'n'

    const d = attrs.match(/d="([^"]+)"/)?.[1];
    if (!d) continue;
    const fill = attrs.match(/fill="([^"]+)"/)?.[1] ?? 'none';
    const stroke = attrs.match(/stroke="([^"]+)"/)?.[1];

    paths.push({
      className: currentGroupClass,
      type: 'path',
      isMotion: false,
      d,
      fill: fill === '{color}' ? 'currentColor' : fill,
      stroke: stroke === '{color}' ? 'currentColor' : stroke,
      transformOrigin: '50% 50%',
    });
  }

  return paths;
}

async function fetchIcon(name) {
  const url = `${GITHUB_RAW}/${name}.tsx`;
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`  Failed: ${name}`);
    return null;
  }
  return await res.text();
}

function extractIconData(name, code) {
  const vbMatch = code.match(/viewBox="([^"]+)"/);
  const viewBox = vbMatch ? vbMatch[1] : '0 0 24 24';

  const paths = extractPaths(code);
  const animations = extractAnimations(code, name);

  return {
    id: `itshover-${name}`,
    name: name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    viewBox,
    paths,
    cssAnimations: animations,
  };
}

async function main() {
  const icons = [];
  const uniqueNames = [...new Set(ICON_LIST)];

  for (const name of uniqueNames) {
    process.stdout.write(`Fetching ${name}...`);
    const code = await fetchIcon(name);
    if (!code) {
      process.stdout.write(' SKIP\n');
      continue;
    }
    const data = extractIconData(name, code);
    icons.push(data);
    process.stdout.write(` ${data.paths.length}p ${data.cssAnimations.length}a\n`);
  }

  const lines = [
    '// Auto-generated from ItsHover icons',
    '// Source: https://github.com/itshover/itshover',
    '',
    'export interface ItsHoverPath {',
    '  className: string;',
    '  type: string;',
    '  isMotion: boolean;',
    '  d?: string;',
    '  cx?: string; cy?: string; r?: string;',
    '  x?: string; y?: string; width?: string; height?: string; rx?: string;',
    '  fill: string;',
    '  stroke?: string;',
    '  strokeWidth?: number;',
    '  transformOrigin: string;',
    '}',
    '',
    'export interface ItsHoverAnimation {',
    '  selector: string;',
    '  className: string;',
    '  name: string;',
    '  keyframes: string;',
    '  duration: number;',
    '  isSimple: boolean;',
    '}',
    '',
    'export interface ItsHoverIcon {',
    '  id: string;',
    '  name: string;',
    '  viewBox: string;',
    '  paths: ItsHoverPath[];',
    '  cssAnimations: ItsHoverAnimation[];',
    '}',
    '',
    `export const ITSHOVER_ICONS: ItsHoverIcon[] = ${JSON.stringify(icons, null, 2)};`,
    '',
    'export function getItsHoverIcon(id: string): ItsHoverIcon | undefined {',
    '  return ITSHOVER_ICONS.find((i) => i.id === id);',
    '}',
    '',
    `export function getItsHoverCSS(): string {`,
    `  let css = '';`,
    `  for (const icon of ITSHOVER_ICONS) {`,
    `    for (const anim of icon.cssAnimations) {`,
    `      if (!anim.keyframes && !anim.isSimple) continue;`,
    `      if (anim.keyframes) {`,
    `        css += '@keyframes ' + anim.name + ' {\\n' + anim.keyframes + '\\n}\\n';`,
    `      }`,
    `      // On hover (or trigger), apply the animation to the target class`,
    `      css += '[data-icon-id="' + icon.id + '"]:hover .' + anim.selector.replace(/\\..*/g, '') + ',\\n';`,
    `      css += '[data-icon-id="' + icon.id + '"].triggered .' + anim.selector.replace(/\\..*/g, '') + ' {\\n';`,
    `      if (anim.keyframes) {`,
    `        css += '  animation: ' + anim.name + ' ' + anim.duration + 's ease-out;\\n';`,
    `      }`,
    `      if (anim.isSimple) {`,
    `        // For simple value animations, we just need to transition`,
    `        css += '  transition: all ' + anim.duration + 's ease-out;\\n';`,
    `      }`,
    `      css += '}\\n';`,
    `    }`,
    `  }`,
    `  return css;`,
    `}`,
    '',
  ];

  const outPath = join(__dirname, '..', 'src', 'assets', 'itshover-icons.ts');
  writeFileSync(outPath, lines.join('\n'), 'utf-8');
  console.log(`\nWrote ${lines.length} lines to ${outPath}`);
  console.log(`Extracted ${icons.length} icons`);

  const idsPath = join(__dirname, '..', 'src', 'assets', 'itshover-ids.ts');
  const hoverIds = icons.map((icon) => icon.id);
  writeFileSync(
    idsPath,
    [
      '// Generated by scripts/fetch-itshover-icons.mjs. Do not edit.',
      '// Names-only manifest: keeps itshover-icons.ts (SVG + keyframes) off the boot graph.',
      '',
      `export const ITSHOVER_IDS: readonly string[] = ${JSON.stringify(hoverIds, null, 2)};`,
      '',
    ].join('\n'),
  );
  console.log(`Wrote ${hoverIds.length} ItsHover IDs to src/assets/itshover-ids.ts`);
}

main().catch(console.error);
