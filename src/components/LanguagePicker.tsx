import React from 'react';
import { Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LANGUAGE_CHOICES, PRIMARY_LANGUAGES, REGIONAL_LANGUAGES } from '../lib/i18n';
import { LanguageOption } from '../types';

interface LanguagePickerProps {
  value: LanguageOption;
  onChange: (lang: LanguageOption) => void;
  ariaLabel?: string;
  syncApp?: boolean;
}

export function LanguagePicker({
  value,
  onChange,
  ariaLabel = 'Select reply language',
  syncApp = true,
}: LanguagePickerProps) {
  const { setAppLanguage } = useAuth();
  const isRegional = (REGIONAL_LANGUAGES as string[]).includes(value);

  const handleSelect = (lang: LanguageOption) => {
    onChange(lang);
    if (syncApp) {
      setAppLanguage(lang);
    }
  };

  return (
    <div className="space-y-1.5" role="group" aria-label={ariaLabel}>
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742]">
        {PRIMARY_LANGUAGES.map((lang) => {
          const active = value === lang;
          const choiceMeta = LANGUAGE_CHOICES.find((c) => c.value === lang);
          return (
            <button
              key={lang}
              type="button"
              onClick={() => handleSelect(lang)}
              className={`py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-[#6C4CF1] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#24213A] dark:hover:text-white'
              }`}
            >
              {choiceMeta?.shortLabel || lang}
            </button>
          );
        })}
      </div>

      <div className="relative flex items-center">
        <Globe
          className={`w-3.5 h-3.5 absolute left-3 pointer-events-none ${
            isRegional ? 'text-[#6C4CF1]' : 'text-slate-400'
          }`}
        />
        <select
          aria-label="More Indian languages"
          value={isRegional ? value : ''}
          onChange={(e) => {
            if (e.target.value) {
              handleSelect(e.target.value as LanguageOption);
            }
          }}
          className={`w-full pl-8 pr-3 py-2 rounded-xl text-xs font-medium cursor-pointer focus:outline-none transition-colors border ${
            isRegional
              ? 'bg-[#6C4CF1]/10 dark:bg-[#6C4CF1]/20 border-[#6C4CF1] text-[#6C4CF1] dark:text-[#C4B5FD]'
              : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-600 dark:text-slate-300 hover:border-[#6C4CF1]/60'
          }`}
        >
          <option value="">
            + More Indian Languages (मराठी, ગુજરાતી, தமிழ்...)
          </option>
          {LANGUAGE_CHOICES.filter((c) => (REGIONAL_LANGUAGES as string[]).includes(c.value)).map(
            (opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.nativeLabel}
              </option>
            )
          )}
        </select>
      </div>
    </div>
  );
}
