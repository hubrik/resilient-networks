import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { brand, dark, light } from './core/colors.ts';

/** Dark for everything inside, whatever the phone is set to. The low-battery Emergency screen uses it. */
export const AlwaysDark = createContext(false);

const theme = (isDark: boolean) => ({ dark: isDark, ...brand, ...(isDark ? dark : light) });
export function useTheme(force = false) {
  const always = useContext(AlwaysDark);
  const phone = useColorScheme() === 'dark';
  return theme(force || always || phone);
}
export type Theme = ReturnType<typeof useTheme>;
