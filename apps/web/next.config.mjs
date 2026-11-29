/** @type {import('next').NextConfig} */
const backendInternalUrl = (process.env.BACKEND_INTERNAL_URL || '').trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');

const nextConfig = {
  async rewrites() {
    if (!backendInternalUrl) {
      return [];
    }
    return [
      {
        source: '/api/:path*',
        destination: `${backendInternalUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
