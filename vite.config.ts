import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative base ensures seamless deployment on both Vercel root and GitHub Pages subpaths
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
