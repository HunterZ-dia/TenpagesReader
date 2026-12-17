import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'foliate-relative-assets',
      enforce: 'pre',
      transform(source, id) {
        const normalizedId = id.replaceAll('\\\\', '/');
        if (normalizedId.includes('/foliate-js/view.js')) {
          return source.replace("else if (await isPDF(file)) {\n        const { makePDF } = await import('./pdf.js')\n        book = await makePDF(file)\n    }", "else if (await isPDF(file)) {\n        throw new UnsupportedTypeError('PDF is not supported')\n    }");
        }
        if (normalizedId.includes('/foliate-js/pdf.js')) {
          return source.replace('`vendor/pdfjs/${path}`', '`./vendor/pdfjs/${path}`');
        }
        return null;
      },
    },
  ],
  clearScreen: false,
  server: { strictPort: true },
  optimizeDeps: { exclude: ['foliate-js'] },
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
});
