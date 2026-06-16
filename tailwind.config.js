/** @type {import('tailwindcss').Config} */
export default {
  content: ["./web/index.html", "./web/src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "monospace"],
      },
      colors: {
        surface: {
          DEFAULT: "#111318",
          raised: "#181b22",
          border: "#252a35",
        },
        accent: {
          DEFAULT: "#10b981",
          dim: "#059669",
          glow: "rgba(16, 185, 129, 0.2)",
        },
      },
    },
  },
  plugins: [],
};
