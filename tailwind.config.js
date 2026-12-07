/**
 * Plinthwise "Site Tape" theme.
 * The markup was written with Tailwind's slate/blue/amber/emerald/rose/purple classes.
 * Those palettes are remapped here so the whole app takes the new look from one build.
 * Ink #1B1B1B, Tape #FFCC00, Paper #F7F5F0, Line #DDD8CF, Concrete #5E5953, Rust #B5502C, Site green #2F7D32.
 */
const ink = { 50: '#F4F2EE', 100: '#E9E6E0', 200: '#D2CEC6', 300: '#A9A49C', 400: '#4A4640', 500: '#1B1B1B', 600: '#1B1B1B', 700: '#000000', 800: '#000000', 900: '#000000', 950: '#000000' };
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './assets/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Barlow', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: '#1B1B1B',
        tape: { DEFAULT: '#FFCC00', hover: '#F2C200' },
        paper: '#F7F5F0',
        line: '#DDD8CF',
        concrete: '#5E5953',
        rust: '#B5502C',
        site: '#2F7D32',
        slate: { 50: '#F7F5F0', 100: '#EFECE6', 200: '#DDD8CF', 300: '#CBC5BB', 400: '#8A847C', 500: '#5E5953', 600: '#4A4640', 700: '#36332F', 800: '#26241F', 900: '#1B1B1B', 950: '#121212' },
        blue: { 50: '#FFF6CC', 100: '#FFEE99', 200: '#FFE066', 300: '#FFD633', 400: '#4A4640', 500: '#1B1B1B', 600: '#1B1B1B', 700: '#000000', 800: '#000000', 900: '#000000', 950: '#000000' },
        amber: { 50: '#FFF9E0', 100: '#FFF3B8', 200: '#FFE680', 300: '#FFDA4D', 400: '#FFD21F', 500: '#FFCC00', 600: '#F2C200', 700: '#7A6100', 800: '#5C4900', 900: '#3D3000', 950: '#2A2100' },
        emerald: { 50: '#EEF6EC', 100: '#E3EFDD', 200: '#C5DFBC', 300: '#9CC78F', 400: '#5FA052', 500: '#2F7D32', 600: '#2F7D32', 700: '#256428', 800: '#1F5A22', 900: '#163F18', 950: '#0E2910' },
        green: { 50: '#EEF6EC', 100: '#E3EFDD', 200: '#C5DFBC', 300: '#9CC78F', 400: '#5FA052', 500: '#2F7D32', 600: '#2F7D32', 700: '#256428', 800: '#1F5A22', 900: '#163F18', 950: '#0E2910' },
        rose: { 50: '#FBF0EB', 100: '#F6E3DC', 200: '#EBC3B3', 300: '#DB9A80', 400: '#C9704F', 500: '#B5502C', 600: '#B5502C', 700: '#94401F', 800: '#7A3219', 900: '#5C2512', 950: '#3D180B' },
        red: { 50: '#FBF0EB', 100: '#F6E3DC', 200: '#EBC3B3', 300: '#DB9A80', 400: '#C9704F', 500: '#B5502C', 600: '#B5502C', 700: '#94401F', 800: '#7A3219', 900: '#5C2512', 950: '#3D180B' },
        purple: ink, indigo: ink, violet: ink,
        sky: { 50: '#F7F5F0', 100: '#EFECE6', 200: '#DDD8CF', 300: '#CBC5BB', 400: '#8A847C', 500: '#5E5953', 600: '#4A4640', 700: '#36332F', 800: '#26241F', 900: '#1B1B1B', 950: '#121212' },
      },
      borderRadius: { none: '0', sm: '2px', DEFAULT: '4px', md: '4px', lg: '4px', xl: '4px', '2xl': '6px', '3xl': '8px' },
      boxShadow: { '2xs': 'none', xs: 'none', sm: 'none', DEFAULT: 'none', md: '0 2px 8px rgba(27,27,27,.08)', lg: '0 6px 20px rgba(27,27,27,.10)', xl: '0 10px 30px rgba(27,27,27,.12)', '2xl': '0 16px 40px rgba(27,27,27,.16)' },
    },
  },
  plugins: [],
};
