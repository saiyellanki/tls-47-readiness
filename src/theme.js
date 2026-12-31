export const THEME_KEY = "tls-lifetime-theme";

export function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  document.documentElement.style.colorScheme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Theme still applies for this session if storage is unavailable.
  }
  return next;
}

export function toggleTheme() {
  return applyTheme(readTheme() === "dark" ? "light" : "dark");
}
