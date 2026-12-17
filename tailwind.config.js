/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        sidebar: '#121317',
        'sidebar-2': '#1D1F24',
        primary: '#EA580C',
        'primary-2': '#F97316',
        'bg': '#F6F6F7',
        card: '#FFFFFF',
        text: '#1C1D21',
        muted: '#6B6E76',
        border: '#ECECEE',
        green: '#22C58B',
        pink: '#F45B9C',
        amber: '#F5A623',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        sm: '0 1px 2px rgba(28,29,33,.04), 0 8px 24px rgba(28,29,33,.06)',
        lg: '0 12px 40px rgba(234,88,12,.18)',
      },
      borderRadius: {
        DEFAULT: '16px',
      },
    },
  },
  plugins: [],
}
