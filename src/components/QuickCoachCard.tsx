import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  Loader2,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { quickCoachReplyApi } from '../lib/aiClient';
import { logAppError, recordGeneration, saveFavoriteReply } from '../lib/db';
import { LanguageOption } from '../types';
import { VoiceMicButton } from './VoiceMicButton';
import { WhatsAppButton } from './WhatsAppButton';
import { LanguagePicker } from './LanguagePicker';

const RELATIONSHIP_OPTIONS = [
  'Crush',
  'Girlfriend / Boyfriend',
  'Angry Partner',
  'Best Friend',
  'Talking Stage',
  'Family / Colleague',
];

const MOOD_OPTIONS = [
  'Manana / Apology',
  'Flirty / Romantic',
  'Funny / Roasting',
  'Tareef / Compliment',
  'Revive Dry Chat',
  'Calm & Respectful',
];

interface QuickCoachCardProps {
  initialText?: string;
}

export function QuickCoachCard({ initialText = '' }: QuickCoachCardProps) {
  const {
    firebaseUser,
    appLanguage,
    remainingCredits,
    requireCreditOrOpenPlans,
    refreshUserData,
    t,
  } = useAuth();

  const [relationshipType, setRelationshipType] = useState(RELATIONSHIP_OPTIONS[0]);
  const [selectedMood, setSelectedMood] = useState(MOOD_OPTIONS[1]);
  const [message, setMessage] = useState(initialText);
  const [language, setLanguage] = useState<LanguageOption>(appLanguage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hiddenEmotion, setHiddenEmotion] = useState('');
  const [generationMs, setGenerationMs] = useState<number | null>(null);
  const [result, setResult] = useState<{
    sweetCaring: string;
    playfulFunny: string;
    smoothFlirty: string;
    shortDirect: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);

  useEffect(() => {
    if (initialText) setMessage(initialText);
  }, [initialText]);

  const handleGenerate = async () => {
    if (!firebaseUser) return;
    const clean = message.trim();
    if (clean.length < 2) {
      setError('Unka message ya apni situation pehle likhein.');
      return;
    }
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }
    setError('');
    setLoading(true);
    setSavedKeys({});
    setHiddenEmotion('');
    setGenerationMs(null);
    try {
      const res = await quickCoachReplyApi({
        conversationText: clean,
        relationshipType,
        selectedMood,
        language,
      });
      const next = {
        sweetCaring: res.sweetCaring || '',
        playfulFunny: res.playfulFunny || '',
        smoothFlirty: res.smoothFlirty || '',
        shortDirect: res.shortDirect || '',
      };
      setResult(next);
      setHiddenEmotion(res.hiddenEmotion || '');
      setGenerationMs(res.generationMs ?? null);
      setLoading(false);

      void recordGeneration({
        uid: firebaseUser.uid,
        mode: 'generator',
        situation: `${relationshipType} · ${selectedMood}`,
        language,
        inputText: clean.slice(0, 1200),
        summary: res.hiddenEmotion || `${relationshipType} — ${selectedMood}`,
        replies: {
          romanticReply: next.sweetCaring,
          funnyReply: next.playfulFunny,
          emotionalReply: next.shortDirect,
          smartReply: next.smoothFlirty,
        },
      })
        .then(() => refreshUserData())
        .catch((err) => console.error('Quick coach save failed:', err));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Replies generate nahi ho paye. Dobara try karein.';
      setError(msg);
      void logAppError({ uid: firebaseUser.uid, source: 'QuickCoachCard', message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (
    key: string,
    category: 'Romantic' | 'Funny' | 'Emotional' | 'Smart',
    text: string
  ) => {
    if (!firebaseUser) return;
    try {
      await saveFavoriteReply({
        uid: firebaseUser.uid,
        category,
        replyText: text,
        contextSnippet: `${relationshipType} · ${selectedMood}`,
        language,
      });
      setSavedKeys((prev) => ({ ...prev, [key]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reply save nahi ho paya.');
    }
  };

  const cards = result
    ? ([
        {
          key: 'sweetCaring',
          title: '1. Sweet & Caring (प्यार भरा / अपनापन)',
          category: 'Emotional' as const,
          text: result.sweetCaring,
          accent: 'text-rose-600 dark:text-rose-400',
        },
        {
          key: 'playfulFunny',
          title: '2. Playful & Funny (मज़ाकिया / हल्का-फुल्का)',
          category: 'Funny' as const,
          text: result.playfulFunny,
          accent: 'text-amber-600 dark:text-amber-400',
        },
        {
          key: 'smoothFlirty',
          title: '3. Smooth & Flirty / Confident (स्मार्ट और आकर्षक)',
          category: 'Romantic' as const,
          text: result.smoothFlirty,
          accent: 'text-[#6C4CF1] dark:text-[#A78BFA]',
        },
        {
          key: 'shortDirect',
          title: '4. Short & Direct (सीधा और छोटा)',
          category: 'Smart' as const,
          text: result.shortDirect,
          accent: 'text-emerald-700 dark:text-emerald-400',
        },
      ] as const).filter((c) => c.text.trim().length > 0)
    : [];

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Relationship Type
          </div>
          <div className="flex flex-wrap gap-2">
            {RELATIONSHIP_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRelationshipType(opt)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                  relationshipType === opt
                    ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                    : 'bg-[#F6F7FB] dark:bg-[#0F101B] border-slate-200 dark:border-[#262940] text-slate-700 dark:text-slate-200 hover:border-[#6C4CF1]/60'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Goal / Mood
          </div>
          <div className="flex flex-wrap gap-2">
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMood(m)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                  selectedMood === m
                    ? 'bg-pink-600 text-white border-pink-600'
                    : 'bg-[#F6F7FB] dark:bg-[#0F101B] border-slate-200 dark:border-[#262940] text-slate-700 dark:text-slate-200 hover:border-pink-500/60'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Received Message / Situation
              </label>
              <VoiceMicButton
                language={language}
                compact
                onTranscript={(spoken) =>
                  setMessage((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder='Unka message paste karein ya situation likhein (jaise: "Hmm", "Gussa hoon tumse", "Aaj bahut busy thi yaar")'
              className="w-full px-4 py-3 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] text-sm focus:outline-none focus:border-[#6C4CF1]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Language Preference
            </label>
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              ariaLabel="Reply language preference"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-snug">
              Auto-matches input style: English text → casual Indian English, Hindi/Hinglish → natural Roman Hinglish.
            </p>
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
            {relationshipType} · {selectedMood} · {remainingCredits} {t.common.creditsLeft}
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? '4 Replies likh rahe hain...' : 'Generate 4 Replies'}
          </button>
        </div>
      </div>

      {cards.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            {hiddenEmotion ? (
              <span>
                <strong>Emotion / Vibe Read:</strong> {hiddenEmotion}
              </span>
            ) : (
              <span />
            )}
            {generationMs !== null && (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                <Zap className="w-3.5 h-3.5" /> {(generationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {cards.map((card) => (
              <div
                key={card.key}
                className="rw-reply-surface rounded-2xl p-5 flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className={`text-xs font-bold mb-2 ${card.accent}`}>{card.title}</div>
                  <p className="text-sm sm:text-[15px] text-[#1E1B33] dark:text-slate-100 rw-script-prose leading-relaxed">
                    {card.text}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#26233A] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(card.text);
                        setCopiedKey(card.key);
                        setTimeout(() => setCopiedKey(null), 1500);
                      }}
                      className="text-xs font-semibold inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-[#6C4CF1] cursor-pointer"
                    >
                      {copiedKey === card.key ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                        </>
                      )}
                    </button>
                    <WhatsAppButton text={card.text} compact />
                  </div>
                  <button
                    type="button"
                    disabled={savedKeys[card.key]}
                    onClick={() => handleSave(card.key, card.category, card.text)}
                    className="text-xs font-medium inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#F472B6] cursor-pointer"
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        savedKeys[card.key] ? 'fill-[#F472B6] text-[#F472B6]' : ''
                      }`}
                    />
                    {savedKeys[card.key] ? t.common.saved : t.common.save}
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
