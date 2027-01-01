/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cinema: {
          bg: "#090a0f",
          surface: "#12151e",
          card: "#171b26",
          border: "#252a3a",
          red: "#e50914",
          redHover: "#f40612",
          amber: "#f59e0b",
          emerald: "#10b981"
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif']
      }
    },
  },
  plugins: [],
}
