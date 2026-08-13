import { Button } from '@base-ui/react/button';
import { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { appStyles } from '../styles/components.stylex';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.25;

interface CanvasViewportProps {
  ariaLabel: string;
  canRedo: boolean;
  canUndo: boolean;
  onRedo: () => void;
  onUndo: () => void;
  svg: string;
}

type CanvasIconName = 'redo' | 'undo' | 'zoom-in' | 'zoom-out';

export function CanvasViewport({ ariaLabel, canRedo, canUndo, onRedo, onUndo, svg }: CanvasViewportProps) {
  const [zoom, setZoom] = useState(1);
  const percentage = Math.round(zoom * 100);
  const svgContainerProps = appendClassName(stylex.props(appStyles.svgContainer), 'svg-container');

  const changeZoom = (delta: number) => {
    setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current + delta)));
  };

  return (
    <>
      <div
        {...svgContainerProps}
        style={{ transform: `scale(${zoom})` }}
        role="img"
        aria-label={ariaLabel}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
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

function appendClassName(props: ReturnType<typeof stylex.props>, className: string): ReturnType<typeof stylex.props> {
  return { ...props, className: `${props.className ?? ''} ${className}`.trim() };
}
