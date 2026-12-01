import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#4F46E5", foreground: "#FFFFFF" },
        secondary: { DEFAULT: "#2563EB", foreground: "#FFFFFF" },
        accent: { DEFAULT: "#06B6D4", foreground: "#FFFFFF" },
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
