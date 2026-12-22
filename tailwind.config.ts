import type { Config } from "tailwindcss"

const config = {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
	],
  prefix: "",
  theme: {
    extend: {
      fontFamily: {
        // Self-hosted in app/fonts (app/layout.tsx): Host Grotesk for everything.
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: "var(--line)",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        "line-strong": "var(--line-2)",
        // Gallery colours, whole values (no /opacity): see app/globals.css.
        faint: "var(--faint)",
        dim: "var(--dim)",
        "surface-2": "var(--surface-2)",
        sunk: "var(--sunk)",
        in: { DEFAULT: "var(--in)", text: "var(--in-text)", chip: "var(--in-chip)", soft: "var(--in-soft)" },
        out: { DEFAULT: "var(--out)", text: "var(--out-text)", chip: "var(--out-chip)" },
        old: "var(--old)",
        pill: { DEFAULT: "var(--pill)", ink: "var(--pill-ink)", on: "var(--pill-on)", "on-ink": "var(--pill-on-ink)" },
        // Error and warning text.
        flag: "hsl(var(--flag))",
      },
      boxShadow: {
        tile: "var(--shadow), inset 0 0 0 1px var(--edge)",
        float: "0 12px 36px rgba(0, 0, 0, 0.14), inset 0 0 0 1px var(--edge)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config

export default config
