/** @type {import('next').NextConfig} */
const nextConfig = {
  // 自托管精简产物：构建后 .next/standalone 自带最小 node server，
  // 部署到香港 VPS 时无需拷贝整个 node_modules
  output: 'standalone',
  // Next.js 官方支持通过 headers() 为所有路由设置响应头：
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ]
  },
}

export default nextConfig
