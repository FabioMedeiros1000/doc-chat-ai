import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { LLMSettings } from '@/services/api';

// Nome novo de proposito: uma chave antiga da OpenAI nao deve ser enviada a outro provedor
const STORAGE_KEY = 'llmSettings';

type LLMSettingsContextValue = {
  settings: LLMSettings | null;
  hasUserApiKey: boolean;
  maskedApiKey: string | null;
  saveSettings: (value: LLMSettings) => void;
  clearSettings: () => void;
};

const LLMSettingsContext = createContext<LLMSettingsContextValue | undefined>(undefined);

function maskApiKey(value: string): string {
  if (value.length <= 10) return '******';
  return `${value.slice(0, 6)}****${value.slice(-4)}`;
}

function loadSettings(): LLMSettings | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    return stored?.apiKey && stored?.provider ? stored : null;
  } catch {
    return null;
  }
}

export function LLMSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<LLMSettings | null>(loadSettings);

  const value = useMemo<LLMSettingsContextValue>(
    () => ({
      settings,
      hasUserApiKey: Boolean(settings),
      maskedApiKey: settings ? maskApiKey(settings.apiKey) : null,
      saveSettings: (nextValue: LLMSettings) => {
        const normalized = { ...nextValue, apiKey: nextValue.apiKey.trim() };
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        setSettings(normalized);
      },
      clearSettings: () => {
        sessionStorage.removeItem(STORAGE_KEY);
        setSettings(null);
      },
    }),
    [settings],
  );

  return <LLMSettingsContext.Provider value={value}>{children}</LLMSettingsContext.Provider>;
}

export function useLLMSettings() {
  const context = useContext(LLMSettingsContext);

  if (!context) {
    throw new Error('useLLMSettings must be used within LLMSettingsProvider.');
  }

  return context;
}
