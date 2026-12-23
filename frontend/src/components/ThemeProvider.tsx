"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { THEME_CHANGE_EVENT, type ThemeMode } from "@/components/application/theme/theme-toggle";

function ThemeChangeSync() {
  const { setTheme } = useTheme();
  React.useEffect(() => {
    const onThemeChange = (event: Event) => setTheme((event as CustomEvent<ThemeMode>).detail);
    window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
  }, [setTheme]);
  return null;
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}><ThemeChangeSync />{children}</NextThemesProvider>;
}
