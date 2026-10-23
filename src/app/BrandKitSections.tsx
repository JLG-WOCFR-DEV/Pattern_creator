import type { RefObject } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { simulateColorVision, type ColorVisionMode, type ContrastAudit } from '../brand-kit/accessibility.js';
import { createBrandKitManifest, getBrandFormats } from '../brand-kit/formats.js';
import { logoDataUrl } from '../brand-kit/logo.js';
import type { BrandFormatId, BrandKit, BrandSemanticRole, LogoCorner } from '../brand-kit/types.js';
import type { GeneratorConfig } from '../generator/types.js';
import { brandKitStyles, buttonStyles, inputStyles, panelStyles } from '../styles/components.stylex';
import { FormSelect } from './components/FormSelect.js';

const ROLE_LABELS: Record<BrandSemanticRole, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  highlight: 'Highlight',
  background: 'Background',
  surface: 'Surface',
  text: 'Text',
  muted: 'Muted text',
  warning: 'Warning',
};
const ROLE_ORDER = Object.keys(ROLE_LABELS) as BrandSemanticRole[];
const VISION_MODES: Array<{ id: ColorVisionMode; label: string }> = [
  { id: 'protanopia', label: 'Protanopia approximation' },
  { id: 'deuteranopia', label: 'Deuteranopia approximation' },
  { id: 'tritanopia', label: 'Tritanopia approximation' },
];

function downloadManifest(kit: BrandKit): void {
  const data = JSON.stringify(createBrandKitManifest(kit), null, 2);
  const anchor = document.createElement('a');
  anchor.href = `data:application/json;charset=utf-8,${encodeURIComponent(data)}`;
  anchor.download = `${
    kit.name
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/(^-|-$)/gu, '') || 'brand-kit'
  }-formats.json`;
  anchor.click();
}

type BrandKitHeaderProps = {
  kits: BrandKit[];
  selectedId: string;
  selectedKit: BrandKit | null;
  status: string;
  canApplyPalette: boolean;
  sceneConfig?: GeneratorConfig;
  exportingPack: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onApply: () => void;
  onExport: () => void;
  onCancelExport: () => void;
  onUpdate: (kit: BrandKit) => void;
};

export function BrandKitHeader({
  kits,
  selectedId,
  selectedKit,
  status,
  canApplyPalette,
  sceneConfig,
  exportingPack,
  onSelect,
  onCreate,
  onApply,
  onExport,
  onCancelExport,
  onUpdate,
}: BrandKitHeaderProps) {
  return (
    <>
      <div {...stylex.props(brandKitStyles.heading)}>
        <h3 id="brand-kit-heading" {...stylex.props(brandKitStyles.title)}>
          Brand kit
        </h3>
      </div>
      <p {...stylex.props(brandKitStyles.description)}>
        Local kits: semantic colors, optional SVG logo, and a ZIP of live-scene formats. Not added to share URLs.
      </p>
      <div {...stylex.props(brandKitStyles.actions)}>
        <Button {...stylex.props(buttonStyles.base)} onClick={onCreate}>
          Create from palette
        </Button>
        {selectedKit && (
          <Button
            {...stylex.props(buttonStyles.base)}
            onClick={onApply}
            title={
              canApplyPalette
                ? 'Write locked brand colors into this palette and keep it active on the scene'
                : 'Duplicate this built-in palette, apply locked brand colors, and select it for the scene'
            }
          >
            Apply to scene
          </Button>
        )}
        {((selectedKit && sceneConfig) || exportingPack) && (
          <Button
            {...stylex.props(buttonStyles.base, !exportingPack && buttonStyles.primary)}
            onClick={exportingPack ? onCancelExport : onExport}
            title={
              exportingPack
                ? 'Stop the pack export'
                : 'Raster each selected format as PNG and download a pack ZIP with the sidecar manifest'
            }
          >
            {exportingPack ? 'Cancel brand pack export' : 'Export brand pack ZIP'}
          </Button>
        )}
      </div>
      {kits.length > 0 && (
        <FormSelect
          layout="row"
          label="Current kit"
          value={selectedId}
          options={[{ value: '', label: 'Choose a kit' }, ...kits.map((kit) => ({ value: kit.id, label: kit.name }))]}
          onChange={onSelect}
          aria-label="Current brand kit"
        />
      )}
      {selectedKit && (
        <label {...stylex.props(panelStyles.controlRow)}>
          <span {...stylex.props(panelStyles.controlLabel)}>Kit name</span>
          <input
            type="text"
            value={selectedKit.name}
            onChange={(event) => onUpdate({ ...selectedKit, name: event.target.value.slice(0, 80) })}
            {...stylex.props(inputStyles.textInput)}
          />
        </label>
      )}
      {status && (
        <div {...stylex.props(brandKitStyles.notice)} role="status">
          {status}
        </div>
      )}
      {kits.length === 0 && (
        <div {...stylex.props(brandKitStyles.emptyState)}>
          <div>
            <h4 {...stylex.props(brandKitStyles.emptyTitle)}>Turn this palette into a reusable brand system</h4>
            <p {...stylex.props(brandKitStyles.description)}>
              Lock semantic colors, check contrast, add an SVG logo, and export the live scene in four formats.
            </p>
          </div>
          <Button {...stylex.props(buttonStyles.base, buttonStyles.primary)} onClick={onCreate}>
            Create your first brand kit
          </Button>
        </div>
      )}
    </>
  );
}

type BrandPackProps = {
  kit: BrandKit;
  fileInputRef: RefObject<HTMLInputElement | null>;
  selectedFormats: Set<BrandFormatId>;
  onLogo: (file: File | undefined) => void;
  onUpdate: (kit: BrandKit) => void;
  onDelete: () => void;
};

export function BrandPack({ kit, fileInputRef, selectedFormats, onLogo, onUpdate, onDelete }: BrandPackProps) {
  return (
    <div id="brand-pack" {...stylex.props(brandKitStyles.delivery)}>
      <h4 {...stylex.props(brandKitStyles.title)}>Brand pack</h4>
      <p {...stylex.props(brandKitStyles.description)}>Logo, formats, then ZIP from the live scene.</p>
      <div {...stylex.props(brandKitStyles.logoRow)}>
        {kit.logo && (
          <img
            src={logoDataUrl(kit.logo)}
            alt={`${kit.logo.name} logo preview`}
            {...stylex.props(brandKitStyles.logoPreview)}
          />
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".svg,image/svg+xml"
          onChange={(event) => onLogo(event.target.files?.[0])}
          {...stylex.props(brandKitStyles.fileInput)}
        />
        <Button {...stylex.props(buttonStyles.base)} onClick={() => fileInputRef.current?.click()}>
          {kit.logo ? 'Replace SVG logo' : 'Import SVG logo'}
        </Button>
        {kit.logo && (
          <Button {...stylex.props(buttonStyles.base)} onClick={() => onUpdate({ ...kit, logo: undefined })}>
            Remove logo
          </Button>
        )}
      </div>
      {kit.logo && (
        <div role="group" aria-label="Logo corner" {...stylex.props(brandKitStyles.cornerRow)}>
          {(
            [
              ['tl', 'Top left'],
              ['tr', 'Top right'],
              ['bl', 'Bottom left'],
              ['br', 'Bottom right'],
            ] as const
          ).map(([corner, label]) => (
            <button
              key={corner}
              type="button"
              aria-pressed={kit.logoCorner === corner}
              onClick={() => onUpdate({ ...kit, logoCorner: corner as LogoCorner })}
              {...stylex.props(brandKitStyles.cornerChip, kit.logoCorner === corner && brandKitStyles.cornerChipActive)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div {...stylex.props(brandKitStyles.formatList)}>
        {getBrandFormats(['hero', 'social', 'story', 'square']).map((format) => (
          <label key={format.id} {...stylex.props(brandKitStyles.format)}>
            <span {...stylex.props(brandKitStyles.formatLabel)}>
              {format.label}
              <span {...stylex.props(brandKitStyles.formatMeta)}>
                {format.canvas.width}×{format.canvas.height}
              </span>
            </span>
            <input
              type="checkbox"
              checked={selectedFormats.has(format.id)}
              onChange={(event) => {
                const formats = event.target.checked
                  ? [...new Set([...kit.formats, format.id])]
                  : kit.formats.filter((id) => id !== format.id);
                onUpdate({ ...kit, formats: formats as BrandFormatId[] });
              }}
            />
          </label>
        ))}
      </div>
      <div {...stylex.props(brandKitStyles.actions)}>
        <Button {...stylex.props(buttonStyles.base)} onClick={() => downloadManifest(kit)}>
          Download format manifest
        </Button>
        <Button {...stylex.props(buttonStyles.base)} onClick={onDelete}>
          Delete kit
        </Button>
      </div>
    </div>
  );
}

export function BrandColorEditor({
  kit,
  audit,
  onUpdate,
}: {
  kit: BrandKit;
  audit: ContrastAudit[];
  onUpdate: (kit: BrandKit) => void;
}) {
  return (
    <>
      <div {...stylex.props(brandKitStyles.roleList)} aria-label="Semantic brand colors">
        {ROLE_ORDER.map((role) => {
          const paletteRole = kit.roleBindings[role];
          const isLocked = kit.lockedRoles.includes(paletteRole);
          return (
            <div key={role} {...stylex.props(brandKitStyles.role)}>
              <span {...stylex.props(brandKitStyles.roleName)}>
                {ROLE_LABELS[role]} · {paletteRole}
              </span>
              <input
                type="color"
                aria-label={`${ROLE_LABELS[role]} color`}
                value={kit.colors[role]}
                onChange={(event) => onUpdate({ ...kit, colors: { ...kit.colors, [role]: event.target.value } })}
              />
              <label {...stylex.props(brandKitStyles.lockLabel)}>
                <input
                  type="checkbox"
                  checked={isLocked}
                  onChange={(event) => {
                    const lockedRoles = event.target.checked
                      ? [...new Set([...kit.lockedRoles, paletteRole])]
                      : kit.lockedRoles.filter((lockedRole) => lockedRole !== paletteRole);
                    onUpdate({ ...kit, lockedRoles });
                  }}
                />
                Lock
              </label>
            </div>
          );
        })}
      </div>
      <div>
        <h4 {...stylex.props(brandKitStyles.title)}>WCAG contrast audit</h4>
        <p {...stylex.props(brandKitStyles.description)}>
          Text is checked for normal AA 4.5:1 / AAA 7:1 and large AA 3:1 / AAA 4.5:1.
        </p>
        <div {...stylex.props(brandKitStyles.auditList)}>
          {audit.map((item) => (
            <div key={`${item.foreground}-${item.background}`} {...stylex.props(brandKitStyles.auditItem)}>
              <span>
                {ROLE_LABELS[item.foreground]} on {ROLE_LABELS[item.background]}
              </span>
              <span {...stylex.props(item.normalAa ? brandKitStyles.pass : brandKitStyles.fail)}>
                {item.ratio.toFixed(2)}:1 · normal {item.normalAa ? 'AA' : 'fails AA'} /{' '}
                {item.normalAaa ? 'AAA' : 'not AAA'} · large {item.largeAa ? 'AA' : 'fails AA'} /{' '}
                {item.largeAaa ? 'AAA' : 'not AAA'}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <h4 {...stylex.props(brandKitStyles.title)}>Color-vision simulations</h4>
        <p {...stylex.props(brandKitStyles.description)}>
          Approximate previews help identify colors that become hard to distinguish; they do not replace user research.
        </p>
        {VISION_MODES.map((mode) => (
          <div key={mode.id} {...stylex.props(brandKitStyles.auditItem)}>
            <span>{mode.label}</span>
            <div {...stylex.props(brandKitStyles.simulation)} aria-label={mode.label}>
              {ROLE_ORDER.map((role) => (
                <span
                  key={role}
                  title={`${ROLE_LABELS[role]}: ${simulateColorVision(kit.colors[role], mode.id)}`}
                  aria-label={`${ROLE_LABELS[role]} ${simulateColorVision(kit.colors[role], mode.id)}`}
                  {...stylex.props(brandKitStyles.simulationColor)}
                  style={{ backgroundColor: simulateColorVision(kit.colors[role], mode.id) }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
