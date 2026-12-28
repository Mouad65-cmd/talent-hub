import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1F4FD8',
          foreground: '#FFFFFF',
          hover: '#1941B4',
          soft: '#EEF3FF',
        },
        accent: {
          DEFAULT: '#F97316',
          hover: '#EA580C',
          soft: '#FFF7ED',
        },
        background: '#F4F6FB',
        surface: '#FFFFFF',
        foreground: '#0F172A',
        muted: {
          DEFAULT: '#E2E8F0',
          foreground: '#64748B',
        },
        border: '#E2E8F0',
        success: {
          DEFAULT: '#059669',
          soft: '#ECFDF5',
        },
        warning: {
          DEFAULT: '#D97706',
          soft: '#FFFBEB',
        },
        danger: {
          DEFAULT: '#DC2626',
          soft: '#FEF2F2',
        },
      },
      fontFamily: {
        sans: ['var(--font-ibm-plex-sans)', 'system-ui', 'sans-serif'],
        arabic: ['var(--font-ibm-plex-arabic)', 'var(--font-ibm-plex-sans)', 'sans-serif'],
      },
      borderRadius: {
        xl: '14px',
        lg: '10px',
        md: '8px',
        sm: '6px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 12px -2px rgba(15, 23, 42, 0.04)',
        elevated: '0 4px 20px -4px rgba(15, 23, 42, 0.08), 0 1px 3px rgba(15, 23, 42, 0.05)',
        nav: '0 4px 20px -4px rgba(11, 17, 32, 0.25)',
      },
    },
  },
  plugins: [],
};

export default config;
