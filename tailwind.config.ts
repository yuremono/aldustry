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
        // LP の青（--sc #3255A4）を 600 にした段階。主な色・選択中・入力中の印に使う
        brand: {
          50: '#eef3fb',
          100: '#dbe5f6',
          200: '#b8cbec',
          300: '#8eaadd',
          400: '#5f82c6',
          500: '#4467b3',
          600: '#3255a4',
          700: '#294688',
          800: '#22396d',
          900: '#1c2f57',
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
