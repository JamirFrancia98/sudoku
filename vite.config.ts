import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths so the build works at https://<user>.github.io/sudoku/ and anywhere else.
  base: './',
  plugins: [tailwindcss()],
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.ts'] },
});
