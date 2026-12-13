import { defineConfig, configDefaults } from 'vitest/config';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';

// GitHub Pages serves this project under /crypto-lab-broken-trust/.
export default defineConfig({
  base: '/crypto-lab-broken-trust/',
  plugins: [
    pyodideAssets(),
    pythonKit({ fileName: 'broken-trust-python-kit.zip', prefix: 'broken-trust-python-kit' }),
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: { input: { index: 'index.html' } },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
});
