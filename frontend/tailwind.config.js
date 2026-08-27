/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        quantum: {
          bg: '#080c14',
          card: '#0f172a',
          surface: '#1e293b',
          cyan: '#06b6d4',
          teal: '#14b8a6',
          emerald: '#10b981',
          accent: '#38bdf8',
          border: '#1e293b',
          glow: 'rgba(6, 182, 212, 0.15)'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace']
      }
    },
  },
  plugins: [],
}
