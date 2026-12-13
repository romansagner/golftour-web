import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://www.golftour.cz',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
