import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'build', emptyOutDir: true, sourcemap: false },
  resolve: { alias: { '@forge/bridge': process.env.MOCK_BRIDGE ? '/src/mock/bridge.ts' : '@forge/bridge' } },
});
