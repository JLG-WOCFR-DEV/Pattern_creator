import { useMemo, useState, useEffect, useCallback } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Checkbox } from '@base-ui/react/checkbox';
import { Dialog } from '@base-ui/react/dialog';
import { Tabs } from '@base-ui/react/tabs';
import { Button } from '@base-ui/react/button';
import { PATTERN_DEFINITIONS, registerCustomPatterns } from '../patterns/index.js';
import { renderPatternPreview, primitiveToSvg } from '../renderers/svg/SvgRenderer.js';
import { getImportedIcons } from '../utils/svg-parser.js';
import { createCustomPattern, createPhosphorPattern, createAnimatedPattern } from '../patterns/custom-patterns.js';
import { getPalette } from '../palettes/palette-manager.js';
import { ImportIcons } from './ImportIcons.js';
import { ITSHOVER_ICONS } from '../assets/itshover-icons.js';
import { getAllPacks } from '../assets/icon-packs.js';
import type { IconPack } from '../assets/icon-packs.js';
import type { PatternDefinition, VectorPrimitive, PhosphorWeight } from '../generator/types.js';
import {
  catalogStyles,
  buttonStyles,
  inputStyles,
  checkboxStyles,
  formControlStyles,
} from '../styles/components.stylex';
import { FormSelect } from './components/FormSelect.js';
// PatternCatalog is lazy-loaded, keeping Lucide / Phosphor SVG packs off the startup path.
import '../assets/lucide-icons.js';
import '../assets/phosphor-icons.js';
import { ensureItsHoverPatternsRegistered, ensurePhosphorPatternsRegistered } from './icon-pack-runtime.js';

type PatternSource = 'built-in' | 'custom' | 'packs' | 'animated';

interface PatternCatalogProps {
  enabledPatterns: string[];
  onToggle: (patternId: string) => void;
  onSetEnabled: (patternIds: readonly string[], enabled: boolean) => void;
  onPatternsChanged: () => void;
  paletteId: string;
  open: boolean;
  onClose: () => void;
  phosphorWeight?: PhosphorWeight;
}

interface CatalogTabsProps {
  activeSource: PatternSource;
  animatedCount: number;
  customCount: number;
  onSourceChange: (source: PatternSource) => void;
  packCount: number;
}

interface CatalogDialogModel {
  activeSource: PatternSource;
  allowFlip: boolean;
  allowRotation: boolean;
  animatedCategory: string;
  customCount: number;
  enabledSet: Set<string>;
  filteredPatterns: PatternDefinition[];
  handleImported: () => void;
  handleSourceChange: (source: PatternSource) => void;
  packCategories: string[];
  packCategory: string;
  packCount: number;
  packs: IconPack[];
  searchQuery: string;
  selectedPack: IconPack | undefined;
  selectedPackId: string;
  setAllowFlip: (value: boolean) => void;
  setAllowRotation: (value: boolean) => void;
  setAnimatedCategory: (value: string) => void;
  setPackCategory: (value: string) => void;
  setSearchQuery: (value: string) => void;
  setSelectedPack: (value: string) => void;
  toggleAll: () => void;
}

function CatalogTabs({ activeSource, animatedCount, customCount, onSourceChange, packCount }: CatalogTabsProps) {
  return (
    <Tabs.Root value={activeSource} onValueChange={(value) => onSourceChange(value as PatternSource)}>
      <Tabs.List {...stylex.props(catalogStyles.tabs)}>
        <Tabs.Tab
          value="built-in"
          {...stylex.props(catalogStyles.tab, activeSource === 'built-in' && catalogStyles.tabActive)}
        >
          Built-in ({PATTERN_DEFINITIONS.length})
        </Tabs.Tab>
        <Tabs.Tab
          value="custom"
          {...stylex.props(catalogStyles.tab, activeSource === 'custom' && catalogStyles.tabActive)}
        >
          Custom ({customCount})
        </Tabs.Tab>
        <Tabs.Tab
          value="packs"
          {...stylex.props(catalogStyles.tab, activeSource === 'packs' && catalogStyles.tabActive)}
        >
          Packs ({packCount})
        </Tabs.Tab>
        <Tabs.Tab
          value="animated"
          {...stylex.props(catalogStyles.tab, activeSource === 'animated' && catalogStyles.tabActive)}
        >
          Animated ({animatedCount})
        </Tabs.Tab>
      </Tabs.List>
    </Tabs.Root>
  );
}

export function PatternCatalog({
  enabledPatterns,
  onToggle,
  onSetEnabled,
  onPatternsChanged,
  paletteId,
  open,
  onClose,
  phosphorWeight,
}: PatternCatalogProps) {
  const [activeSource, setActiveSource] = useState<PatternSource>('packs');
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [packCategory, setPackCategory] = useState<string>('');
  const [animatedCategory, setAnimatedCategory] = useState<string>('');
  const [allowRotation, setAllowRotation] = useState(false);
  const [allowFlip, setAllowFlip] = useState(false);
  const [importRefresh, setImportRefresh] = useState(0);

  const importedIcons = useMemo(() => {
    void importRefresh;
    if (!open) return [];
    return getImportedIcons();
    // oxlint-disable-next-line react/memo-dependencies -- importRefresh invalidates data read from the external icon registry.
  }, [open, importRefresh]);

  const handleImported = useCallback(() => {
    setImportRefresh((count) => count + 1);
    onPatternsChanged();
  }, [onPatternsChanged]);

  useEffect(() => {
    if (!open) return;
    void ensurePhosphorPatternsRegistered();
    void ensureItsHoverPatternsRegistered();
  }, [open]);

  const handleSourceChange = useCallback((src: PatternSource) => {
    setActiveSource(src);
    if (src !== 'packs') {
      setSelectedPackId('');
      setPackCategory('');
    }
    if (src !== 'animated') setAnimatedCategory('');
  }, []);

  const [searchQuery, setSearchQuery] = useState<string>('');

  const iconOptions = useMemo(
    () => ({ supportsRotation: allowRotation, supportsFlip: allowFlip }),
    [allowRotation, allowFlip],
  );

  const packs = useMemo(() => getAllPacks(), []);

  const selectedPack = useMemo(() => packs.find((p) => p.id === selectedPackId), [packs, selectedPackId]);

  const [packIcons, setPackIcons] = useState<ReturnType<NonNullable<typeof selectedPack>['load']>>([]);
  const [packMetadata, setPackMetadata] = useState<{ categories: string[]; packId: string }>({
    categories: [],
    packId: '',
  });

  useEffect(() => {
    let cancelled = false;
    if (!selectedPack) return;
    const metadata = selectedPack.loadMetadata?.() ?? Promise.resolve(selectedPack.categoryMap);
    void metadata.then((categoryMap) => {
      if (cancelled) return;
      const categories = new Set<string>();
      for (const values of Object.values(categoryMap)) {
        for (const category of values) categories.add(category);
      }
      setPackMetadata({ categories: [...categories].toSorted(), packId: selectedPack.id });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedPack]);

  /* oxlint-disable react/set-state-in-effect -- Synchronize displayed icons with the selected external pack/category. */
  useEffect(() => {
    let cancelled = false;
    if (!selectedPack || !packCategory) {
      setPackIcons([]);
      return () => {
        cancelled = true;
      };
    }

    if (!selectedPack.loadCategory) {
      setPackIcons(selectedPack.load());
      return () => {
        cancelled = true;
      };
    }

    setPackIcons([]);
    void selectedPack.loadCategory(packCategory).then((icons) => {
      if (!cancelled) setPackIcons(icons);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedPack, packCategory]);
  /* oxlint-enable react/set-state-in-effect */

  const packCategories = selectedPack?.id === packMetadata.packId ? packMetadata.categories : [];

  const customPatterns: PatternDefinition[] = useMemo(
    () => importedIcons.map((icon) => createCustomPattern(icon, iconOptions)),
    [importedIcons, iconOptions],
  );

  const packPatterns: PatternDefinition[] = useMemo(
    () => packIcons.map((icon) => createPhosphorPattern(icon, iconOptions)),
    [packIcons, iconOptions],
  );

  const animatedPatterns: PatternDefinition[] = useMemo(
    () => ITSHOVER_ICONS.map((icon) => createAnimatedPattern(icon, iconOptions)),
    [iconOptions],
  );

  const enabledSet = useMemo(() => new Set(enabledPatterns), [enabledPatterns]);

  useEffect(() => {
    registerCustomPatterns([...customPatterns, ...packPatterns, ...animatedPatterns]);
  }, [customPatterns, packPatterns, animatedPatterns]);

  const basePatterns = useMemo(() => {
    switch (activeSource) {
      case 'built-in':
        return PATTERN_DEFINITIONS;
      case 'packs': {
        if (!selectedPack || !packCategory) return [];
        const iconMap = new Map(packIcons.map((i) => [i.id, i]));
        const catSet = new Set([packCategory]);
        return packPatterns.filter((p) => {
          const icon = iconMap.get(p.id);
          return icon?.categories?.some((c) => catSet.has(c)) ?? false;
        });
      }
      case 'custom':
        return customPatterns;
      case 'animated':
        if (!animatedCategory) return animatedPatterns;
        return animatedPatterns.filter((p) => p.label.toLowerCase().includes(animatedCategory.toLowerCase()));
      default:
        return PATTERN_DEFINITIONS;
    }
  }, [
    activeSource,
    packPatterns,
    customPatterns,
    selectedPack,
    packCategory,
    packIcons,
    animatedPatterns,
    animatedCategory,
  ]);

  const filteredPatterns = useMemo(() => {
    if (!searchQuery.trim()) return basePatterns;
    const q = searchQuery.toLowerCase();
    return basePatterns.filter(
      (p) =>
        p.label.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
    );
  }, [basePatterns, searchQuery]);

  if (!open) return null;

  const toggleAll = () => {
    const allEnabled = filteredPatterns.every((pattern) => enabledSet.has(pattern.id));
    onSetEnabled(
      filteredPatterns.map((pattern) => pattern.id),
      !allEnabled,
    );
  };

  return (
    <CatalogDialog
      model={{
        activeSource,
        allowFlip,
        allowRotation,
        animatedCategory,
        customCount: customPatterns.length,
        enabledSet,
        filteredPatterns,
        handleImported,
        handleSourceChange,
        packCategories,
        packCategory,
        packCount: packs.length,
        packs,
        searchQuery,
        selectedPack,
        selectedPackId,
        setAllowFlip,
        setAllowRotation,
        setAnimatedCategory,
        setPackCategory,
        setSearchQuery,
        setSelectedPack: (value) => {
          setSelectedPackId(value);
          setPackCategory('');
        },
        toggleAll,
      }}
      onClose={onClose}
      onToggle={onToggle}
      paletteId={paletteId}
      phosphorWeight={phosphorWeight}
    />
  );
}

function CatalogDialog({
  model,
  onClose,
  onToggle,
  paletteId,
  phosphorWeight,
}: {
  model: CatalogDialogModel;
  onClose: () => void;
  onToggle: (patternId: string) => void;
  paletteId: string;
  phosphorWeight?: PhosphorWeight;
}) {
  const {
    activeSource,
    allowFlip,
    allowRotation,
    animatedCategory,
    customCount,
    enabledSet,
    filteredPatterns,
    handleImported,
    handleSourceChange,
    packCategories,
    packCategory,
    packCount,
    packs,
    searchQuery,
    selectedPack,
    selectedPackId,
    setAllowFlip,
    setAllowRotation,
    setAnimatedCategory,
    setPackCategory,
    setSearchQuery,
    setSelectedPack,
    toggleAll,
  } = model;
  const needsPackSelection = activeSource === 'packs' && (!selectedPack || !packCategory);

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop {...stylex.props(catalogStyles.overlay)} />
        <Dialog.Popup {...stylex.props(catalogStyles.panel)}>
          <div {...stylex.props(catalogStyles.header)}>
            <Dialog.Title {...stylex.props(catalogStyles.title)}>Pattern Catalog</Dialog.Title>
            <Dialog.Close {...stylex.props(buttonStyles.closeBtn)} aria-label="Close catalog">
              Close
            </Dialog.Close>
          </div>
          <CatalogTabs
            activeSource={activeSource}
            animatedCount={ITSHOVER_ICONS.length}
            customCount={customCount}
            onSourceChange={handleSourceChange}
            packCount={packCount}
          />
          <div {...stylex.props(catalogStyles.body)}>
            {activeSource === 'custom' && (
              <div {...stylex.props(catalogStyles.importSection)}>
                <ImportIcons onImport={handleImported} />
              </div>
            )}
            <div {...stylex.props(catalogStyles.controlsRow)}>
              <div {...stylex.props(catalogStyles.search)}>
                <input
                  type="text"
                  placeholder="Search patterns…"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  {...stylex.props(inputStyles.textInput)}
                />
              </div>
              {activeSource === 'packs' && (
                <>
                  <div {...stylex.props(catalogStyles.categorySelect)}>
                    <FormSelect
                      layout="row"
                      label="Pack"
                      value={selectedPackId}
                      options={[
                        { value: '', label: 'Select a pack' },
                        ...packs.map((pack) => ({
                          value: pack.id,
                          label: `${pack.name} (${pack.iconCount})`,
                        })),
                      ]}
                      onChange={setSelectedPack}
                    />
                  </div>
                  {selectedPack && (
                    <div {...stylex.props(catalogStyles.categorySelect)}>
                      <FormSelect
                        layout="row"
                        label="Category"
                        value={packCategory}
                        options={[
                          { value: '', label: 'Select a category' },
                          ...packCategories.map((category) => ({
                            value: category,
                            label: category,
                          })),
                        ]}
                        onChange={setPackCategory}
                      />
                    </div>
                  )}
                </>
              )}
              {activeSource === 'animated' && (
                <div {...stylex.props(catalogStyles.categorySelect)}>
                  <label {...stylex.props(catalogStyles.categoryLabel)}>Filter</label>
                  <input
                    type="text"
                    placeholder="Search animated icons…"
                    value={animatedCategory}
                    onChange={(event) => setAnimatedCategory(event.target.value)}
                    {...stylex.props(inputStyles.textInput)}
                  />
                </div>
              )}
              <Button {...stylex.props(catalogStyles.toggleAll)} onClick={toggleAll}>
                Toggle All
              </Button>
              {activeSource !== 'built-in' && (
                <div {...stylex.props(checkboxStyles.iconOptions)}>
                  <label {...stylex.props(checkboxStyles.optionToggle)}>
                    <Checkbox.Root
                      checked={allowRotation}
                      onCheckedChange={(checked) => setAllowRotation(Boolean(checked))}
                      aria-label="Allow rotation"
                      {...stylex.props(formControlStyles.checkboxRoot)}
                    >
                      <Checkbox.Indicator {...stylex.props(formControlStyles.checkboxIndicator)}>✓</Checkbox.Indicator>
                    </Checkbox.Root>
                    <span>Rotation</span>
                  </label>
                  <label {...stylex.props(checkboxStyles.optionToggle)}>
                    <Checkbox.Root
                      checked={allowFlip}
                      onCheckedChange={(checked) => setAllowFlip(Boolean(checked))}
                      aria-label="Allow flip"
                      {...stylex.props(formControlStyles.checkboxRoot)}
                    >
                      <Checkbox.Indicator {...stylex.props(formControlStyles.checkboxIndicator)}>✓</Checkbox.Indicator>
                    </Checkbox.Root>
                    <span>Flip</span>
                  </label>
                </div>
              )}
            </div>
            {needsPackSelection && (
              <div {...stylex.props(catalogStyles.emptyState)}>
                {packs.length === 0
                  ? 'No icon packs registered. Add SVGs and register a pack.'
                  : selectedPack
                    ? 'Select a category above to browse icons'
                    : 'Select a pack above to browse icons'}
              </div>
            )}
            {!needsPackSelection && (
              <div {...stylex.props(catalogStyles.patternGrid)}>
                {filteredPatterns.map((pattern) => (
                  <PatternCard
                    key={pattern.id}
                    pattern={pattern}
                    enabled={enabledSet.has(pattern.id)}
                    onToggle={() => onToggle(pattern.id)}
                    paletteId={paletteId}
                    phosphorWeight={phosphorWeight}
                  />
                ))}
              </div>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const PHOSPHOR_WEIGHT_STYLES = {
  thin: { useStroke: true, useFill: false, strokeWidth: 1 } as const,
  light: { useStroke: true, useFill: false, strokeWidth: 1.5 } as const,
  regular: { useStroke: false, useFill: true, strokeWidth: 0 } as const,
  bold: { useStroke: true, useFill: true, strokeWidth: 2.5 } as const,
  fill: { useStroke: false, useFill: true, strokeWidth: 0 } as const,
} as const;

function PatternCard({
  pattern,
  enabled,
  onToggle,
  paletteId,
  phosphorWeight,
}: {
  pattern: PatternDefinition;
  enabled: boolean;
  onToggle: () => void;
  paletteId: string;
  phosphorWeight?: PhosphorWeight;
}) {
  const isCustom = pattern.id.startsWith('imported-') || pattern.id.startsWith('phosphor-');

  const previewSvg = useMemo(() => {
    if (isCustom) {
      const palette = getPalette(paletteId);
      let primitives = pattern.render({
        width: 80,
        height: 80,
        variant: 0.5,
        rotation: 0,
        colorRoles: {
          background: 'panelBg',
          foreground: 'foreground',
        },
        palette,
        seed: 'preview',
        rng: () => 0.5,
      });

      // Apply phosphor weight
      if (phosphorWeight && pattern.id.startsWith('phosphor-')) {
        const style = PHOSPHOR_WEIGHT_STYLES[phosphorWeight]!;
        primitives = primitives.map((p: VectorPrimitive) => {
          const copy = { ...p };
          if (!style.useFill) {
            (copy as Record<string, unknown>).fill = 'none';
          }
          if (!style.useStroke) {
            (copy as Record<string, unknown>).stroke = 'none';
          }
          if (style.strokeWidth > 0 && style.useStroke) {
            (copy as Record<string, unknown>).strokeWidth = style.strokeWidth;
          }
          return copy;
        });
      }

      const primsSvg = primitives.map((p: VectorPrimitive) => primitiveToSvg(p)).join('\n');

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80"><defs><clipPath id="preview-clip"><rect x="0" y="0" width="80" height="80" /></clipPath></defs><g clip-path="url(#preview-clip)">${primsSvg}</g></svg>`;
    }
    return renderPatternPreview(pattern.id, 80, paletteId, phosphorWeight);
  }, [pattern, paletteId, isCustom, phosphorWeight]);

  return (
    <Button
      {...stylex.props(
        catalogStyles.patternCard,
        enabled ? catalogStyles.patternCardEnabled : catalogStyles.patternCardDisabled,
      )}
      onClick={onToggle}
      title={`${pattern.label} (${pattern.category})`}
      aria-pressed={enabled}
    >
      <div
        {...stylex.props(catalogStyles.patternPreview)}
        className="pattern-preview"
        dangerouslySetInnerHTML={{ __html: previewSvg }}
      />
      <div {...stylex.props(catalogStyles.patternInfo)}>
        <span {...stylex.props(catalogStyles.patternName)}>{pattern.label}</span>
        <span {...stylex.props(catalogStyles.patternCategory)}>
          {pattern.id.startsWith('itshover-')
            ? 'animated'
            : pattern.id.startsWith('phosphor-')
              ? 'phosphor'
              : pattern.id.startsWith('imported-')
                ? 'custom'
                : pattern.category}
        </span>
      </div>
      <div {...stylex.props(catalogStyles.patternCheck, enabled && catalogStyles.patternCheckChecked)}>
        {enabled ? '\u2713' : ''}
      </div>
    </Button>
  );
}
