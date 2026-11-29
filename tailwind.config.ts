import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        ink: v("ink"),
        muted: v("muted"),
        paper: v("paper"),
        surface: v("surface"),
        sunken: v("sunken"),
        line: v("line"),
        brand: { DEFAULT: v("brand"), strong: v("brand-strong"), soft: v("brand-soft") },
        // specimen tube cap colours double as the status palette
        cap: {
          lavender: v("cap-lavender"),
          gold: v("cap-gold"),
          red: v("cap-red"),
          blue: v("cap-blue"),
          green: v("cap-green"),
          grey: v("cap-grey"),
        },
      },
      fontFamily: { sans: ['"IBM Plex Sans Arabic"', "system-ui", "sans-serif"] },
      borderRadius: { tube: "999px" },
    },
  },
  plugins: [],
} satisfies Config;
