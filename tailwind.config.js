/**
 * Plinthwise "Site Tape" theme.
 * The markup was written with Tailwind's slate/blue/amber/emerald/rose/purple classes.
 * Those palettes are remapped here so the whole app takes the new look from one build.
 * Ink #1B1B1B, Tape #FFCC00, Paper #F7F5F0, Line #DDD8CF, Concrete #5E5953, Rust #B5502C, Site green #2F7D32.
 */
const ink = { 50: '#F5F5F7', 100: '#EDEDF0', 200: '#D2D2D7', 300: '#A1A1A6', 400: '#424245', 500: '#1D1D1F', 600: '#1D1D1F', 700: '#000000', 800: '#000000', 900: '#000000', 950: '#000000' };
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './assets/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Inter', '"Segoe UI"', 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', '"Segoe UI"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: '#1D1D1F',
        tape: { DEFAULT: '#FFCC00', hover: '#F2C200' },
        paper: '#F5F5F7',
        line: '#D2D2D7',
        concrete: '#6E6E73',
        rust: '#B5502C',
        site: '#2F7D32',
        slate: { 50: '#F5F5F7', 100: '#EDEDF0', 200: '#D2D2D7', 300: '#C7C7CC', 400: '#86868B', 500: '#6E6E73', 600: '#515154', 700: '#424245', 800: '#2C2C2E', 900: '#1D1D1F', 950: '#111113' },
        blue: { 50: '#FFF6CC', 100: '#FFEE99', 200: '#FFE066', 300: '#FFD633', 400: '#424245', 500: '#1D1D1F', 600: '#1D1D1F', 700: '#000000', 800: '#000000', 900: '#000000', 950: '#000000' },
        amber: { 50: '#FFF9E0', 100: '#FFF3B8', 200: '#FFE680', 300: '#FFDA4D', 400: '#FFD21F', 500: '#FFCC00', 600: '#F2C200', 700: '#7A6100', 800: '#5C4900', 900: '#3D3000', 950: '#2A2100' },
        emerald: { 50: '#EEF6EC', 100: '#E3EFDD', 200: '#C5DFBC', 300: '#9CC78F', 400: '#5FA052', 500: '#2F7D32', 600: '#2F7D32', 700: '#256428', 800: '#1F5A22', 900: '#163F18', 950: '#0E2910' },
        green: { 50: '#EEF6EC', 100: '#E3EFDD', 200: '#C5DFBC', 300: '#9CC78F', 400: '#5FA052', 500: '#2F7D32', 600: '#2F7D32', 700: '#256428', 800: '#1F5A22', 900: '#163F18', 950: '#0E2910' },
        rose: { 50: '#FBF0EB', 100: '#F6E3DC', 200: '#EBC3B3', 300: '#DB9A80', 400: '#C9704F', 500: '#B5502C', 600: '#B5502C', 700: '#94401F', 800: '#7A3219', 900: '#5C2512', 950: '#3D180B' },
        red: { 50: '#FBF0EB', 100: '#F6E3DC', 200: '#EBC3B3', 300: '#DB9A80', 400: '#C9704F', 500: '#B5502C', 600: '#B5502C', 700: '#94401F', 800: '#7A3219', 900: '#5C2512', 950: '#3D180B' },
        purple: ink, indigo: ink, violet: ink,
        sky: { 50: '#F5F5F7', 100: '#EDEDF0', 200: '#D2D2D7', 300: '#C7C7CC', 400: '#86868B', 500: '#6E6E73', 600: '#515154', 700: '#424245', 800: '#2C2C2E', 900: '#1D1D1F', 950: '#111113' },
      },
      borderRadius: { none: '0', sm: '6px', DEFAULT: '8px', md: '10px', lg: '12px', xl: '18px', '2xl': '22px', '3xl': '28px', full: '9999px' },
      fontWeight: { bold: '600', extrabold: '700', black: '700' },
      boxShadow: { '2xs': '0 1px 1px rgba(0,0,0,.03)', xs: '0 1px 2px rgba(0,0,0,.04)', sm: '0 2px 8px rgba(0,0,0,.05)', DEFAULT: '0 2px 10px rgba(0,0,0,.05)', md: '0 4px 20px rgba(0,0,0,.06)', lg: '0 8px 30px rgba(0,0,0,.08)', xl: '0 12px 40px rgba(0,0,0,.10)', '2xl': '0 20px 60px rgba(0,0,0,.14)' },
    },
  },
  plugins: [],
};
