import { useState } from 'react';

const KEY = 'eduxfair-admin-theme';
const isDark = () => document.documentElement.classList.contains('dark');

/** Run before the first paint (main.jsx), so a saved dark theme never flashes. */
export function applySavedTheme() {
  document.documentElement.classList.toggle('dark', localStorage.getItem(KEY) === 'dark');
}

/** [isDark, toggle] */
export function useTheme() {
  const [dark, setDark] = useState(isDark);
  const toggle = () => {
    const next = !isDark();
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem(KEY, next ? 'dark' : 'light');
    setDark(next);
  };
  return [dark, toggle];
}
