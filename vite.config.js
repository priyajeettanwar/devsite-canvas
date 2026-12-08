import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import macros from 'unplugin-parcel-macros';

export default defineConfig({
  plugins: [macros.vite(), react()],
  // The style macro runs at build time, not in Vite's browser dependency scanner.
  optimizeDeps: { exclude: ['@react-spectrum/s2/style'] },
  build: { target: 'es2022' },
});
