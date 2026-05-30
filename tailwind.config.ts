import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: '#FFFFFF',
          subtle: '#FAFAFB',
          muted: '#F4F5F8',
          raised: '#FFFFFF',
        },
        line: {
          DEFAULT: '#E5E7EB',
          subtle: '#EEF0F4',
          strong: '#D1D5DB',
        },
        dc: {
          red: '#E53935',
          'red-soft': '#FFEBEE',
          'red-glow': '#C62828',
          blue: '#1E88E5',
          'blue-soft': '#E3F2FD',
          'blue-glow': '#1565C0',
          purple: '#7E57C2',
          'purple-soft': '#EDE7F6',
        },
        ink: {
          DEFAULT: '#0A0A14',
          body: '#1F2937',
          muted: '#475569',
          dim: '#64748B',
          faint: '#94A3B8',
        },
        status: {
          success: '#059669',
          'success-bg': '#ECFDF5',
          'success-border': '#A7F3D0',
          warning: '#D97706',
          'warning-bg': '#FFFBEB',
          'warning-border': '#FCD34D',
          danger: '#DC2626',
          'danger-bg': '#FEF2F2',
          'danger-border': '#FECACA',
          info: '#1E88E5',
          'info-bg': '#EFF6FF',
          'info-border': '#BFDBFE',
        },
        brand: {
          DEFAULT: '#E53935',
          accent: '#1E88E5',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'Menlo', 'monospace'],
      },
      backgroundImage: {
        'gradient-brand':
          'linear-gradient(135deg, #E53935 0%, #7E57C2 50%, #1E88E5 100%)',
        'gradient-brand-soft':
          'linear-gradient(135deg, rgba(229,57,53,0.08) 0%, rgba(126,87,194,0.08) 50%, rgba(30,136,229,0.08) 100%)',
        'gradient-ai':
          'linear-gradient(135deg, #1E88E5 0%, #06B6D4 50%, #7E57C2 100%)',
        'gradient-mesh':
          `radial-gradient(at 0% 0%, rgba(229,57,53,0.08) 0px, transparent 50%),
           radial-gradient(at 100% 0%, rgba(30,136,229,0.10) 0px, transparent 50%),
           radial-gradient(at 100% 100%, rgba(126,87,194,0.08) 0px, transparent 50%),
           radial-gradient(at 0% 100%, rgba(6,182,212,0.06) 0px, transparent 50%)`,
        'grid-pattern':
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Cpath d='M40 0H0V40' fill='none' stroke='%23000000' stroke-width='0.5' opacity='0.025'/%3E%3C/svg%3E\")",
      },
      boxShadow: {
        'subtle': '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
        // Linear-style layered shadows
        'card':
          '0 0 0 1px rgba(15,23,42,0.04), 0 1px 3px 0 rgba(15,23,42,0.05), 0 2px 8px -2px rgba(15,23,42,0.04)',
        'card-hover':
          '0 0 0 1px rgba(15,23,42,0.06), 0 4px 12px -2px rgba(15,23,42,0.08), 0 8px 24px -8px rgba(15,23,42,0.10)',
        'elevated':
          '0 0 0 1px rgba(15,23,42,0.04), 0 10px 32px -8px rgba(15,23,42,0.12), 0 4px 12px -4px rgba(15,23,42,0.08)',
        'floating':
          '0 0 0 1px rgba(15,23,42,0.05), 0 24px 48px -12px rgba(15,23,42,0.18), 0 8px 16px -4px rgba(15,23,42,0.08)',
        'inner-line': 'inset 0 1px 0 0 rgba(255,255,255,0.6)',
        'glow-brand':
          '0 8px 32px -4px rgba(126, 87, 194, 0.35), 0 4px 12px -2px rgba(229, 57, 53, 0.20)',
        'glow-blue':
          '0 8px 32px -4px rgba(30, 136, 229, 0.40), 0 0 0 1px rgba(30, 136, 229, 0.10)',
        'glow-ai':
          '0 8px 32px -4px rgba(6, 182, 212, 0.35), 0 0 0 1px rgba(6, 182, 212, 0.10)',
        'glow-red':
          '0 8px 32px -4px rgba(229, 57, 53, 0.30)',
      },
      backdropBlur: {
        xs: '2px',
        '3xl': '40px',
      },
      animation: {
        'fade-in': 'fade-in 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-up': 'slide-up 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-up-sm': 'slide-up-sm 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'gradient-shift': 'gradient-shift 8s ease infinite',
        'shimmer': 'shimmer 2.5s linear infinite',
        'pulse-glow': 'pulse-glow 3s ease-in-out infinite',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-up-sm': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'gradient-shift': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        'shimmer': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '0.7' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
export default config;
