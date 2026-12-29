/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#070b14",
          900: "#0b1220",
          800: "#111a2e",
          700: "#18243d",
          600: "#243352",
        },
        aws: {
          orange: "#ff9900",
        },
      },
      fontFamily: {
        sans: ["Outfit", "Segoe UI", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(255,153,0,0.28), 0 18px 50px rgba(0,0,0,0.28)",
      },
    },
  },
  plugins: [],
};
