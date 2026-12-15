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
        "dark-coffee": "#30231D",
        "coffee-brown": "#65452F",
        caramel: "#C38A4A",
        "caramel-tint": "#F6E6D2",
        "warm-cream": "#F8F1E7",
        "warm-sand": "#EFE4D4",
        "soft-border": "#E3D6C6",
        "muted-gray": "#81766C",
        "success-green": "#299B68",
        "success-tint": "#E6F5EE",
        "error-red": "#D9534F",
        "error-tint": "#FCECEC",
        "warning-amber": "#B86E1D",
        "warning-tint": "#FBEEE0",
        "info-blue": "#366C8F",
        "info-tint": "#E7F1F8",
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "system-ui", "sans-serif"],
        serif: ["var(--font-newsreader)", "Georgia", "serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        rustic: "0 2px 12px rgba(48, 35, 29, 0.06)",
        "rustic-lg": "0 12px 32px rgba(48, 35, 29, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
