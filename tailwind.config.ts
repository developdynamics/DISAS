import type { Config } from "tailwindcss";

export default {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        dd: {
          red: "#C8102E",
          orange: "#F2A93B",
          black: "#111111",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
