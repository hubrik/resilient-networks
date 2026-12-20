import { useColorScheme } from 'react-native';

export const brand = {
  lake: '#0c3a5b',
  lake2: '#14557f',
  fire: '#ff5a1f',
  red: '#d62828',
  safe: '#1f9d61',
};

export function useTheme() {
  const dark = useColorScheme() === 'dark';
  return {
    dark,
    ...brand,
    bg: dark ? '#061522' : '#eef3f6',
    card: dark ? '#0d2236' : '#ffffff',
    ink: dark ? '#eef4f8' : '#0b1a26',
    mute: dark ? '#9fb3c3' : '#4d6070',
    line: dark ? '#1d3a52' : '#d6e0e7',
    emergencyBg: dark ? '#000000' : '#ffffff',
  };
}
export type Theme = ReturnType<typeof useTheme>;
