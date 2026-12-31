import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.golftour.cz',
  integrations: [sitemap({ filter: (stranka) => !stranka.includes('/redakce/') })],
  trailingSlash: 'ignore',
  redirects: {
    '/novinky/': '/clanky/',
    // GolfCoiny se 30. 12. 2026 přejmenovaly na „GOLFCOIN Order of Merit“, staré adresy zůstávají funkční
    ...Object.fromEntries([2024, 2025, 2026].map((rok) => [`/soutez/${rok}/order-of-merit-golfcoiny/`, `/soutez/${rok}/golfcoin-order-of-merit/`])),
  },
  build: { format: 'directory' },
});
