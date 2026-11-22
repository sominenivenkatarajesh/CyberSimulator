/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cyber: {
          bg: '#030806',
          dark: '#04120b',
          card: 'rgba(4, 18, 11, 0.85)',
          border: 'rgba(0, 255, 65, 0.25)',
          cyan: '#00e5ff',
          green: '#00ff41',
          'green-bright': '#22ff6a',
          red: '#ff2e63',
          purple: '#8A2BE2',
          yellow: '#FFD700',
          dim: '#8899A6'
        }
      },
      fontFamily: {
        orbitron: ['Orbitron', 'sans-serif'],
        mono: ['"Fira Code"', 'monospace'],
      },
      boxShadow: {
        'cyan-glow': '0 0 15px rgba(0, 229, 255, 0.35)',
        'green-glow': '0 0 15px rgba(0, 255, 65, 0.35)',
        'green-neon': '0 0 25px rgba(0, 255, 65, 0.55)',
        'red-glow': '0 0 15px rgba(255, 46, 99, 0.35)',
      }
    },
  },
  plugins: [],
};
