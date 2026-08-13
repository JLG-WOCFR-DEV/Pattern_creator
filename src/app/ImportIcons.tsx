import { useState, useCallback } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { parseSvg, saveImportedIcon, getImportedIcons, deleteImportedIcon } from '../utils/svg-parser.js';
import type { ImportedIcon, VectorPrimitive } from '../utils/svg-parser.js';
import { primitiveToSvg } from '../renderers/svg/SvgRenderer.js';
import { importStyles, buttonStyles, checkboxStyles } from '../styles/components.stylex';

interface ImportIconsProps {
  onImport: () => void;
}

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

  const showPreview = useCallback((icon: ImportedIcon) => {
    setPreviewIcon(icon);
  }, []);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files) return;

      void Promise.all(
        Array.from(files).map(async (file) => {
          if (file.type !== 'image/svg+xml' && !file.name.endsWith('.svg')) return;

          try {
            const svgString = await file.text();
            if (!svgString) return;

            const result = parseSvg(svgString);
            const primitives = autoMap ? result.primitives.map(autoMapPrimitiveColors) : result.primitives;
            const icon: ImportedIcon = {
              id: `imported-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              name: file.name.replace('.svg', ''),
              primitives,
              viewBox: result.viewBox,
              createdAt: Date.now(),
            };
            saveImportedIcon(icon);
            setIcons(getImportedIcons());
            setPreviewIcon(icon);
            onImport();
          } catch (err) {
            console.error('Failed to parse SVG:', err);
          }
        }),
      );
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
          type="file"
          accept=".svg,image/svg+xml"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          {...stylex.props(importStyles.fileInput)}
          id="svg-import"
        />
        <label htmlFor="svg-import" {...stylex.props(importStyles.dropLabel)}>
          <div {...stylex.props(importStyles.dropContent)}>
            <div {...stylex.props(importStyles.dropIcon)}>⬇</div>
            <div {...stylex.props(importStyles.dropText)}>Drop SVG files here or click to browse</div>
            <div {...stylex.props(importStyles.dropHint)}>Supports Phosphor, Font Awesome, and other SVG icons</div>
          </div>
        </label>
      </div>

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
                role="button"
                tabIndex={0}
                aria-label={`Select ${icon.name}`}
                onClick={() => showPreview(icon)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    showPreview(icon);
                  }
                }}
              >
                <div
                  {...stylex.props(importStyles.itemPreview)}
                  className="imported-item-preview"
                  dangerouslySetInnerHTML={{ __html: renderPreviewSvg(icon) }}
                />
                <div {...stylex.props(importStyles.name)}>{icon.name}</div>
                <Button
                  {...stylex.props(buttonStyles.iconBtn)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(icon.id);
                  }}
                >
                  ✕
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
