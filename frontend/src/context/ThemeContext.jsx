import React, { createContext, useContext, useState, useEffect } from 'react';

export const THEME_ACCENTS = {
  cyan: { id: 'cyan', name: 'Cyber Cyan', hex: '#00F0FF', rgb: '0, 240, 255' },
  green: { id: 'green', name: 'Matrix Green', hex: '#00FFA3', rgb: '0, 255, 163' },
  red: { id: 'red', name: 'Threat Red', hex: '#FF3158', rgb: '255, 49, 88' },
  purple: { id: 'purple', name: 'Deep Purple', hex: '#A855F7', rgb: '168, 85, 247' }
};

const STORAGE_KEY = 'cyber_theme_accent';
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [accent, setAccentState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved && THEME_ACCENTS[saved] ? saved : 'cyan';
    } catch {
      return 'cyan';
    }
  });

  useEffect(() => {
    const cfg = THEME_ACCENTS[accent] || THEME_ACCENTS.cyan;
    const root = document.documentElement;
    root.dataset.accent = cfg.id;
    root.style.setProperty('--accent-hex', cfg.hex);
    root.style.setProperty('--accent-rgb', cfg.rgb);
    try {
      localStorage.setItem(STORAGE_KEY, cfg.id);
    } catch {}
  }, [accent]);

  const setAccent = (nextId) => {
    if (THEME_ACCENTS[nextId]) setAccentState(nextId);
  };

  return (
    <ThemeContext.Provider value={{ accent, setAccent, accentConfig: THEME_ACCENTS[accent] || THEME_ACCENTS.cyan }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
}
