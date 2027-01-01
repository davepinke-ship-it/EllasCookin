/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,html}'],
  theme: {
    extend: {
      colors: {
        paper: '#FFFDF7',
        wheat: '#E5D3A3',
        sunflower: {
          DEFAULT: '#D97706',
          light: '#F59E0B',
          soft: 'rgba(251, 191, 36, 0.14)',
        },
        cornflower: {
          DEFAULT: '#1D4ED8',
          light: '#2563EB',
          soft: 'rgba(96, 165, 250, 0.12)',
        },
        sage: {
          DEFAULT: '#15803D',
          light: '#DCFCE7',
        },
        poppy: {
          DEFAULT: '#DC2626',
          light: '#FEE2E2',
        },
        charcoal: '#1F2937',
      },
      fontFamily: {
        display: ['"Lora"', 'Georgia', 'serif'],
        sans: ['"Atkinson Hyperlegible"', '"Nunito"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
