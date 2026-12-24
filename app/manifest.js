import { DEFAULT_DESCRIPTION, ORG_NAME, SITE_NAME } from '../lib/seo';

export default function manifest() {
  return {
    name: `${SITE_NAME} — ${ORG_NAME}`,
    short_name: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    start_url: '/',
    display: 'standalone',
    background_color: '#e4e2de',
    theme_color: '#7e2a25',
    icons: [
      {
        src: '/icon.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
