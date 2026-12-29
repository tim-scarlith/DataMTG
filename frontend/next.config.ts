import type { NextConfig } from 'next';

// Dev proxies /api to Express; production is a static export for Netlify
const config: NextConfig =
  process.env.NODE_ENV === 'development'
    ? { rewrites: async () => [{ source: '/api/:path*', destination: 'http://localhost:4000/api/:path*' }] }
    : { output: 'export' };

export default config;
