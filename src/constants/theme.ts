/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#172B4D',
    background: '#F4F5F7',
    card: '#FFFFFF',
    primary: '#0052CC',
    border: '#DFE1E6',
    textSecondary: '#6B778C',
    placeholder: '#A5ADBA',
    successBg: '#E3FCEF',
    successText: '#006644',
    warningBg: '#FFFAE6',
    warningText: '#FF8B00',
    dangerBg: '#FFEBE6',
    dangerText: '#BF2600',
    iconDefault: '#A5ADBA',
    activeTab: '#0052CC',
    activeTabBorder: '#0052CC',
    inactiveTab: '#6B778C',
    modalOverlay: 'rgba(9, 30, 66, 0.54)',
    micActiveBg: '#FFF0ED',
    micActiveBorder: '#FF5630',
    micActiveIcon: '#FF5630',
  },
  dark: {
    text: '#FFFFFF',
    background: '#121212',
    card: '#1E1E1E',
    primary: '#4C9AFF',
    border: '#333639',
    textSecondary: '#9FADBC',
    placeholder: '#8C9BAB',
    successBg: '#1B382A',
    successText: '#79F2C0',
    warningBg: '#422A04',
    warningText: '#FFC400',
    dangerBg: '#4A1610',
    dangerText: '#FF8F73',
    iconDefault: '#8C9BAB',
    activeTab: '#4C9AFF',
    activeTabBorder: '#4C9AFF',
    inactiveTab: '#9FADBC',
    modalOverlay: 'rgba(0, 0, 0, 0.7)',
    micActiveBg: '#4A1610',
    micActiveBorder: '#FF8F73',
    micActiveIcon: '#FF8F73',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
