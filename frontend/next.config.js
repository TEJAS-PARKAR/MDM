/** @type {import('next').NextConfig} */
const BACKEND_URL = (process.env.BACKEND_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${BACKEND_URL}/api/:path*`,
      },
      {
        source: '/panels/:path*',
        destination: `${BACKEND_URL}/panels/:path*`,
      },
      {
        source: '/audio/:path*',
        destination: `${BACKEND_URL}/audio/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
