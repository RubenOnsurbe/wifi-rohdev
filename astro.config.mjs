import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';

// https://astro.build/config
// Sitio estático. Sin adaptador de servidor ni rutas de API.
// inlineStylesheets: 'never' → el CSS va en archivos externos, para que la CSP
// no necesite 'unsafe-inline' en style-src.
export default defineConfig({
  site: 'https://wifi.rohdev.es',
  output: 'static',
  build: {
    inlineStylesheets: 'never',
  },
  integrations: [tailwind({ applyBaseStyles: false })],
});
