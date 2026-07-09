/** @type {import('next').NextConfig} */
const nextConfig = {
  // 自托管精简产物：构建后 .next/standalone 自带最小 node server，
  // 部署到香港 VPS 时无需拷贝整个 node_modules
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
    ],
  },
}

export default nextConfig
