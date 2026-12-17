import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Keep module side effects in source order across the build chunks.
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [
            {
              name: 'react-runtime',
              test: /\/node_modules\/(react|react-dom|scheduler|react-router)\//,
              priority: 4,
            },
            {
              name: 'ui-libraries',
              test: /\/node_modules\/(@base-ui|@floating-ui|motion|motion-dom|motion-utils|framer-motion|lucide-react)\//,
              priority: 3,
            },
            { name: 'vendor', test: /\/node_modules\//, priority: 2 },
            {
              name: 'portals',
              test: /\/src\/features\/(admin-portal|arsip-portal|mahasiswa|organisasi|pj)\//,
              includeDependenciesRecursively: false,
            },
            {
              name: 'scheduling',
              test: /\/src\/(features\/(jadwal-matriks|integrator|dosen|ketersediaan-dosen|pengaturan-waktu|daftar-mata-kuliah|scheduling)|shared\/jadwal)\//,
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: 'localhost',
    port: 4173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
