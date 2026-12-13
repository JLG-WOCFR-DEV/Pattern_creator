import { useState, useCallback, useRef } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { parseSvg, saveImportedIcon, getImportedIcons, deleteImportedIcon } from '../utils/svg-parser.js';
import type { ImportedIcon, VectorPrimitive } from '../utils/svg-parser.js';
import { primitiveToSvg } from '../renderers/svg/SvgRenderer.js';
import { importStyles, buttonStyles, checkboxStyles, inputStyles } from '../styles/components.stylex';
import { syncImportedPatterns } from './icon-pack-runtime.js';

interface ImportIconsProps {
  onImport: () => void;
}

type ImportCandidate = { icon: ImportedIcon; error?: never } | { error: string; icon?: never };

const AUTO_MAP_COLORS = new Set(['#000', '#000000', 'black', '#fff', '#ffffff', 'white']);

function autoMapPrimitiveColors(p: VectorPrimitive): VectorPrimitive {
  const copy = { ...p } as Record<string, unknown>;
  for (const attr of ['fill', 'stroke']) {
    const val = copy[attr];
    if (typeof val === 'string' && AUTO_MAP_COLORS.has(val.toLowerCase())) {
      copy[attr] = 'currentColor';
    }
  }
  return copy as unknown as VectorPrimitive;
}

function renderPreviewSvg(icon: ImportedIcon): string {
  const size = 48;
  const primsSvg = icon.primitives.map(primitiveToSvg).join('\n');
  const vbW = icon.viewBox.width || 256;
  const vbH = icon.viewBox.height || 256;
  const scale = Math.min(size / vbW, size / vbH, 999) * 0.85;
  const ox = (size - vbW * scale) / 2;
  const oy = (size - vbH * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><g transform="translate(${ox.toFixed(1)},${oy.toFixed(1)}) scale(${scale.toFixed(4)})" fill="currentColor">${primsSvg}</g></svg>`;
}

export function ImportIcons({ onImport }: ImportIconsProps) {
  const [icons, setIcons] = useState<ImportedIcon[]>(() => getImportedIcons());
  const [isDragging, setIsDragging] = useState(false);
  const [previewIcon, setPreviewIcon] = useState<ImportedIcon | null>(null);
  const [autoMap, setAutoMap] = useState(true);
  const [pasteMarkup, setPasteMarkup] = useState('');
  const [pasteName, setPasteName] = useState('');
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePasteImport = useCallback(() => {
    const source = pasteMarkup.trim();
    if (!source) return;
    setImportError('');
    try {
      const result = parseSvg(source);
      const primitives = autoMap ? result.primitives.map(autoMapPrimitiveColors) : result.primitives;
      const icon: ImportedIcon = {
        id: `imported-${Date.now()}-paste-${Math.random().toString(36).slice(2, 8)}`,
        name: pasteName.trim() || `Pasted icon ${icons.length + 1}`,
        primitives,
        viewBox: result.viewBox,
        createdAt: Date.now(),
      };
      if (!saveImportedIcon(icon)) {
        setImportError(`${icon.name}: the icon could not be saved.`);
        return;
      }
      syncImportedPatterns();
      setIcons(getImportedIcons());
      setPreviewIcon(icon);
      setPasteMarkup('');
      setPasteName('');
      onImport();
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'The pasted SVG could not be imported.');
    }
  }, [autoMap, icons.length, onImport, pasteMarkup, pasteName]);

  const showPreview = useCallback((icon: ImportedIcon) => {
    setPreviewIcon(icon);
  }, []);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setImportError('');
      void (async () => {
        const candidates: ImportCandidate[] = await Promise.all(
          Array.from(files).map(async (file, index) => {
            if (file.type !== 'image/svg+xml' && !file.name.toLowerCase().endsWith('.svg')) {
              return { error: `${file.name}: choose an SVG file.` };
            }
            try {
              const svgString = await file.text();
              if (!svgString) throw new Error('The file is empty.');
              const result = parseSvg(svgString);
              const primitives = autoMap ? result.primitives.map(autoMapPrimitiveColors) : result.primitives;
              return {
                icon: {
                  id: `imported-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
                  name: file.name.replace(/\.svg$/iu, ''),
                  primitives,
                  viewBox: result.viewBox,
                  createdAt: Date.now(),
                } satisfies ImportedIcon,
              };
            } catch (error) {
              return {
                error: `${file.name}: ${error instanceof Error ? error.message : 'The SVG could not be imported.'}`,
              };
            }
          }),
        );
        const errors: string[] = [];
        let lastImported: ImportedIcon | null = null;
        for (const candidate of candidates) {
          if (candidate.error !== undefined) {
            errors.push(candidate.error);
            continue;
          }
          if (!saveImportedIcon(candidate.icon)) {
            errors.push(`${candidate.icon.name}: the icon could not be saved.`);
            continue;
          }
          lastImported = candidate.icon;
        }
        if (lastImported) {
          syncImportedPatterns();
          setIcons(getImportedIcons());
          setPreviewIcon(lastImported);
          onImport();
        }
        setImportError(errors.join(' '));
      })();
    },
    [onImport, autoMap],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleDelete = useCallback(
    (id: string) => {
      deleteImportedIcon(id);
      syncImportedPatterns();
      const remaining = getImportedIcons();
      setIcons(remaining);
      setPreviewIcon((prev) => (prev?.id === id ? (remaining[0] ?? null) : prev));
      onImport();
    },
    [onImport],
  );

  return (
    <div {...stylex.props(importStyles.container)}>
      <div
        {...stylex.props(importStyles.dropZone, isDragging && importStyles.dropZoneDragging)}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".svg,image/svg+xml"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          {...stylex.props(importStyles.fileInput)}
        />
        <div {...stylex.props(importStyles.dropContent)}>
          <div {...stylex.props(importStyles.dropText)}>Drop SVG files here</div>
          <Button
            {...stylex.props(buttonStyles.base)}
            onClick={() => fileInputRef.current?.click()}
            aria-describedby="svg-import-hint"
          >
            Browse SVG files
          </Button>
          <div id="svg-import-hint" {...stylex.props(importStyles.dropHint)}>
            Safe paths and basic vector shapes, up to 1 MB per file
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        <input
          type="text"
          aria-label="Pasted icon name"
          placeholder="Icon name (optional)"
          value={pasteName}
          onChange={(e) => setPasteName(e.target.value)}
          {...stylex.props(inputStyles.textInput)}
        />
        <textarea
          aria-label="Paste SVG or path markup"
          placeholder="Or paste <svg>, Iconify body, or path d string…"
          rows={2}
          value={pasteMarkup}
          onChange={(e) => setPasteMarkup(e.target.value)}
          {...stylex.props(inputStyles.textInput)}
          style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: 11 }}
        />
        <Button {...stylex.props(buttonStyles.base)} disabled={!pasteMarkup.trim()} onClick={handlePasteImport}>
          Import pasted SVG
        </Button>
      </div>

      {importError && (
        <div role="alert" {...stylex.props(importStyles.error)}>
          {importError}
        </div>
      )}

      <label {...stylex.props(checkboxStyles.controlRow)} style={{ marginTop: 8, cursor: 'pointer' }}>
        <span {...stylex.props(checkboxStyles.controlLabel)} style={{ fontSize: 12 }}>
          Auto-map colors to palette
        </span>
        <input
          type="checkbox"
          checked={autoMap}
          onChange={(e) => setAutoMap(e.target.checked)}
          {...stylex.props(checkboxStyles.checkbox)}
        />
      </label>

      {previewIcon && (
        <div {...stylex.props(importStyles.preview)}>
          <div {...stylex.props(importStyles.header)}>Preview</div>
          <div {...stylex.props(importStyles.previewBody)}>
            <div
              {...stylex.props(importStyles.previewSvg)}
              className="import-preview-svg"
              dangerouslySetInnerHTML={{ __html: renderPreviewSvg(previewIcon) }}
            />
            <div {...stylex.props(importStyles.previewInfo)}>
              <div {...stylex.props(importStyles.previewName)}>{previewIcon.name}</div>
              <div {...stylex.props(importStyles.previewMeta)}>
                {previewIcon.primitives.length} primitives &middot; {previewIcon.viewBox.width}&times;
                {previewIcon.viewBox.height}
              </div>
            </div>
          </div>
        </div>
      )}

      {icons.length > 0 && (
        <div {...stylex.props(importStyles.list)}>
          <div {...stylex.props(importStyles.header)}>
            <span>Imported ({icons.length})</span>
          </div>
          <div {...stylex.props(importStyles.grid)}>
            {icons.map((icon) => (
              <div
                key={icon.id}
                {...stylex.props(importStyles.item, previewIcon?.id === icon.id && importStyles.itemSelected)}
              >
                <button
                  type="button"
                  {...stylex.props(importStyles.itemSelect)}
                  aria-pressed={previewIcon?.id === icon.id}
                  onClick={() => showPreview(icon)}
                >
                  <span
                    {...stylex.props(importStyles.itemPreview)}
                    className="imported-item-preview"
                    dangerouslySetInnerHTML={{ __html: renderPreviewSvg(icon) }}
                  />
                  <span {...stylex.props(importStyles.name)}>{icon.name}</span>
                </button>
                <Button
                  {...stylex.props(buttonStyles.iconBtn)}
                  aria-label={`Delete ${icon.name}`}
                  onClick={() => handleDelete(icon.id)}
                >
                  Delete
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
