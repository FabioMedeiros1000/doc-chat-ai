import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

const OPENAI_API_KEY_STORAGE_KEY = 'openaiApiKey';

type OpenAIKeyContextValue = {
  apiKey: string;
  hasUserApiKey: boolean;
  maskedApiKey: string | null;
  saveApiKey: (value: string) => void;
  clearApiKey: () => void;
};

const OpenAIKeyContext = createContext<OpenAIKeyContextValue | undefined>(undefined);

function maskApiKey(value: string): string {
  if (value.length <= 10) return '******';
  return `${value.slice(0, 6)}****${value.slice(-4)}`;
}

export function OpenAIKeyProvider({ children }: { children: ReactNode }) {
  const [apiKey, setApiKey] = useState(() => {
    if (typeof window === 'undefined') return '';
    return sessionStorage.getItem(OPENAI_API_KEY_STORAGE_KEY) || '';
  });

  const value = useMemo<OpenAIKeyContextValue>(() => {
    const trimmedKey = apiKey.trim();

    return {
      apiKey: trimmedKey,
      hasUserApiKey: trimmedKey.length > 0,
      maskedApiKey: trimmedKey ? maskApiKey(trimmedKey) : null,
      saveApiKey: (nextValue: string) => {
        const normalized = nextValue.trim();
        sessionStorage.setItem(OPENAI_API_KEY_STORAGE_KEY, normalized);
        setApiKey(normalized);
      },
      clearApiKey: () => {
        sessionStorage.removeItem(OPENAI_API_KEY_STORAGE_KEY);
        setApiKey('');
      },
    };
  }, [apiKey]);

  return <OpenAIKeyContext.Provider value={value}>{children}</OpenAIKeyContext.Provider>;
}

export function useOpenAIApiKey() {
  const context = useContext(OpenAIKeyContext);

  if (!context) {
    throw new Error('useOpenAIApiKey must be used within OpenAIKeyProvider.');
  }

  return context;
}
