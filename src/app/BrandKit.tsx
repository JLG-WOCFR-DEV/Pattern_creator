import { useEffect, useMemo, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { useCollectionRefresh } from './hooks/useCollectionRefresh.js';
import { auditBrandContrast } from '../brand-kit/accessibility.js';
import { exportBrandPackPngs } from '../brand-kit/export-pack.js';
import { sanitizeBrandLogo } from '../brand-kit/logo.js';
import {
  applyBrandKitToPalette,
  createBrandKit,
  deleteBrandKit,
  loadBrandKits,
  saveBrandKit,
} from '../brand-kit/persistence.js';
import { setBrandPreviewLogo } from '../brand-kit/preview-logo.js';
import type { BrandFormatId, BrandKit as BrandKitData } from '../brand-kit/types.js';
import type { GeneratorConfig, PaletteSpec } from '../generator/types.js';
import {
  addCustomPalette,
  duplicatePalette,
  getAllPalettes,
  getPaletteById,
  isBuiltInPalette,
  updateCustomPalette,
} from '../palettes/palette-manager.js';
import { brandKitStyles } from '../styles/components.stylex';
import { persistFailureMessage } from '../utils/safe-storage.js';
import { BrandColorEditor, BrandKitHeader, BrandPack } from './BrandKitSections.js';

type BrandKitProps = {
  palette: PaletteSpec;
  /** True when the current palette can be mutated in place (custom, not built-in). */
  canApplyPalette: boolean;
  /** Apply locked brand colors onto a palette for the live scene. */
  onApplyPalette: (palette: PaletteSpec) => void;
  /** Live scene config used to raster multi-format PNG packs. */
  sceneConfig?: GeneratorConfig;
};

export function BrandKit({ palette, canApplyPalette, onApplyPalette, sceneConfig }: BrandKitProps) {
  const [kits, setKits] = useState<BrandKitData[]>(() => loadBrandKits());
  const [selectedId, setSelectedId] = useState(() => loadBrandKits()[0]?.id ?? '');
  useCollectionRefresh('brand-kits', () => setKits(loadBrandKits()));
  const [status, setStatus] = useState('');
  const [exportingPack, setExportingPack] = useState(false);
  const exportJobRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedKit = kits.find((kit) => kit.id === selectedId) ?? null;
  const audit = useMemo(() => (selectedKit ? auditBrandContrast(selectedKit.colors) : []), [selectedKit]);
  const selectedFormats = useMemo(() => new Set(selectedKit?.formats ?? []), [selectedKit?.formats]);

  useEffect(() => {
    setBrandPreviewLogo(selectedKit?.logo, selectedKit?.logoCorner ?? 'br');
  }, [selectedKit]);

  useEffect(
    () => () => {
      exportJobRef.current?.abort();
      exportJobRef.current = null;
    },
    [],
  );

  const saveKit = (next: BrandKitData): boolean => {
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
    if (!saveKit(createBrandKit(palette))) return;
    setStatus('Brand kit created from the selected palette.');
  };
  const updateKit = (next: BrandKitData) => {
    if (!saveKit(next)) return;
    setStatus('Brand kit saved locally.');
  };
  const handleApplyToScene = () => {
    if (!selectedKit) return;
    onApplyPalette(applyBrandKitToPalette(selectedKit, palette));
    setStatus(
      canApplyPalette
        ? 'Brand kit applied to the current scene palette.'
        : 'Brand kit applied: a custom copy is now the scene palette.',
    );
  };

  const handleExportPack = async () => {
    if (!selectedKit || !sceneConfig || exportJobRef.current) return;
    const controller = new AbortController();
    exportJobRef.current = controller;
    const formats =
      selectedKit.formats.length > 0 ? selectedKit.formats : (['hero', 'social', 'story', 'square'] as BrandFormatId[]);
    setExportingPack(true);
    setStatus('Exporting brand pack PNGs…');
    try {
      const result = await exportBrandPackPngs(sceneConfig, selectedKit, {
        signal: controller.signal,
        formatIds: formats,
        logoPlacement: { corner: selectedKit.logoCorner },
        onProgress: (completed, total, label) => {
          if (exportJobRef.current === controller && !controller.signal.aborted)
            setStatus(`Rendering PNG ${completed}/${total} (${label})…`);
        },
      });
      if (exportJobRef.current !== controller) return;
      if (result.status === 'cancelled') {
        setStatus('Brand pack export cancelled.');
        return;
      }
      if (result.status === 'failed') {
        setStatus(result.error.message);
        return;
      }
      if (result.failed.length === 0) {
        setStatus(
          result.delivery === 'zip'
            ? `Brand pack ZIP exported (${result.exported} PNG + pack manifest with ${result.manifest.files.length} file entries).`
            : `ZIP unavailable. Exported ${result.exported} PNG and the pack manifest separately.`,
        );
      } else if (result.exported === 0) {
        setStatus('Brand pack export failed. Try a single PNG from Create.');
      } else {
        setStatus(`Exported ${result.exported} PNG + pack manifest; failed formats: ${result.failed.join(', ')}.`);
      }
    } catch {
      if (exportJobRef.current === controller) setStatus('Brand pack export failed.');
    } finally {
      if (exportJobRef.current === controller) {
        exportJobRef.current = null;
        setExportingPack(false);
      }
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
        updateKit({ ...selectedKit, logo: sanitizeBrandLogo(source, file.name) });
        setStatus('SVG logo imported locally. It is not included in shared URLs.');
      })
      .catch((error: unknown) => {
        setStatus(error instanceof Error ? error.message : 'The SVG logo could not be imported.');
      });
  };

  const handleDelete = () => {
    if (!selectedKit) return;
    const result = deleteBrandKit(selectedKit.id);
    if (!result.ok) {
      setStatus(persistFailureMessage(result.reason));
      return;
    }
    setKits((current) => current.filter((kit) => kit.id !== selectedKit.id));
    setSelectedId('');
    setStatus('Brand kit deleted from local storage.');
  };

  return (
    <section {...stylex.props(brandKitStyles.section)} aria-labelledby="brand-kit-heading">
      <BrandKitHeader
        kits={kits}
        selectedId={selectedId}
        selectedKit={selectedKit}
        status={status}
        canApplyPalette={canApplyPalette}
        sceneConfig={sceneConfig}
        exportingPack={exportingPack}
        onSelect={setSelectedId}
        onCreate={handleCreate}
        onApply={handleApplyToScene}
        onExport={() => void handleExportPack()}
        onCancelExport={() => exportJobRef.current?.abort()}
        onUpdate={updateKit}
      />
      {selectedKit && (
        <BrandPack
          kit={selectedKit}
          fileInputRef={fileInputRef}
          selectedFormats={selectedFormats}
          onLogo={handleLogo}
          onUpdate={updateKit}
          onDelete={handleDelete}
        />
      )}
      {selectedKit && <BrandColorEditor kit={selectedKit} audit={audit} onUpdate={updateKit} />}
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
    // oxlint-disable-next-line react/set-state-in-effect -- Synchronize the editable palette with the external palette registry.
    setPalette(getPaletteById(sceneConfig.paletteId) ?? (getAllPalettes()[0] as PaletteSpec));
  }, [sceneConfig.paletteId]);

  const handleApplyPalette = (applied: PaletteSpec) => {
    if (isBuiltInPalette(palette.id)) {
      const copy = duplicatePalette(palette);
      const saved: PaletteSpec = { ...copy, colors: { ...applied.colors } };
      if (!addCustomPalette(saved)) return;
      setPalette(saved);
      onSelectPalette(saved.id);
      return;
    }
    const next = { ...palette, colors: { ...applied.colors } };
    if (!updateCustomPalette(next)) return;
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
