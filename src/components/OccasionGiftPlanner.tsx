import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Cake,
  CalendarHeart,
  Check,
  Copy,
  Gift,
  HeartHandshake,
  Info,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { occasionPlannerApi } from '../lib/aiClient';
import { logAppError, recordGeneration } from '../lib/db';
import { copyReplySafe } from '../lib/socialIntegration';
import { LanguageOption } from '../types';
import { VoiceMicButton } from './VoiceMicButton';
import { WhatsAppButton } from './WhatsAppButton';
import { CreditsExhaustedBanner } from './SubscriptionPlans';
import { LanguagePicker } from './LanguagePicker';

type PlannerMode = 'gift' | 'occasion' | 'date';

const RECIPIENTS = ['Girlfriend', 'Boyfriend', 'Wife', 'Husband', 'Crush', 'Friend'];

const GIFT_OCCASIONS = [
  'Birthday',
  'Anniversary',
  'First Meeting Day',
  "Valentine's Day",
  'Just Because Surprise',
  'Apology / Make-Up Gift',
];

const SPECIAL_OCCASIONS = [
  "Girlfriend's Birthday",
  "Boyfriend's Birthday",
  "Wife's Birthday",
  "Husband's Birthday",
  'Wedding Anniversary',
  'Relationship Anniversary',
  'First Meeting Anniversary',
  "Valentine's Day",
  'Special Surprise',
];

const DATE_EXPERIENCES = [
  'Romantic Date',
  'Low-Budget Romantic Experience',
  'Picnic Surprise',
  'Weekend Outing',
  'Birthday Celebration',
  'Anniversary Surprise',
];

const BUDGET_OPTIONS = [
  'Under ₹500',
  '₹500 - ₹1,500',
  '₹1,500 - ₹4,000',
  '₹4,000 - ₹10,000',
  'Flexible / Custom',
];

interface GiftIdea {
  name: string;
  whyItSuits: string;
  approxBudget: string;
  personalizationIdea: string;
  accompanyingMessage: string;
}

interface GiftPlanResult {
  plannerMode: 'gift';
  summary: string;
  considerations: string[];
  giftIdeas: GiftIdea[];
  disclaimer: string;
}

interface OccasionPlanResult {
  plannerMode: 'occasion';
  heartTouchingWish: string;
  romanticMessage: string;
  funnyWish: string;
  longEmotionalLetter: string;
  instagramCaption: string;
  whatsappStatus: string;
  surpriseIdeas: string[];
  giftSuggestions: Array<{ name: string; approxBudget: string; note: string }>;
}

interface DatePlanResult {
  plannerMode: 'date';
  planTitle: string;
  vibeSummary: string;
  activities: string[];
  estimatedCosts: string[];
  giftIdeas: string[];
  invitationMessage: string;
  comfortNote: string;
}

export function OccasionGiftPlanner() {
  const { firebaseUser, appLanguage, remainingCredits, requireCreditOrOpenPlans, refreshUserData, t } = useAuth();
  const [plannerMode, setPlannerMode] = useState<PlannerMode>('gift');
  const [recipient, setRecipient] = useState(RECIPIENTS[0]);
  const [occasion, setOccasion] = useState(GIFT_OCCASIONS[0]);
  const [interests, setInterests] = useState('');
  const [budget, setBudget] = useState(BUDGET_OPTIONS[1]);
  const [duration, setDuration] = useState('');
  const [location, setLocation] = useState('');
  const [availableTime, setAvailableTime] = useState('3-4 hours (Evening)');
  const [details, setDetails] = useState('');
  const [language, setLanguage] = useState<LanguageOption>(appLanguage);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [giftResult, setGiftResult] = useState<GiftPlanResult | null>(null);
  const [occasionResult, setOccasionResult] = useState<OccasionPlanResult | null>(null);
  const [dateResult, setDateResult] = useState<DatePlanResult | null>(null);

  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);

  const handleModeChange = (next: PlannerMode) => {
    setPlannerMode(next);
    setError('');
    if (next === 'gift') setOccasion(GIFT_OCCASIONS[0]);
    if (next === 'occasion') setOccasion(SPECIAL_OCCASIONS[0]);
    if (next === 'date') setOccasion(DATE_EXPERIENCES[0]);
  };

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyReplySafe(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    }
  };

  const handleGenerate = async () => {
    if (!firebaseUser) return;
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke 10 free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await occasionPlannerApi({
        plannerMode,
        recipient,
        occasion,
        interests,
        budget,
        duration,
        location,
        availableTime,
        details,
        language,
      });

      if (plannerMode === 'gift') {
        const typed = res as unknown as GiftPlanResult;
        setGiftResult(typed);
        void recordGeneration({
          uid: firebaseUser.uid,
          mode: 'planner',
          situation: `Gift: ${recipient} · ${occasion}`,
          language,
          inputText: `${recipient} | ${occasion} | ${budget} | ${interests || details}`,
          summary: typed.summary,
          replies: {
            romanticReply: typed.giftIdeas?.[0]?.accompanyingMessage || '',
            funnyReply: '',
            emotionalReply: typed.giftIdeas?.[1]?.accompanyingMessage || '',
            smartReply: typed.giftIdeas?.[0]?.name || '',
          },
        })
          .then(() => refreshUserData())
          .catch(() => {});
      } else if (plannerMode === 'occasion') {
        const typed = res as unknown as OccasionPlanResult;
        setOccasionResult(typed);
        void recordGeneration({
          uid: firebaseUser.uid,
          mode: 'planner',
          situation: `Occasion: ${occasion}`,
          language,
          inputText: `${recipient} | ${occasion} | ${details}`,
          summary: typed.heartTouchingWish,
          replies: {
            romanticReply: typed.romanticMessage || '',
            funnyReply: typed.funnyWish || '',
            emotionalReply: typed.heartTouchingWish || '',
            smartReply: typed.whatsappStatus || '',
          },
        })
          .then(() => refreshUserData())
          .catch(() => {});
      } else {
        const typed = res as unknown as DatePlanResult;
        setDateResult(typed);
        void recordGeneration({
          uid: firebaseUser.uid,
          mode: 'planner',
          situation: `Date Plan: ${occasion}`,
          language,
          inputText: `${occasion} | ${budget} | ${location}`,
          summary: typed.planTitle,
          replies: {
            romanticReply: typed.invitationMessage || '',
            funnyReply: '',
            emotionalReply: typed.vibeSummary || '',
            smartReply: typed.planTitle || '',
          },
        })
          .then(() => refreshUserData())
          .catch(() => {});
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate plan.';
      setError(msg);
      void logAppError({ uid: firebaseUser.uid, source: 'OccasionGiftPlanner', message: msg });
    } finally {
      setLoading(false);
    }
  };

  const occasionList =
    plannerMode === 'gift'
      ? GIFT_OCCASIONS
      : plannerMode === 'occasion'
      ? SPECIAL_OCCASIONS
      : DATE_EXPERIENCES;

  const headingTitle =
    appLanguage === 'Hindi'
      ? 'गिफ्ट, बर्थडे, एनिवर्सरी और डेट प्लानर'
      : appLanguage === 'English'
      ? 'Gift, Birthday, Anniversary & Date Planner'
      : 'Gift, Birthday, Anniversary & Date Planner';

  const headingSub =
    appLanguage === 'Hindi'
      ? 'सच्चे भावनात्मक संदेश, 5 व्यक्तिगत गिफ्ट आइडिया और प्रैक्टिकल डेट व पिकनिक प्लान बनाएं।'
      : appLanguage === 'English'
      ? 'Personalized gift ideas, heartfelt wishes & letters, Instagram/WhatsApp captions, and realistic date or picnic plans.'
      : '5 thoughtful gift ideas, heart-touching birthday/anniversary wishes, IG/WA captions aur budget-friendly date/picnic plan banayein.';

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#F472B6]/15 text-[#F472B6] flex items-center justify-center shrink-0">
          <Gift className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            {headingTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{headingSub}</p>
        </div>
      </div>

      <CreditsExhaustedBanner />

      {/* Mode Switch Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl">
        {[
          {
            id: 'gift' as PlannerMode,
            label:
              appLanguage === 'Hindi'
                ? 'गिफ्ट आइडियाज़'
                : appLanguage === 'English'
                ? 'Gift Intelligence'
                : 'Gift Intelligence 🎁',
            icon: <Gift className="w-4 h-4" />,
          },
          {
            id: 'occasion' as PlannerMode,
            label:
              appLanguage === 'Hindi'
                ? 'बर्थडे व एनिवर्सरी'
                : appLanguage === 'English'
                ? 'Birthday & Anniversary'
                : 'Birthday & Anniversary 🎂',
            icon: <Cake className="w-4 h-4" />,
          },
          {
            id: 'date' as PlannerMode,
            label:
              appLanguage === 'Hindi'
                ? 'डेट व पिकनिक प्लानर'
                : appLanguage === 'English'
                ? 'Date & Picnic Planner'
                : 'Date & Picnic Planner 🌹',
            icon: <CalendarHeart className="w-4 h-4" />,
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleModeChange(item.id)}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              plannerMode === item.id
                ? 'bg-[#6C4CF1] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-[#F8F7FF] dark:hover:bg-[#1E1B30]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Planner Form */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {plannerMode !== 'date' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {appLanguage === 'Hindi' ? 'किसके लिए?' : appLanguage === 'English' ? 'For Whom' : 'Kiske Liye?'}
              </label>
              <select
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
              >
                {RECIPIENTS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {plannerMode === 'date'
                ? 'Experience Type'
                : appLanguage === 'Hindi'
                ? 'अवसर'
                : 'Occasion'}
            </label>
            <select
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
            >
              {occasionList.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Budget (INR)
            </label>
            <select
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
            >
              {BUDGET_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.modes.languageLabel}
            </label>
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              ariaLabel={t.modes.languageLabel}
            />
          </div>
        </div>

        {(plannerMode === 'gift' || plannerMode === 'date') && (
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {plannerMode === 'gift' ? 'Their Interests / Hobbies' : 'Interests & Comfort Vibe'}
              </label>
              <input
                type="text"
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                placeholder="e.g., Chai, books, photography, skincare, music"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {plannerMode === 'gift' ? 'Relationship Duration' : 'Available Time'}
              </label>
              {plannerMode === 'gift' ? (
                <input
                  type="text"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="e.g., 6 months, 2 years, newly talking"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                />
              ) : (
                <input
                  type="text"
                  value={availableTime}
                  onChange={(e) => setAvailableTime(e.target.value)}
                  placeholder="e.g., 3-4 hours evening"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                City / Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Pune, Delhi, Home Terrace, Park"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
              />
            </div>
          </div>
        )}

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              {appLanguage === 'Hindi'
                ? 'खास यादें, पसंद या विवरण जोड़ें (वैकल्पिक)'
                : appLanguage === 'English'
                ? 'Personal Preferences, Memories or Notes (Optional)'
                : 'Unki Pasand, Memories ya Special Detail Likhein (Optional)'}
            </label>
            <VoiceMicButton
              language={language}
              compact
              onTranscript={(spoken) =>
                setDetails((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
          </div>
          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={
              plannerMode === 'gift'
                ? 'e.g., Woh zyada flashy cheezein pasand nahi karte, handwritten notes aur practical items achhe lagte hain...'
                : plannerMode === 'occasion'
                ? 'e.g., Unka naam Riya hai, humari 1st anniversary hai aur unhe quiet coffee dates pasand hain...'
                : 'e.g., Crowd kam chahiye, sunset ya aesthetic cafe vibe achhi lagti hai...'
            }
            className="w-full p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
          />
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {remainingCredits} {t.common.creditsLeft}
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading
              ? 'Generating Plan...'
              : plannerMode === 'gift'
              ? 'Generate 5 Gift Ideas'
              : plannerMode === 'occasion'
              ? 'Generate Wishes, Letter & Ideas'
              : 'Generate Date / Picnic Plan'}
          </button>
        </div>
      </div>

      {/* GIFT RESULTS */}
      {plannerMode === 'gift' && giftResult && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-3">
            <div className="font-display text-base font-bold text-[#24213A] dark:text-white">
              Gift Strategy Summary
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {giftResult.summary}
            </p>
            {Array.isArray(giftResult.considerations) && giftResult.considerations.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                {giftResult.considerations.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {(giftResult.giftIdeas || []).map((gift, idx) => {
              const key = `gift-${idx}`;
              return (
                <div
                  key={key}
                  className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                        {idx + 1}. {gift.name}
                      </h3>
                      <span className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA] shrink-0">
                        {gift.approxBudget}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong>Why it suits:</strong> {gift.whyItSuits}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong>Personalization:</strong> {gift.personalizationIdea}
                    </p>
                    <div className="p-3 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/70 dark:border-[#2B2742] text-xs sm:text-sm text-[#24213A] dark:text-slate-100">
                      <div className="text-[11px] font-semibold text-[#6C4CF1] mb-1">
                        Gift Note / Message
                      </div>
                      {gift.accompanyingMessage}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#26233A]">
                    <button
                      type="button"
                      onClick={() => handleCopy(key, gift.accompanyingMessage)}
                      className="text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === key ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy Note
                        </>
                      )}
                    </button>
                    <WhatsAppButton text={gift.accompanyingMessage} compact />
                  </div>
                </div>
              );
            })}
          </div>

          {giftResult.disclaimer && (
            <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-[#151322] border border-slate-200 dark:border-[#26233A] text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#6C4CF1]" />
              <span>{giftResult.disclaimer}</span>
            </div>
          )}
        </div>
      )}

      {/* OCCASION RESULTS */}
      {plannerMode === 'occasion' && occasionResult && (
        <div className="space-y-5">
          <div className="grid md:grid-cols-2 gap-4">
            {[
              { key: 'heart', title: '1. Heart-Touching Wish', text: occasionResult.heartTouchingWish },
              { key: 'romantic', title: '2. Romantic Message ❤️', text: occasionResult.romanticMessage },
              { key: 'funny', title: '3. Funny Wish 😂', text: occasionResult.funnyWish },
              { key: 'ig', title: '5. Instagram Caption', text: occasionResult.instagramCaption },
              { key: 'wa', title: '6. WhatsApp Status', text: occasionResult.whatsappStatus },
            ].map((card) => (
              <div
                key={card.key}
                className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA] mb-1.5">
                    {card.title}
                  </div>
                  <p className="text-sm text-[#24213A] dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                    {card.text}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#26233A]">
                  <button
                    type="button"
                    onClick={() => handleCopy(card.key, card.text)}
                    className="text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
              </div>
            ))}
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-3">
            <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
              4. Long Emotional Letter
            </div>
            <p className="text-sm text-[#24213A] dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
              {occasionResult.longEmotionalLetter}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#26233A]">
              <button
                type="button"
                onClick={() => handleCopy('letter', occasionResult.longEmotionalLetter)}
                className="text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'letter' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Letter
                  </>
                )}
              </button>
              <WhatsAppButton text={occasionResult.longEmotionalLetter} compact />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-2.5">
              <div className="font-display text-sm font-bold text-[#24213A] dark:text-white">
                7. Surprise Ideas
              </div>
              <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
                {(occasionResult.surpriseIdeas || []).map((idea, i) => (
                  <li key={i}>{idea}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-2.5">
              <div className="font-display text-sm font-bold text-[#24213A] dark:text-white">
                8. Personalized Gift Suggestions
              </div>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                {(occasionResult.giftSuggestions || []).map((g, i) => (
                  <li key={i} className="p-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A]">
                    <div className="font-semibold text-[#24213A] dark:text-white">
                      {g.name} · <span className="text-[#6C4CF1]">{g.approxBudget}</span>
                    </div>
                    <div className="text-xs mt-0.5">{g.note}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* DATE / PICNIC PLAN RESULTS */}
      {plannerMode === 'date' && dateResult && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#171525] border-2 border-[#6C4CF1]/25 rounded-2xl p-6 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
              <HeartHandshake className="w-4 h-4" />
              {dateResult.planTitle}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {dateResult.vibeSummary}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-2.5">
              <div className="font-display text-sm font-bold text-[#24213A] dark:text-white">
                Activities &amp; Flow
              </div>
              <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
                {(dateResult.activities || []).map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-3">
              <div>
                <div className="font-display text-sm font-bold text-[#24213A] dark:text-white mb-2">
                  Estimated Costs
                </div>
                <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-slate-300 space-y-1">
                  {(dateResult.estimatedCosts || []).map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-display text-sm font-bold text-[#24213A] dark:text-white mb-1.5">
                  Thoughtful Small Additions
                </div>
                <ul className="list-disc pl-5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1">
                  {(dateResult.giftIdeas || []).map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-3">
            <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
              Ready Invitation Message
            </div>
            <p className="text-sm sm:text-base text-[#24213A] dark:text-slate-100 leading-relaxed">
              {dateResult.invitationMessage}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#26233A]">
              <button
                type="button"
                onClick={() => handleCopy('invite', dateResult.invitationMessage)}
                className="text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'invite' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Invite
                  </>
                )}
              </button>
              <WhatsAppButton text={dateResult.invitationMessage} compact />
            </div>
          </div>

          {dateResult.comfortNote && (
            <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-[#151322] border border-slate-200 dark:border-[#26233A] text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#6C4CF1]" />
              <span>{dateResult.comfortNote}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
