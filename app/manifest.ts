import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Deep Computers — Quotations',
    short_name: 'DC Quotes',
    description: 'AI-powered PC component quotation system for Deep Computers, Bhopal.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FAFAFB',
    theme_color: '#1E88E5',
    categories: ['business', 'productivity', 'utilities'],
    lang: 'en-IN',
    dir: 'ltr',
    prefer_related_applications: false,
    icons: [
      { src: '/icons/icon-192.png',  sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png',  sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcuts: [
      {
        name: 'New Quotation',
        short_name: 'New Quote',
        description: 'Start a new customer quotation',
        url: '/quotation',
        icons: [{ src: '/icons/shortcut-quote.png', sizes: '96x96' }],
      },
      {
        name: 'Inventory',
        short_name: 'Stock',
        description: 'Check current inventory',
        url: '/inventory',
        icons: [{ src: '/icons/shortcut-inventory.png', sizes: '96x96' }],
      },
    ],
  };
}
