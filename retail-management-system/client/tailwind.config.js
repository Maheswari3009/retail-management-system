/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      animation: {
        'bell-shake': 'bell-shake 0.5s ease-in-out',
      },
      keyframes: {
        'bell-shake': {
          '0%, 100%': { transform: 'rotate(0)' },
          '15%': { transform: 'rotate(10deg)' },
          '30%': { transform: 'rotate(-10deg)' },
          '45%': { transform: 'rotate(5deg)' },
          '60%': { transform: 'rotate(-5deg)' },
          '75%': { transform: 'rotate(2deg)' },
          '90%': { transform: 'rotate(-2deg)' },
        }
      }
    },
  },
  plugins: [],
}
