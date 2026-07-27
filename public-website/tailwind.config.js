/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ds: {
          blue: '#2563EB',
          navy: '#0F172A',
          gold: '#FBBF24',
          sky: '#EAF4FF',
          bg: '#F8FAFC',
          card: '#FFFFFF',
          text: '#0F172A',
          muted: '#64748B',
          border: '#E2E8F0',
        },
      },
      boxShadow: {
        premium: '0 22px 60px rgba(15, 23, 42, 0.14)',
      },
    },
  },
  plugins: [],
};
