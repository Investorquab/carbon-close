import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const mock = !!process.env.MOCK_BRIDGE;
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: mock ? 'preview-build' : 'build', emptyOutDir: true, sourcemap: false },
  resolve: { alias: mock ? { '@forge/bridge': fileURLToPath(new URL('./src/mock/bridge.ts', import.meta.url)) } : {} },
});
