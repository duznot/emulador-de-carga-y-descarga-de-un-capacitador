import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === 'github-pages' ? '/emulador-de-carga-y-descarga-de-un-capacitador/' : '/',
  devtools: false,
}));
