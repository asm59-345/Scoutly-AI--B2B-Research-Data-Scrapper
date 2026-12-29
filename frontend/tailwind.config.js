/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          bg: '#090D18',
          surface: '#111827',
          elevated: '#182235',
          border: '#273449',
          text: '#F8FAFC',
          muted: '#94A3B8',
        },
        accent: {
          DEFAULT: '#635BDB',
          dark: '#7567F8',
          hover: '#6655E8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
