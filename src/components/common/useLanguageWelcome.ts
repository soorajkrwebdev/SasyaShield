import { createContext, useContext } from 'react';

interface LanguageWelcomeContextValue {
  openLanguageWelcome: () => void;
}

export const LanguageWelcomeContext = createContext<LanguageWelcomeContextValue | null>(null);

export function useLanguageWelcome(): LanguageWelcomeContextValue {
  const context = useContext(LanguageWelcomeContext);
  if (!context) {
    throw new Error('useLanguageWelcome must be used within LanguageWelcomeProvider');
  }
  return context;
}
