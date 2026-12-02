/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#F4F7FB',
          card: '#FFFFFF',
          primary: '#2563EB',
          orange: '#F59E0B',
          ink: '#172B4D',
          muted: '#64748B',
          border: '#E2E8F0',
        },
        aws: {
          orange: '#F59E0B',
          amber: '#D97706',
        },
        telemetry: {
          cyan: '#2563EB',
          green: '#16A34A',
          yellow: '#F59E0B',
          red: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
