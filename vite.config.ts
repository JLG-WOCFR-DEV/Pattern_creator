import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';

// https://vite.dev/config/
export default defineConfig({
  plugins: [stylex.vite({ useCSSLayers: true }), react()],
  build: {
    chunkSizeWarningLimit: 600,
    modulePreload: {
      resolveDependencies(_filename, dependencies, context) {
        if (context.hostType !== 'html') return dependencies;
        return dependencies.filter((dependency) => !dependency.includes('lucide-'));
      },
    },
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('assets/phosphor')) return 'phosphor-pack';
          if (id.includes('/assets/lucide/') || id.includes('/assets/lucide-groups/')) {
            const filename = id.split('/').pop()?.split('?')[0] ?? '';
            const bucket = filename.charAt(0).toLowerCase();
            // The alphabetic bucket is deterministic and keeps a category
            // selection from turning into hundreds of SVG module requests.
            return `lucide-${/[a-z0-9]/.test(bucket) ? bucket : 'other'}`;
          }
          if (id.includes('itshover-icons')) return 'animated-pack';
        },
      },
    },
  },
});
