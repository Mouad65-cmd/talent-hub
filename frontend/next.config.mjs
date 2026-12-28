/** @type {import('next').NextConfig} */
const apiInternalBase = (process.env.API_INTERNAL_URL || 'http://localhost:3001/api/v1').replace(/\/api\/v1\/?$/, '');

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiInternalBase}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
