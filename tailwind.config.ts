import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#4B9DEF",
          deep: "#1E6CC7",
          hover: "#1657A5",
          soft: "#EBF5FF",
        },
        canvas: "#F4F7FB",
        surface: "#FFFFFF",
        ink: {
          DEFAULT: "#0F172A",
          body: "#475569",
          muted: "#64748B",
        },
      },
      fontFamily: {
        heading: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.03)",
        floating: "0 10px 28px -8px rgba(30, 108, 199, 0.28)",
      },
    },
  },
  plugins: [],
};

export default config;

