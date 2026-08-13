import { useEffect, useMemo, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import type { GeneratorConfig, PaletteSpec } from '../generator/types.js';
import { auditBrandContrast, simulateColorVision, type ColorVisionMode } from '../brand-kit/accessibility.js';
import { exportBrandPackPngs } from '../brand-kit/export-pack.js';
import { setBrandPreviewLogo } from '../brand-kit/preview-logo.js';
import { createBrandKitManifest, getBrandFormats } from '../brand-kit/formats.js';
import { logoDataUrl, sanitizeBrandLogo } from '../brand-kit/logo.js';
import {
  applyBrandKitToPalette,
  createBrandKit,
  deleteBrandKit,
  loadBrandKits,
  saveBrandKit,
  setBrandRoleColor,
} from '../brand-kit/persistence.js';
import type { BrandFormatId, BrandKit, BrandSemanticRole, LogoCorner } from '../brand-kit/types.js';
import {
  addCustomPalette,
  duplicatePalette,
  getAllPalettes,
  getPaletteById,
  isBuiltInPalette,
  updateCustomPalette,
} from '../palettes/palette-manager.js';
import { persistFailureMessage } from '../utils/safe-storage.js';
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

type BrandKitProps = {
  palette: PaletteSpec;
  /** True when the current palette can be mutated in place (custom, not built-in). */
  canApplyPalette: boolean;
  /**
   * Apply locked brand colors onto a palette for the live scene.
   * Parent may auto-duplicate built-ins before saving.
   */
  onApplyPalette: (palette: PaletteSpec) => void;
  /** Live scene config used to raster multi-format PNG packs. */
  sceneConfig?: GeneratorConfig;
};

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

export function BrandKit({ palette, canApplyPalette, onApplyPalette, sceneConfig }: BrandKitProps) {
  const [kits, setKits] = useState<BrandKit[]>(() => loadBrandKits());
  const [selectedId, setSelectedId] = useState('');
  const [status, setStatus] = useState('');
  const [exportingPack, setExportingPack] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedKit = kits.find((kit) => kit.id === selectedId) ?? null;

  useEffect(() => {
    setBrandPreviewLogo(selectedKit?.logo, selectedKit?.logoCorner ?? 'br');
  }, [selectedKit]);

  const audit = useMemo(() => (selectedKit ? auditBrandContrast(selectedKit.colors) : []), [selectedKit]);
  const selectedFormats = useMemo(() => new Set(selectedKit?.formats ?? []), [selectedKit?.formats]);

  const saveKit = (next: BrandKit): boolean => {
    try {
      const result = saveBrandKit(next);
      if (!result.ok) {
        setStatus(persistFailureMessage(result.reason));
        return false;
      }
      setKits((current) => [...current.filter((kit) => kit.id !== next.id), next]);
      setSelectedId(next.id);
      return true;
    } catch {
      setStatus('Brand kit could not be saved.');
      return false;
    }
  };

  const handleCreate = () => {
    const kit = createBrandKit(palette);
    if (!saveKit(kit)) return;
    setStatus('Brand kit created from the selected palette.');
  };

  const updateKit = (next: BrandKit) => {
    if (!saveKit(next)) return;
    setStatus('Brand kit saved locally.');
  };

  const handleApplyToScene = () => {
    if (!selectedKit) return;
    // Parent duplicates built-ins so the live scene can always receive the kit.
    onApplyPalette(applyBrandKitToPalette(selectedKit, palette));
    setStatus(
      canApplyPalette
        ? 'Brand kit applied to the current scene palette.'
        : 'Brand kit applied: a custom copy is now the scene palette.',
    );
  };

  const handleExportPack = async () => {
    if (!selectedKit || !sceneConfig || exportingPack) return;
    const formats =
      selectedKit.formats.length > 0 ? selectedKit.formats : (['hero', 'social', 'story', 'square'] as BrandFormatId[]);
    setExportingPack(true);
    setStatus('Exporting brand pack PNGs…');
    try {
      const result = await exportBrandPackPngs(sceneConfig, selectedKit, {
        formatIds: formats,
        logoPlacement: { corner: selectedKit.logoCorner },
      });
      if (result.failed.length === 0) {
        setStatus(
          `Brand pack ZIP exported (${result.exported} PNG + pack manifest with ${result.manifest.files.length} file entries).`,
        );
      } else if (result.exported === 0) {
        setStatus('Brand pack export failed. Try a single PNG from Create.');
      } else {
        setStatus(`Exported ${result.exported} PNG + pack manifest; failed: ${result.failed.join(', ')}.`);
      }
    } catch {
      setStatus('Brand pack export failed.');
    } finally {
      setExportingPack(false);
    }
  };

  const handleLogo = (file: File | undefined) => {
    if (!file || !selectedKit) return;
    if (file.type !== 'image/svg+xml' && !file.name.toLowerCase().endsWith('.svg')) {
      setStatus('Choose an SVG logo.');
      return;
    }
    void file
      .text()
      .then((source) => {
        const logo = sanitizeBrandLogo(source, file.name);
        updateKit({ ...selectedKit, logo });
        setStatus('SVG logo imported locally. It is not included in shared URLs.');
      })
      .catch((error: unknown) => {
        setStatus(error instanceof Error ? error.message : 'The SVG logo could not be imported.');
      });
  };

  return (
    <section {...stylex.props(brandKitStyles.section)} aria-labelledby="brand-kit-heading">
      <div {...stylex.props(brandKitStyles.heading)}>
        <h3 id="brand-kit-heading" {...stylex.props(brandKitStyles.title)}>
          Brand kit
        </h3>
      </div>
      <p {...stylex.props(brandKitStyles.description)}>
        Local kits: semantic colors, optional SVG logo, and a ZIP of live-scene formats. Not added to share URLs.
      </p>

      <div {...stylex.props(brandKitStyles.actions)}>
        <Button {...stylex.props(buttonStyles.base)} onClick={handleCreate}>
          Create from palette
        </Button>
        {selectedKit && (
          <Button
            {...stylex.props(buttonStyles.base)}
            onClick={handleApplyToScene}
            title={
              canApplyPalette
                ? 'Write locked brand colors into this palette and keep it active on the scene'
                : 'Duplicate this built-in palette, apply locked brand colors, and select it for the scene'
            }
          >
            Apply to scene
          </Button>
        )}
        {selectedKit && sceneConfig && (
          <Button
            {...stylex.props(buttonStyles.base, buttonStyles.primary)}
            onClick={() => {
              void handleExportPack();
            }}
            disabled={exportingPack}
            title="Raster each selected format as PNG and download a pack ZIP with the sidecar manifest"
          >
            {exportingPack ? 'Exporting pack…' : 'Export brand pack ZIP'}
          </Button>
        )}
      </div>

      {selectedKit && (
        <div id="brand-pack" {...stylex.props(brandKitStyles.delivery)}>
          <h4 {...stylex.props(brandKitStyles.title)}>Brand pack</h4>
          <p {...stylex.props(brandKitStyles.description)}>Logo, formats, then ZIP from the live scene.</p>
          <div {...stylex.props(brandKitStyles.logoRow)}>
            {selectedKit.logo && (
              <img
                src={logoDataUrl(selectedKit.logo)}
                alt={`${selectedKit.logo.name} logo preview`}
                {...stylex.props(brandKitStyles.logoPreview)}
              />
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".svg,image/svg+xml"
              onChange={(event) => handleLogo(event.target.files?.[0])}
              {...stylex.props(brandKitStyles.fileInput)}
            />
            <Button {...stylex.props(buttonStyles.base)} onClick={() => fileInputRef.current?.click()}>
              {selectedKit.logo ? 'Replace SVG logo' : 'Import SVG logo'}
            </Button>
            {selectedKit.logo && (
              <Button
                {...stylex.props(buttonStyles.base)}
                onClick={() => updateKit({ ...selectedKit, logo: undefined })}
              >
                Remove logo
              </Button>
            )}
          </div>
          {selectedKit.logo && (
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
                  aria-pressed={selectedKit.logoCorner === corner}
                  onClick={() => updateKit({ ...selectedKit, logoCorner: corner as LogoCorner })}
                  {...stylex.props(
                    brandKitStyles.cornerChip,
                    selectedKit.logoCorner === corner && brandKitStyles.cornerChipActive,
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div {...stylex.props(brandKitStyles.formatList)}>
            {getBrandFormats(['hero', 'social', 'story', 'square']).map((format) => {
              const selected = selectedFormats.has(format.id);
              return (
                <label key={format.id} {...stylex.props(brandKitStyles.format)}>
                  <span {...stylex.props(brandKitStyles.formatLabel)}>
                    {format.label}
                    <span {...stylex.props(brandKitStyles.formatMeta)}>
                      {format.canvas.width}×{format.canvas.height}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={(event) => {
                      const formats = event.target.checked
                        ? [...new Set([...selectedKit.formats, format.id])]
                        : selectedKit.formats.filter((id) => id !== format.id);
                      updateKit({ ...selectedKit, formats: formats as BrandFormatId[] });
                    }}
                  />
                </label>
              );
            })}
          </div>
          <div {...stylex.props(brandKitStyles.actions)}>
            <Button {...stylex.props(buttonStyles.base)} onClick={() => downloadManifest(selectedKit)}>
              Download format manifest
            </Button>
            <Button
              {...stylex.props(buttonStyles.base)}
              onClick={() => {
                const result = deleteBrandKit(selectedKit.id);
                if (!result.ok) {
                  setStatus(persistFailureMessage(result.reason));
                  return;
                }
                setKits((current) => current.filter((kit) => kit.id !== selectedKit.id));
                setSelectedId('');
                setStatus('Brand kit deleted from local storage.');
              }}
            >
              Delete kit
            </Button>
          </div>
        </div>
      )}

      {kits.length > 0 && (
        <FormSelect
          layout="row"
          label="Current kit"
          value={selectedId}
          options={[{ value: '', label: 'Choose a kit' }, ...kits.map((kit) => ({ value: kit.id, label: kit.name }))]}
          onChange={setSelectedId}
          aria-label="Current brand kit"
        />
      )}

      {selectedKit && (
        <label {...stylex.props(panelStyles.controlRow)}>
          <span {...stylex.props(panelStyles.controlLabel)}>Kit name</span>
          <input
            type="text"
            value={selectedKit.name}
            onChange={(event) => updateKit({ ...selectedKit, name: event.target.value.slice(0, 80) })}
            {...stylex.props(inputStyles.textInput)}
          />
        </label>
      )}

      {status && (
        <div {...stylex.props(brandKitStyles.notice)} role="status">
          {status}
        </div>
      )}

      {!selectedKit && (
        <div {...stylex.props(brandKitStyles.notice)}>
          Create a kit to lock semantic colors, audit accessibility, import a logo, and export a reusable format
          manifest.
        </div>
      )}

      {selectedKit && (
        <>
          <div {...stylex.props(brandKitStyles.roleList)} aria-label="Semantic brand colors">
            {ROLE_ORDER.map((role) => {
              const paletteRole = selectedKit.roleBindings[role];
              const isLocked = selectedKit.lockedRoles.includes(paletteRole);
              return (
                <div key={role} {...stylex.props(brandKitStyles.role)}>
                  <span {...stylex.props(brandKitStyles.roleName)}>
                    {ROLE_LABELS[role]} · {paletteRole}
                  </span>
                  <input
                    type="color"
                    aria-label={`${ROLE_LABELS[role]} color`}
                    value={selectedKit.colors[role]}
                    onChange={(event) => updateKit(setBrandRoleColor(selectedKit, role, event.target.value))}
                  />
                  <label {...stylex.props(brandKitStyles.lockLabel)}>
                    <input
                      type="checkbox"
                      checked={isLocked}
                      onChange={(event) => {
                        const lockedRoles = event.target.checked
                          ? [...new Set([...selectedKit.lockedRoles, paletteRole])]
                          : selectedKit.lockedRoles.filter((lockedRole) => lockedRole !== paletteRole);
                        updateKit({ ...selectedKit, lockedRoles });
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
              Approximate previews help identify colors that become hard to distinguish; they do not replace user
              research.
            </p>
            {VISION_MODES.map((mode) => (
              <div key={mode.id} {...stylex.props(brandKitStyles.auditItem)}>
                <span>{mode.label}</span>
                <div {...stylex.props(brandKitStyles.simulation)} aria-label={mode.label}>
                  {ROLE_ORDER.map((role) => (
                    <span
                      key={role}
                      title={`${ROLE_LABELS[role]}: ${simulateColorVision(selectedKit.colors[role], mode.id)}`}
                      aria-label={`${ROLE_LABELS[role]} ${simulateColorVision(selectedKit.colors[role], mode.id)}`}
                      {...stylex.props(brandKitStyles.simulationColor)}
                      style={{ backgroundColor: simulateColorVision(selectedKit.colors[role], mode.id) }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/** Standalone Brand mode surface — not embedded in Palette Editor. */
export function BrandKitSurface({
  onSelectPalette,
  sceneConfig,
}: {
  onSelectPalette: (id: string) => void;
  sceneConfig: GeneratorConfig;
}) {
  const [palette, setPalette] = useState(
    () => getPaletteById(sceneConfig.paletteId) ?? (getAllPalettes()[0] as PaletteSpec),
  );

  useEffect(() => {
    setPalette(getPaletteById(sceneConfig.paletteId) ?? (getAllPalettes()[0] as PaletteSpec));
  }, [sceneConfig.paletteId]);

  const handleApplyPalette = (applied: PaletteSpec) => {
    if (isBuiltInPalette(palette.id)) {
      const copy = duplicatePalette(palette);
      const saved: PaletteSpec = { ...copy, colors: { ...applied.colors } };
      addCustomPalette(saved);
      setPalette(saved);
      onSelectPalette(saved.id);
      return;
    }
    const next = { ...palette, colors: { ...applied.colors } };
    updateCustomPalette(next);
    setPalette(next);
    onSelectPalette(palette.id);
  };

  return (
    <BrandKit
      canApplyPalette={!isBuiltInPalette(palette.id)}
      onApplyPalette={handleApplyPalette}
      palette={palette}
      sceneConfig={sceneConfig}
    />
  );
}
