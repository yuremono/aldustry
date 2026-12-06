import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // LP のピンク（--mc #FF48B0）を 500 にした段階。文字に使うときは 600 以上
        brand: {
          50: '#fff1f8',
          100: '#ffe0f0',
          200: '#ffc2e2',
          300: '#ff94cb',
          400: '#ff6abc',
          500: '#ff48b0',
          600: '#e02a92',
          700: '#b81d76',
          800: '#8f1a5d',
          900: '#6b164a',
        },
        // LP の紙色（--bc #F2ECE0）と文字色（--tx #1F1F24）の間をつなぐ灰色
        gray: {
          25: '#fbf9f4',
          50: '#f7f3eb',
          100: '#f2ece0',
          200: '#e6dfd1',
          300: '#d3cbbb',
          400: '#a8a196',
          500: '#6f6a62',
          600: '#57534d',
          700: '#43403c',
          800: '#2c2a2b',
          900: '#1f1f24',
          950: '#121215',
        },
        // LP の青（--sc）と黄（--ac）
        ink: { blue: '#3255a4', yellow: '#ffe800' },
      },
      fontFamily: {
        // 和文は LINE Seed JP。読み込めないときは Mac のヒラギノ、Windows の游ゴシック・メイリオ
        sans: ['"LINE Seed JP"', '"Hiragino Sans"', '"Hiragino Kaku Gothic ProN"', '"Yu Gothic UI"', '"Yu Gothic"', 'Meiryo', 'system-ui', 'sans-serif'],
        display: ['"EB Garamond"', 'Georgia', 'serif'],
      },
      fontSize: {
        // 文字の下限は 14px（0.875rem）
        xs: ['0.875rem', { lineHeight: '1.25rem' }],
      },
      boxShadow: {
        composer: '0 1px 2px rgba(28, 27, 25, 0.06), 0 4px 8px -4px rgba(28, 27, 25, 0.08)',
        popover: '0 1px 2px rgba(28, 27, 25, 0.08), 0 6px 12px -6px rgba(28, 27, 25, 0.14)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        // Loading placeholders stay invisible for short waits and fade in only when loading takes longer
        'delayed-fade-in': 'fade-in 200ms ease-out 250ms both',
      },
    },
  },
  plugins: [],
}
export default config
