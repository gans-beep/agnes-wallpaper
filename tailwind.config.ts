import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'neon-cyan': '#00f0ff',
        'neon-purple': '#bf00ff',
        'dark-bg': '#0a0a0f',
      },
    },
  },
  plugins: [],
}

export default config