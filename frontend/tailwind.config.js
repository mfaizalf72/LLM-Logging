/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          900: '#f8fafc',
          800: '#ffffff',
          700: '#f1f5f9',
          600: '#e2e8f0',
          500: '#cbd5e1',
          400: '#94a3b8',
        },
        sidebar: {
          900: '#f1f5f9',
          800: '#e2e8f0',
          700: '#dbeafe',
          600: '#e0f2fe',
        },
        accent: {
          DEFAULT: '#2563eb',
          dim: '#1d4ed8',
          glow: 'rgba(37,99,235,0.14)',
        },
        success: '#16a34a',
        warning: '#d97706',
        danger: '#dc2626',
        muted: '#64748b',
        faint: '#dbe3ef',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15, 23, 42, 0.06)',
        panel: '0 8px 24px rgba(15, 23, 42, 0.08)',
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'typing': 'typing 1.2s steps(3) infinite',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        typing: { '0%,100%': { content: '.' }, '33%': { content: '..' }, '66%': { content: '...' } },
      },
      backgroundImage: {
        'grid-pattern': `linear-gradient(rgba(37,99,235,0.045) 1px, transparent 1px),
                         linear-gradient(90deg, rgba(37,99,235,0.045) 1px, transparent 1px)`,
      },
      backgroundSize: {
        'grid': '40px 40px',
      },
    },
  },
  plugins: [],
};
