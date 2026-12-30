import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{ts,tsx,js,jsx}',
  ],
  theme: {
    screens: {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
      tablet: '640px',
      laptop: '1024px',
      desktop: '1440px',
    },
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      colors: {
        // Official Thoughts with Smoke — Gold Heritage Reserve palette
        brand: {
          orange: '#C8923A',
          'orange-hover': '#B47D27',
          'orange-dark': '#8F601A',
          'orange-tint': '#F6E8CC',
          'orange-subtle': 'rgba(200, 146, 58, 0.14)',
          gold: '#D4A55A',
          'gold-light': '#E9CFA0',
          'gold-deep': '#7A4E14',
          bronze: '#6F4E24',
          cork: '#DD9534',
          crimson: '#9E1F1E',
          'crimson-bright': '#BA2C2A',
          ivory: '#F4F0E6',
          light: '#F4EFE4',
          paper: '#F4EFE4',
          grey: '#6B6258',
          'grey-subtle': 'rgba(107, 98, 88, 0.16)',
          charcoal: '#1D1813',
          'dark-canvas': '#13100D',
          'dark-surface': '#1D1813',
          'dark-border': '#3B3124',
          'light-border': '#DECDB0',
          // Note surface swatches
          ember: '#F5E4C3',
          'ember-dark': '#2C2217',
          ash: '#E9E1D3',
          'ash-dark': '#241E18',
        },
        // Semantic design tokens for light and dark themes
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          hover: 'hsl(var(--primary-hover))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        serif: [
          '"Cormorant Garamond"',
          'Georgia',
          '"Times New Roman"',
          'serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'Menlo',
          'Monaco',
          'monospace',
        ],
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.95)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'smoke-rise': {
          '0%': { opacity: '0', transform: 'translate3d(0, 12%, 0) scale(0.85)' },
          '25%': { opacity: '0.45' },
          '70%': { opacity: '0.2' },
          '100%': { opacity: '0', transform: 'translate3d(18px, -110%, 0) scale(1.65)' },
        },
        'smoke-rise-alt': {
          '0%': { opacity: '0', transform: 'translate3d(0, 10%, 0) scale(0.9)' },
          '30%': { opacity: '0.4' },
          '75%': { opacity: '0.16' },
          '100%': { opacity: '0', transform: 'translate3d(-22px, -120%, 0) scale(1.75)' },
        },
        'foil-shimmer': {
          '0%': { transform: 'translateX(-120%) skewX(-18deg)' },
          '100%': { transform: 'translateX(220%) skewX(-18deg)' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'fade-in': 'fade-in 0.15s ease-out',
        'scale-in': 'scale-in 0.15s ease-out',
        'smoke-rise': 'smoke-rise 14s ease-in-out infinite',
        'smoke-rise-alt': 'smoke-rise-alt 18s ease-in-out infinite',
        'foil-shimmer': 'foil-shimmer 4.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;

