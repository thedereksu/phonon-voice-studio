import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#fafaf9",
    foreground: "#1c1c1a",
    card: "#ffffff",
    cardForeground: "#1c1c1a",
    primary: "#3b5249",
    primaryForeground: "#ffffff",
    secondary: "#f4f4f2",
    secondaryForeground: "#1c1c1a",
    muted: "#f0f0ed",
    mutedForeground: "#666660",
    destructive: "#b91c1c",
    destructiveForeground: "#ffffff",
    border: "#e6e6e2",
    input: "#f4f4f2",
  },
  dark: {
    background: "#111412",
    foreground: "#f0f0ec",
    card: "#1a1e1b",
    cardForeground: "#f0f0ec",
    primary: "#8fbaa6",
    primaryForeground: "#0e1612",
    secondary: "#242926",
    secondaryForeground: "#f0f0ec",
    muted: "#242926",
    mutedForeground: "#a5aaa2",
    destructive: "#f87171",
    destructiveForeground: "#140808",
    border: "#303632",
    input: "#242926",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
