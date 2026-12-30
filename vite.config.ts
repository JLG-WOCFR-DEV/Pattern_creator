import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';

/** One chunk per first letter keeps a category selection from requesting hundreds of SVG modules. */
function lucideChunk(id: string): string {
  const filename = id.split('/').pop()?.split('?')[0] ?? '';
  const bucket = filename.charAt(0).toLowerCase();
  return `lucide-${/[a-z0-9]/.test(bucket) ? bucket : 'other'}`;
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [stylex.vite({ useCSSLayers: true }), react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // A group also captures what its modules import. The startup groups come first, so that an icon
          // pack cannot swallow a helper the app needs at once and be downloaded with it on every visit.
          groups: [
            { name: 'react', test: /node_modules\/(?:react|react-dom|scheduler)\//, priority: 30 },
            {
              name: 'startup-shared',
              tags: ['$initial'],
              test: /node_modules\/morphicons\/|\/src\/(?:assets|utils)\//,
              priority: 20,
            },
            // phosphor-system-ids.ts belongs to app-config; only the SVG payload is deferred.
            { name: 'phosphor-pack', test: /assets\/phosphor-(?:icons|system\.json|categories\.json)/, priority: 10 },
            { name: 'animated-pack', test: /itshover-icons/, priority: 10 },
            { name: lucideChunk, test: /\/assets\/lucide(?:-groups)?\//, priority: 10 },
          ],
        },
      },
    },
  },
});
