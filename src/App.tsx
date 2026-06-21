import React from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { ScannerScreen } from './components/ScannerScreen';

export default function App() {
  return (
    <ThemeProvider>
      <ScannerScreen />
    </ThemeProvider>
  );
}
