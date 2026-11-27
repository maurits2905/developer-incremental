/// <reference types="vitest/config" />
import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

// GitHub Pages serves this repo at /developer-incremental/.
// Allow override via BASE_PATH for other hosts / local preview.
const base =
  process.env.BASE_PATH ??
  (process.env.NODE_ENV === 'production' ? '/developer-incremental/' : '/');

export default defineConfig({
  base,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/sim/**', 'src/ui/**'],
    },
  },
});
