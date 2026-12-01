import { defineConfig } from 'vite';

// base relativa: o build roda na raiz de um domínio ou numa subpasta sem reconfigurar
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1000 },
});
