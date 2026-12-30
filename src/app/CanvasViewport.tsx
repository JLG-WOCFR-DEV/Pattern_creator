import { Button } from '@base-ui/react/button';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { SceneSpec } from '../generator/types.js';
import type { AnimationState } from '../renderers/svg/SvgRenderer.js';
import { applyPreviewFrame, applySeamGridOverlay, mountPreviewSvg } from '../renderers/svg/preview-mount.js';
import { appStyles } from '../styles/components.stylex';
import { studioStyles } from '../styles/studio.stylex';
import { appendClassName } from './append-class-name.js';
import { bindCellSelection } from './cell-selection.js';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.25;

interface CanvasViewportProps {
  editing?: boolean;
  selectedCellId?: string;
  onSelectCell?: (id: string) => void;
  animState: AnimationState;
  isPlaying?: boolean;
  subscribePreviewFrame?: (listener: (animState: AnimationState) => void) => () => void;
  ariaLabel: string;
  canRedo: boolean;
  canUndo: boolean;
  mountKey: string;
  onRedo: () => void;
  onUndo: () => void;
  scene: SceneSpec;
  seamGrid: { enabled: boolean; repeats: number; tileHeight: number; tileWidth: number };
  svg: string;
  /** Canvas facts shown in the footer, left of the canvas controls. */
  info?: ReactNode;
}

type CanvasIconName = 'redo' | 'undo' | 'zoom-in' | 'zoom-out';

export function CanvasViewport({
  editing = false,
  selectedCellId,
  onSelectCell,
  animState,
  isPlaying = false,
  subscribePreviewFrame,
  ariaLabel,
  canRedo,
  canUndo,
  mountKey,
  onRedo,
  onUndo,
  scene,
  seamGrid,
  svg,
  info,
}: CanvasViewportProps) {
  const [zoom, setZoom] = useState(1);
  const [mounts, setMounts] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const sceneRef = useRef(scene);
  const lastKeyRef = useRef('');
  const directAppliedRef = useRef(false);
  const percentage = Math.round(zoom * 100);
  const svgContainerProps = appendClassName(stylex.props(appStyles.svgContainer), 'svg-container');

  useLayoutEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    if (!subscribePreviewFrame) return;
    return subscribePreviewFrame((nextAnimState) => {
      const root = svgRef.current;
      if (!root) return;
      directAppliedRef.current = true;
      applyPreviewFrame(root, sceneRef.current, nextAnimState);
    });
  }, [subscribePreviewFrame]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const remount = lastKeyRef.current !== mountKey || !svgRef.current;
    if (remount) {
      svgRef.current = mountPreviewSvg(container, svg);
      lastKeyRef.current = mountKey;
      directAppliedRef.current = false;
      setMounts((count) => count + 1);
    }

    if (!isPlaying) {
      directAppliedRef.current = false;
    }

    let root = svgRef.current;
    if (!root) return;
    if (!remount && isPlaying && directAppliedRef.current) return;

    const result = applyPreviewFrame(root, scene, animState);
    if (result.missing > 0 && result.patched === 0 && !root.querySelector('[data-block-id]')) {
      root = mountPreviewSvg(container, svg);
      svgRef.current = root;
      lastKeyRef.current = mountKey;
      setMounts((count) => count + 1);
      applyPreviewFrame(root, scene, animState);
    }
  }, [animState, isPlaying, mountKey, scene, svg]);

  useLayoutEffect(() => {
    const root = svgRef.current;
    if (!root) return;
    applySeamGridOverlay(root, seamGrid.enabled, seamGrid.tileWidth, seamGrid.tileHeight, seamGrid.repeats);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- A changed mount counter requires reapplying the seam overlay to the replacement SVG root.
  }, [mounts, seamGrid.enabled, seamGrid.repeats, seamGrid.tileHeight, seamGrid.tileWidth]);

  useLayoutEffect(() => {
    const root = svgRef.current;
    if (!root || !editing || !onSelectCell) return;
    return bindCellSelection(
      root,
      scene,
      selectedCellId,
      onSelectCell,
      seamGrid.repeats,
      seamGrid.tileWidth,
      seamGrid.tileHeight,
    );
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- A changed mount counter requires rebinding handlers to the replacement SVG root.
  }, [editing, selectedCellId, onSelectCell, scene, mounts, seamGrid]);

  const changeZoom = (delta: number) => {
    setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current + delta)));
  };

  return (
    <>
      <div {...stylex.props(studioStyles.artworkStage)}>
        <div
          {...stylex.props(appStyles.canvasViewport)}
          style={{ alignItems: zoom > 1 ? 'flex-start' : 'center', justifyContent: zoom > 1 ? 'flex-start' : 'center' }}
        >
          <div
            ref={containerRef}
            {...svgContainerProps}
            style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
            role={editing ? 'group' : 'img'}
            aria-label={ariaLabel}
            data-preview-mounts={mounts}
          />
        </div>
      </div>
      <div {...stylex.props(studioStyles.artworkFooter)}>
        {info}
        <div role="toolbar" aria-label="Canvas controls" {...stylex.props(appStyles.canvasToolbar)}>
          <CanvasIconButton label="Undo" title="Undo (Ctrl+Z)" icon="undo" onClick={onUndo} disabled={!canUndo} />
          <CanvasIconButton label="Redo" title="Redo (Ctrl+Y)" icon="redo" onClick={onRedo} disabled={!canRedo} />
          <span aria-hidden="true" {...stylex.props(appStyles.canvasToolbarDivider)} />
          <CanvasIconButton
            label="Zoom out"
            title="Zoom out"
            icon="zoom-out"
            onClick={() => changeZoom(-ZOOM_STEP)}
            disabled={zoom <= MIN_ZOOM}
          />
          <Button
            {...stylex.props(appStyles.canvasZoomValue)}
            onClick={() => setZoom(1)}
            aria-label={`Reset zoom, currently ${percentage}%`}
            title="Reset zoom"
          >
            {percentage}%
          </Button>
          <CanvasIconButton
            label="Zoom in"
            title="Zoom in"
            icon="zoom-in"
            onClick={() => changeZoom(ZOOM_STEP)}
            disabled={zoom >= MAX_ZOOM}
          />
        </div>
      </div>
    </>
  );
}

function CanvasIconButton({
  disabled,
  icon,
  label,
  onClick,
  title,
}: {
  disabled: boolean;
  icon: CanvasIconName;
  label: string;
  onClick: () => void;
  title: string;
}) {
  return (
    <Button
      {...stylex.props(appStyles.canvasToolbarButton, disabled && appStyles.canvasToolbarButtonDisabled)}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={title}
    >
      <CanvasIcon name={icon} />
    </Button>
  );
}

function CanvasIcon({ name }: { name: CanvasIconName }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'undo' && (
        <>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
        </>
      )}
      {name === 'redo' && (
        <>
          <path d="m15 14 5-5-5-5" />
          <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13" />
        </>
      )}
      {name === 'zoom-in' && (
        <>
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35M11 8v6M8 11h6" />
        </>
      )}
      {name === 'zoom-out' && (
        <>
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35M8 11h6" />
        </>
      )}
    </svg>
  );
}
