import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AI 壁纸生成器 · Agnes',
  description: '基于 Agnes AI 免费 API 的动态壁纸生成平台',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}