/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F0F5FA',
          100: '#E1EBF5',
          200: '#C2D7EC',
          800: '#112240',
          900: '#0B1528',
          950: '#060B13',
        },
        maritime: {
          safe: '#10B981',
          caution: '#F59E0B',
          danger: '#EF4444',
          cyan: '#06B6D4',
          deepBlue: '#0F172A',
        }
      }
    },
  },
  plugins: [],
}
