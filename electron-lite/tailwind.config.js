/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: "#1a1a2e",
        "navy-light": "#16213e",
        blue: "#0f3460",
        red: "#e94560",
        "text-muted": "#64748b",
        border: "#e2e8f0",
        surface: "#f8fafc",
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        'soft': '0 4px 20px -5px rgba(0, 0, 0, 0.05)',
        'premium': '0 10px 40px -10px rgba(15, 52, 96, 0.12)',
      }
    },
  },
  plugins: [],
}
