import type { MetadataRoute } from 'next';
import { SITE_CONFIG } from '@/lib/metadata/helpers';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_CONFIG.name,
    short_name: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
    start_url: '/',
    display: 'standalone',
    icons: [
      {
        src: '/logo_favicon/favicon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/logo_favicon/favicon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
