import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react"

type ThemeValue = {
  dark: boolean
  setDark: (next: boolean) => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

function storedDark() {
  try {
    const stored = localStorage.getItem("lg-theme")
    if (stored === "dark") return true
    if (stored === "light") return false
  } catch {
    /* private mode */
  }
  return (
    document.documentElement.classList.contains("dark") ||
    window.matchMedia("(prefers-color-scheme: dark)").matches
  )
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDarkState] = useState(false)

  useLayoutEffect(() => {
    setDarkState(storedDark())
  }, [])

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", dark)
    root.dataset.theme = dark ? "dark" : "light"
    root.style.colorScheme = dark ? "dark" : "light"
  }, [dark])

  const setDark = (next: boolean) => {
    setDarkState(next)
    try {
      localStorage.setItem("lg-theme", next ? "dark" : "light")
    } catch {
      /* ignore */
    }
  }

  return <ThemeContext.Provider value={{ dark, setDark }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error("ThemeProvider is missing")
  return value
}
