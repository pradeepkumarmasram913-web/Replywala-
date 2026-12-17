import React, { useEffect, useState } from 'react';
import { Bookmark, Check, Copy, Heart, Loader2, Smile, Sparkles, AlertCircle } from 'lucide-react';
import { FUNNY_CATEGORIES, ROMANTIC_CATEGORIES } from '../lib/constants';
import { generateModeReplyApi } from '../lib/aiClient';
import { logAppError, recordGeneration, saveFavoriteReply } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { LanguageOption } from '../types';
import { VoiceMicButton } from './VoiceMicButton';
import { WhatsAppButton } from './WhatsAppButton';
import { CreditsExhaustedBanner } from './SubscriptionPlans';
import { LanguagePicker } from './LanguagePicker';

interface SpecializedModesProps {
  mode: 'romantic' | 'funny';
}

export function SpecializedModes({ mode }: SpecializedModesProps) {
  const { firebaseUser, appLanguage, t, remainingCredits, requireCreditOrOpenPlans, refreshUserData } = useAuth();
  const categories = mode === 'romantic' ? ROMANTIC_CATEGORIES : FUNNY_CATEGORIES;

  const [selectedCategory, setSelectedCategory] = useState(categories[0].id);
  const [context, setContext] = useState('');
  const [language, setLanguage] = useState<LanguageOption>(appLanguage);
  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<
    Array<{ label: string; reply: string; tip: string }>
  >([]);
  const [safetyNote, setSafetyNote] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [savedIdxs, setSavedIdxs] = useState<Record<number, boolean>>({});

  const handleGenerate = async () => {
    if (!firebaseUser) return;
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke 10 free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }

    setError('');
    setLoading(true);
    setSavedIdxs({});
    try {
      const res = await generateModeReplyApi({
        mode,
        category: selectedCategory,
        context,
        language,
      });
      setSuggestions(res.suggestions || []);
      setSafetyNote(res.safetyNote || '');
      setLoading(false);

      const s0 = res.suggestions?.[0]?.reply || '';
      const s1 = res.suggestions?.[1]?.reply || '';
      const s2 = res.suggestions?.[2]?.reply || '';
      void recordGeneration({
        uid: firebaseUser.uid,
        mode,
        situation: selectedCategory,
        language,
        inputText: context.trim() || `${mode === 'romantic' ? 'Romantic Mode' : 'Funny Mode'}: ${selectedCategory}`,
        summary: res.safetyNote,
        replies: {
          romanticReply: mode === 'romantic' ? s0 : '',
          funnyReply: mode === 'funny' ? s0 : s1,
          emotionalReply: s1,
          smartReply: s2,
        },
      })
        .then(() => refreshUserData())
        .catch((err) => console.error('Background save failed:', err));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed.';
      setError(msg);
      void logAppError({ uid: firebaseUser.uid, source: `${mode}Mode`, message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (idx: number, replyText: string) => {
    if (!firebaseUser) return;
    setError('');
    try {
      await saveFavoriteReply({
        uid: firebaseUser.uid,
        category: mode === 'romantic' ? 'Romantic' : 'Funny',
        replyText,
        contextSnippet: selectedCategory,
        language,
      });
      setSavedIdxs((prev) => ({ ...prev, [idx]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save reply right now.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
            mode === 'romantic'
              ? 'bg-[#F472B6]/15 text-[#F472B6]'
              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
          }`}
        >
          {mode === 'romantic' ? <Heart className="w-5 h-5" /> : <Smile className="w-5 h-5" />}
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            {mode === 'romantic' ? t.modes.romanticTitle : t.modes.funnyTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {mode === 'romantic' ? t.modes.romanticSubtitle : t.modes.funnySubtitle}
          </p>
        </div>
      </div>

      <CreditsExhaustedBanner />

      {/* Category Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {categories.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                  : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] hover:border-[#6C4CF1]/50'
              }`}
            >
              <div className="font-display text-sm font-bold">{cat.label}</div>
              <div
                className={`text-xs mt-1 ${
                  active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {cat.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Input & Generate */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4">
        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.modes.detailsLabel}
              </label>
              <VoiceMicButton
                language={language}
                compact
                onTranscript={(spoken) =>
                  setContext((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
            <input
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder={t.modes.detailsPlaceholder}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              {t.modes.languageLabel}
            </label>
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              ariaLabel={t.modes.languageLabel}
            />
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t.modes.selectedLabel} <strong>{selectedCategory}</strong> · {remainingCredits} {t.common.creditsLeft}
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? t.modes.generatingBtn : t.modes.generateBtn}
          </button>
        </div>
      </div>

      {/* Results */}
      {suggestions.length > 0 && (
        <div className="space-y-4">
          {safetyNote && (
            <p className="text-xs text-slate-500 dark:text-slate-400">{safetyNote}</p>
          )}
          <div className="grid md:grid-cols-3 gap-4">
            {suggestions.map((s, idx) => (
              <div
                key={idx}
                className="rw-reply-surface rounded-2xl p-5 flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
                    {s.label}
                  </div>
                  <p className="text-sm text-[#1E1B33] dark:text-slate-100 rw-script-prose mb-3">
                    {s.reply}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 rw-script-prose">{t.modes.tipPrefix} {s.tip}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#26233A] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(s.reply);
                        setCopiedIdx(idx);
                        setTimeout(() => setCopiedIdx(null), 1500);
                      }}
                      className="text-xs font-semibold inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-[#6C4CF1] cursor-pointer"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                        </>
                      )}
                    </button>
                    <WhatsAppButton text={s.reply} compact />
                  </div>
                  <button
                    type="button"
                    disabled={savedIdxs[idx]}
                    onClick={() => handleSave(idx, s.reply)}
                    className="text-xs font-medium inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#F472B6] cursor-pointer"
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${savedIdxs[idx] ? 'fill-[#F472B6] text-[#F472B6]' : ''}`} />
                    {savedIdxs[idx] ? t.common.saved : t.common.save}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
