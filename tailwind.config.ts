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
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        // Self-hosted in app/fonts (app/layout.tsx): Host Grotesk for everything. `serif` points at it too until
        // the last pages stop using that class.
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-sans)', 'system-ui', 'sans-serif'],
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
        // Results outside the reference range. Always shown with a word (High, Low), never colour alone.
        flag: {
          DEFAULT: "hsl(var(--flag))",
          tint: "hsl(var(--flag-tint))",
        },
        band: "hsl(var(--band))",
        series: "hsl(var(--series))",
        med: "hsl(var(--med))",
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
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config

export default config