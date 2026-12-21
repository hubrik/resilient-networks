// The app's colours. tests/colors.test.ts checks that every pair is readable.
/** Fills that carry white text. They are the same in light and dark mode. */
export const brand = {
  lake: '#0c3a5b',
  lake2: '#14557f',
  fire: '#c93c06',
  red: '#d62828',
  safe: '#187a4b',
};
/** bg, card and ink are surfaces and text. The ...Text colours are for words and icons on bg or card, never for fills. */
export const light = {
  bg: '#eef3f6', card: '#ffffff', ink: '#0b1a26', mute: '#4d6070', line: '#d6e0e7', emergencyBg: '#ffffff',
  lakeText: '#0c3a5b', fireText: '#b8360a', redText: '#c42020', safeText: '#187a4b',
};
export const dark: typeof light = {
  bg: '#061522', card: '#0d2236', ink: '#eef4f8', mute: '#9fb3c3', line: '#1d3a52', emergencyBg: '#000000',
  lakeText: '#7cc0ec', fireText: '#ff8a5c', redText: '#ff8080', safeText: '#5ccf98',
};
