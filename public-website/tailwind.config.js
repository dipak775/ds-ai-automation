/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ds: {
          blue: '#2447F5',
          navy: '#0A1230',
          gold: '#FF6B2C',
          sky: '#E8EDFF',
          bg: '#F4F7FF',
          card: '#FFFFFF',
          text: '#0A1230',
          muted: '#56627F',
          border: '#D5DEF5',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', '"Noto Sans Bengali"', '"Noto Sans Devanagari"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Sora', '"Noto Sans Bengali"', '"Noto Sans Devanagari"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        premium: '0 22px 60px rgba(10, 18, 48, 0.16)',
      },
    },
  },
  plugins: [],
};
