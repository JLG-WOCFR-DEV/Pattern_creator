/* oxlint-disable import/default -- Vite `?raw` exposes the file as a default string. */
import { describe, expect, it } from 'vitest';
import assetGenerator from '../app/AssetGenerator.tsx?raw';
import brandKit from '../app/BrandKit.tsx?raw';
import formSlider from '../app/components/FormSlider.tsx?raw';
import playbackSlider from '../app/components/PlaybackSlider.tsx?raw';
import inputs from '../app/components/Inputs.tsx?raw';
import variantComparator from '../app/VariantComparator.tsx?raw';
import toolbarSections from '../app/workspace-sidebar/ToolbarSections.tsx?raw';
import patternCatalog from '../app/PatternCatalog.tsx?raw';
import canvasGridPanel from '../app/panels/CanvasGridPanel.tsx?raw';
import cellBackgroundPanel from '../app/panels/CellBackgroundPanel.tsx?raw';
import depthLayersPanel from '../app/panels/DepthLayersPanel.tsx?raw';
import gradientRamp from '../app/components/GradientRamp.tsx?raw';
import motionInspector from '../app/motion/MotionInspector.tsx?raw';
import motionTransport from '../app/motion/MotionTransport.tsx?raw';
import textPanel from '../app/panels/TextPanel.tsx?raw';

/**
 * F.4 / Q0.1 inventory gate: first-class inspector surfaces should not reintroduce
 * native <select> / type=range once Base UI adapters are in place.
 * Color pickers and free text remain native by design.
 */
const SURFACES: Array<{ name: string; source: string }> = [
  { name: 'AssetGenerator', source: assetGenerator },
  { name: 'PatternCatalog', source: patternCatalog },
  { name: 'BrandKit', source: brandKit },
  { name: 'MotionInspector', source: motionInspector },
  { name: 'MotionTransport', source: motionTransport },
  { name: 'GradientRamp', source: gradientRamp },
  { name: 'CanvasGridPanel', source: canvasGridPanel },
  { name: 'CellBackgroundPanel', source: cellBackgroundPanel },
  { name: 'DepthLayersPanel', source: depthLayersPanel },
  { name: 'TextPanel', source: textPanel },
  { name: 'Inputs', source: inputs },
];

describe('first-class controls inventory (F.4)', () => {
  for (const surface of SURFACES) {
    it(`${surface.name} has no native <select>`, () => {
      expect(surface.source).not.toMatch(/<select\b/u);
    });
  }

  it('Asset Generator and Number/Form sliders avoid native type=range', () => {
    expect(assetGenerator).not.toMatch(/type=["']range["']/u);
    expect(inputs).not.toMatch(/type=["']range["']/u);
    expect(formSlider).not.toMatch(/type=["']range["']/u);
    expect(playbackSlider).not.toMatch(/type=["']range["']/u);
    expect(toolbarSections).not.toMatch(/type=["']range["']/u);
    expect(motionTransport).not.toMatch(/type=["']range["']/u);
    expect(variantComparator).not.toMatch(/type=["']range["']/u);
  });
});
