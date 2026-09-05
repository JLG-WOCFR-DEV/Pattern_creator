import { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { studioStyles } from '../styles/studio.stylex';
import { inputStyles } from '../styles/components.stylex';

export type PreviewContext = 'artwork' | 'hero' | 'social' | 'repeat';
export function ContextPreview({ svg, context }: { svg: string; context: Exclude<PreviewContext, 'artwork'> }) {
  const [headline, setHeadline] = useState('New season. New shapes.');
  const [tileSize, setTileSize] = useState(160);
  const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return (
    <section aria-label="Creation in context" {...stylex.props(studioStyles.contextShell)}>
      {context === 'hero' && (
        <>
          <label {...stylex.props(studioStyles.field)}>
            Preview headline
            <input
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
              maxLength={100}
              {...stylex.props(inputStyles.textInput)}
            />
          </label>
          <div {...stylex.props(studioStyles.heroMock)} style={{ backgroundImage: `url("${source}")` }}>
            <div {...stylex.props(studioStyles.mockNav)}>
              <span>Your brand</span>
              <span>Collection · About</span>
            </div>
            <div {...stylex.props(studioStyles.heroCopy)}>
              <h2 {...stylex.props(studioStyles.heroHeadline)}>{headline || 'Your headline'}</h2>
              <p>Discover the new collection.</p>
              <span {...stylex.props(studioStyles.mockCta)}>Explore the collection →</span>
            </div>
          </div>
        </>
      )}
      {context === 'social' && (
        <article {...stylex.props(studioStyles.socialMock)}>
          <div {...stylex.props(studioStyles.mockNav)}>
            <strong>Your brand</strong>
            <span>New post</span>
          </div>
          <img
            src={source}
            alt="Current creation cropped into a square social post"
            {...stylex.props(studioStyles.socialImage)}
          />
          <p {...stylex.props(studioStyles.mockCaption)}>A new pattern, made by you.</p>
        </article>
      )}
      {context === 'repeat' && (
        <>
          <label {...stylex.props(studioStyles.field)}>
            Tile width · {tileSize}px
            <input
              type="range"
              min={80}
              max={400}
              step={20}
              value={tileSize}
              onChange={(event) => setTileSize(Number(event.target.value))}
            />
          </label>
          <div
            role="img"
            aria-label="Creation repeated as a background"
            {...stylex.props(studioStyles.repeatMock)}
            style={{ backgroundImage: `url("${source}")`, backgroundSize: `${tileSize}px auto` }}
          />
        </>
      )}
      <p {...stylex.props(studioStyles.hint)}>
        Context preview ·{' '}
        {context === 'hero'
          ? 'Check the pattern behind a headline.'
          : context === 'social'
            ? 'Square crop for a social feed.'
            : 'Check tile edges and rhythm at different sizes.'}{' '}
        Downloads contain your original artwork.
      </p>
    </section>
  );
}
