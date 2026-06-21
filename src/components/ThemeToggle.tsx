import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { Sun, Moon } from 'lucide-react';

export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      id="theme-toggle-btn"
      onClick={toggleTheme}
      className="p-2.5 rounded-xl bg-orange-600/10 hover:bg-orange-600/20 text-orange-600 dark:text-orange-500 border border-orange-500/20 active:scale-95 transition-all duration-300 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-orange-500"
      aria-label="Toggle visual mode"
    >
      {theme === 'dark' ? (
        <>
          <Sun className="h-5 w-5 animate-pulse" />
          <span className="text-xs font-mono font-medium hidden sm:inline uppercase tracking-wider">Day Mode</span>
        </>
      ) : (
        <>
          <Moon className="h-5 w-5" />
          <span className="text-xs font-mono font-medium hidden sm:inline uppercase tracking-wider">UV Night Mode</span>
        </>
      )}
    </button>
  );
};
export default ThemeToggle;
