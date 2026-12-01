"use client";

import * as React from "react";
import { subscribeVahizTechEvents } from "@/lib/vahiztech-bridge";

type Theme = "light" | "dark" | "system";

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue>({
  theme: "light",
  resolvedTheme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<Theme>("light");
  const [resolvedTheme, setResolvedTheme] = React.useState<"light" | "dark">("light");

  const applyTheme = React.useCallback((next: Theme) => {
    const root = document.documentElement;
    let resolved: "light" | "dark" = "light";
    if (next === "system") {
      resolved = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } else {
      resolved = next;
    }
    root.classList.toggle("dark", resolved === "dark");
    setResolvedTheme(resolved);
  }, []);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTheme = params.get("theme") as Theme | null;
    const saved = (localStorage.getItem("studye-theme") as Theme | null) || "light";
    const initial = urlTheme === "dark" || urlTheme === "light" ? urlTheme : saved;
    setThemeState(initial);
    applyTheme(initial);

    return subscribeVahizTechEvents({
      onThemeChange: (incomingTheme) => {
        setThemeState(incomingTheme);
        applyTheme(incomingTheme);
      },
    });
  }, [applyTheme]);

  const setTheme = React.useCallback(
    (next: Theme) => {
      setThemeState(next);
      localStorage.setItem("studye-theme", next);
      applyTheme(next);
    },
    [applyTheme]
  );

  const toggleTheme = React.useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return React.useContext(ThemeContext);
}
