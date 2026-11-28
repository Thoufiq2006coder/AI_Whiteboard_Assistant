/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#5B4BDB',
          hover: '#4939C7',
          light: '#EEF2FF',
        },
        surface: '#F7F8FC',
        border: '#E6E8F0',
        text: {
          DEFAULT: '#1E202C',
          secondary: '#5F6475',
        },
        confidence: {
          high: { bg: '#ECFDF5', text: '#047857', dot: '#059669' },
          medium: { bg: '#FEF3C7', text: '#B45309', dot: '#D97706' },
          low: { bg: '#FEF2F2', text: '#B91C1C', dot: '#DC2626' },
        },
      },
      borderRadius: {
        card: '14px',
      },
      boxShadow: {
        card: '0 1px 4px 0 rgba(30,32,44,0.07)',
        'card-hover': '0 4px 16px 0 rgba(30,32,44,0.10)',
      },
    },
  },
  plugins: [],
}
