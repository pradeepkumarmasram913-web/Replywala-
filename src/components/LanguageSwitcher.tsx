import React from 'react';
import { Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LANGUAGE_CHOICES } from '../lib/i18n';
import { LanguageOption } from '../types';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { appLanguage, setAppLanguage } = useAuth();

  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A]">
      <Globe className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0" />
      <select
        aria-label="App language"
        value={appLanguage}
        onChange={(e) => setAppLanguage(e.target.value as LanguageOption)}
        className={`bg-transparent text-xs font-medium text-[#24213A] dark:text-slate-200 focus:outline-none cursor-pointer ${
          compact ? 'max-w-[115px]' : 'max-w-[165px]'
        }`}
      >
        {LANGUAGE_CHOICES.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            className="bg-white dark:bg-[#171525] text-[#24213A] dark:text-slate-100"
          >
            {compact ? `${opt.value} · ${opt.shortLabel}` : opt.nativeLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
