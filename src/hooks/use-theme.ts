import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useThemeStore } from '@/store/themeStore';

export function useTheme() {
  const scheme = useColorScheme();
  const themeMode = useThemeStore((state) => state.themeMode);

  const systemTheme = scheme === 'unspecified' ? 'light' : scheme ?? 'light';
  const theme = themeMode === 'system' ? systemTheme : themeMode;

  return Colors[theme];
}

export function useThemeMode() {
  const themeMode = useThemeStore((state) => state.themeMode);
  const setThemeMode = useThemeStore((state) => state.setThemeMode);
  return { themeMode, setThemeMode };
}
