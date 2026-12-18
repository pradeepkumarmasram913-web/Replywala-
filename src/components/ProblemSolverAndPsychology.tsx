import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Brain,
  Check,
  Copy,
  HeartHandshake,
  Info,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import { RELATIONSHIP_SITUATIONS } from '../lib/constants';
import { analyzePsychologyApi, solveRelationshipProblemApi } from '../lib/aiClient';
import { logAppError, recordGeneration, saveFavoriteReply } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { LanguageOption } from '../types';
import { VoiceMicButton } from './VoiceMicButton';
import { WhatsAppButton } from './WhatsAppButton';
import { CreditsExhaustedBanner } from './SubscriptionPlans';
import { LanguagePicker } from './LanguagePicker';
import { MindSignalDecoder } from './MindSignalDecoder';

export function RelationshipProblemSolver() {
  const { firebaseUser, appLanguage, t, requireCreditOrOpenPlans, refreshUserData } = useAuth();
  const [selectedSituation, setSelectedSituation] = useState(RELATIONSHIP_SITUATIONS[0]);
  const [details, setDetails] = useState('');
  const [language, setLanguage] = useState<LanguageOption>(appLanguage);
  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [savedIdxs, setSavedIdxs] = useState<Record<number, boolean>>({});
  const [result, setResult] = useState<{
    contextUnderstanding: string;
    possibleExplanations: string[];
    whatToAvoid: string[];
    recommendedApproach: string;
    messageSuggestions: string[];
    healthyNextStep: string;
    disclaimer: string;
  } | null>(null);

  const handleAnalyze = async () => {
    if (!firebaseUser) return;
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke 10 free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }

    setError('');
    setLoading(true);
    setSavedIdxs({});
    try {
      const data = await solveRelationshipProblemApi({
        situation: selectedSituation,
        details,
        language,
      });
      setResult(data);
      setLoading(false);

      void recordGeneration({
        uid: firebaseUser.uid,
        mode: 'problem_solver',
        situation: selectedSituation,
        language,
        inputText: details.trim() || selectedSituation,
        summary: data.contextUnderstanding,
        replies: {
          romanticReply: data.messageSuggestions?.[0] || '',
          funnyReply: '',
          emotionalReply: data.messageSuggestions?.[1] || '',
          smartReply: data.messageSuggestions?.[2] || '',
        },
      })
        .then(() => refreshUserData())
        .catch((err) => console.error('Background save failed:', err));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to analyze situation.';
      setError(msg);
      void logAppError({ uid: firebaseUser.uid, source: 'ProblemSolver', message: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#F472B6]/15 text-[#F472B6] flex items-center justify-center shrink-0">
          <HeartHandshake className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            {t.problemSolver.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t.problemSolver.subtitle}
          </p>
        </div>
      </div>

      <CreditsExhaustedBanner />

      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            {t.problemSolver.chooseLabel}
          </label>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {RELATIONSHIP_SITUATIONS.map((sit) => (
              <button
                key={sit}
                type="button"
                onClick={() => setSelectedSituation(sit)}
                className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  selectedSituation === sit
                    ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                    : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-700 dark:text-slate-200 hover:border-[#6C4CF1]/50'
                }`}
              >
                {sit}
              </button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.problemSolver.detailsLabel}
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
              placeholder={t.problemSolver.detailsPlaceholder}
              className="w-full p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              {t.problemSolver.languageLabel}
            </label>
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              ariaLabel={t.problemSolver.languageLabel}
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
            {t.problemSolver.selectedLabel} <strong>{selectedSituation}</strong>
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={handleAnalyze}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? t.problemSolver.loadingBtn : t.problemSolver.submitBtn}
          </button>
        </div>
      </div>

      {result && (
        <div className="space-y-5">
          <div className="grid md:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
              <h2 className="font-display text-base font-bold mb-2">{t.problemSolver.contextTitle}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {result.contextUnderstanding}
              </p>
              <h3 className="font-display text-sm font-bold mt-5 mb-2">
                {t.problemSolver.explanationsTitle}
              </h3>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                {result.possibleExplanations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
              <h2 className="font-display text-base font-bold mb-2">{t.problemSolver.approachTitle}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {result.recommendedApproach}
              </p>
              <h3 className="font-display text-sm font-bold text-red-600 dark:text-red-400 mt-5 mb-2">
                {t.problemSolver.avoidTitle}
              </h3>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                {result.whatToAvoid.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
            <h2 className="font-display text-base font-bold mb-4">
              {t.problemSolver.suggestionsTitle}
            </h2>
            <div className="grid md:grid-cols-3 gap-4">
              {result.messageSuggestions.map((msg, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl rw-reply-surface flex flex-col justify-between"
                >
                  <p className="text-sm text-[#1E1B33] dark:text-slate-100 rw-script-prose mb-4">
                    {msg}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-[#26233A]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(msg);
                          setCopiedIdx(idx);
                          setTimeout(() => setCopiedIdx(null), 1500);
                        }}
                        className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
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
                      <WhatsAppButton text={msg} compact />
                    </div>
                    <button
                      type="button"
                      disabled={savedIdxs[idx]}
                      onClick={async () => {
                        if (!firebaseUser) return;
                        setError('');
                        try {
                          await saveFavoriteReply({
                            uid: firebaseUser.uid,
                            category: 'Problem Solver',
                            replyText: msg,
                            contextSnippet: selectedSituation,
                            language,
                          });
                          setSavedIdxs((p) => ({ ...p, [idx]: true }));
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Could not save suggestion right now.');
                        }
                      }}
                      className="text-xs font-medium inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${savedIdxs[idx] ? 'fill-[#F472B6] text-[#F472B6]' : ''}`} />
                      {savedIdxs[idx] ? t.common.saved : t.common.save}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#16A34A] mb-1">{t.problemSolver.nextStepTitle}</div>
              <p className="text-sm text-[#24213A] dark:text-slate-100">{result.healthyNextStep}</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-[#151322] border border-slate-200 dark:border-[#26233A] text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#6C4CF1]" />
            <span>{result.disclaimer}</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface PsychologyAnalysisResult {
  directGuidance: string;
  messageTone: string;
  overallVibe: string;
  conversationContext: string;
  emotionalLanguage: string;
  communicationPatterns: string[];
  possibleMisunderstandings: string[];
  interpretationsDisclaimer: string;
  suggestedNextSteps: string[];
  readyToSendReplies: Array<{ label: string; message: string }>;
}

interface PsychologyFollowUpTurn {
  question: string;
  directGuidance: string;
  suggestedNextSteps: string[];
  readyToSendReplies: Array<{ label: string; message: string }>;
}

const PSYCHOLOGY_STARTERS = [
  'Mera dost 1 hafte se na reply kar raha hai na phone utha raha hai, samajh nahi aa raha kya karun.',
  'Mere partner ke replies achanak bahut dry aur short ho gaye hain, kya woh naraz hai?',
  'Woh mera message seen karke chhod dete hain, kya mujhe dobara message karna chahiye?',
  'Mujhe mixed signals mil rahe hain — kabhi bahut pyaar se baat karte hain, kabhi ignore.',
];

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    return true;
  } catch {
    return false;
  }
}

export function ConversationPsychology({ initialText = '' }: { initialText?: string }) {
  const { firebaseUser, appLanguage, t, uiExtras, remainingCredits, requireCreditOrOpenPlans, refreshUserData } = useAuth();
  const [conversationText, setConversationText] = useState(initialText);
  const [showSignalCheck, setShowSignalCheck] = useState(false);
  const [followUpText, setFollowUpText] = useState('');
  const [language, setLanguage] = useState<LanguageOption>(appLanguage);
  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);
  useEffect(() => {
    if (initialText) {
      setConversationText(initialText);
    }
  }, [initialText]);
  const [loading, setLoading] = useState(false);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [analysis, setAnalysis] = useState<PsychologyAnalysisResult | null>(null);
  const [followUpThread, setFollowUpThread] = useState<PsychologyFollowUpTurn[]>([]);

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1500);
    }
  };

  const handleSaveReply = async (key: string, message: string) => {
    if (!firebaseUser || savedKeys[key]) return;
    try {
      await saveFavoriteReply({
        uid: firebaseUser.uid,
        category: 'Smart',
        replyText: message,
        contextSnippet: conversationText.slice(0, 100),
        language,
      });
      setSavedKeys((p) => ({ ...p, [key]: true }));
    } catch (err) {
      console.error('Failed to save reply:', err);
    }
  };

  const handleAnalyze = async (followUpQuestion?: string) => {
    if (!firebaseUser) return;
    const isFollowUp = followUpQuestion !== undefined;
    if (!conversationText.trim()) {
      setError('Paste a chat or describe your situation to get psychology-based help.');
      return;
    }
    if (isFollowUp && !followUpQuestion.trim()) {
      setError('Please enter your follow-up question or update first.');
      return;
    }
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke 10 free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }

    setError('');
    if (isFollowUp) {
      setFollowUpLoading(true);
    } else {
      setLoading(true);
      setSavedKeys({});
      setFollowUpThread([]);
    }

    try {
      const recentContext = [
        analysis?.directGuidance,
        ...followUpThread.slice(-2).map((t) => `Q: ${t.question} -> A: ${t.directGuidance}`),
      ]
        .filter(Boolean)
        .join(' | ');

      const res = await analyzePsychologyApi({
        conversationText,
        language,
        followUpQuestion: followUpQuestion?.trim() || undefined,
        previousSummary: isFollowUp ? recentContext : undefined,
      });

      const normalized: PsychologyAnalysisResult = {
        directGuidance: res.directGuidance || res.conversationContext || '',
        messageTone: res.messageTone || 'Supportive',
        overallVibe: res.overallVibe || 'Uncertain',
        conversationContext: res.conversationContext || '',
        emotionalLanguage: res.emotionalLanguage || '',
        communicationPatterns: Array.isArray(res.communicationPatterns) ? res.communicationPatterns : [],
        possibleMisunderstandings: Array.isArray(res.possibleMisunderstandings) ? res.possibleMisunderstandings : [],
        interpretationsDisclaimer:
          res.interpretationsDisclaimer ||
          'AI insights offer helpful possibilities based on the context you shared, not mind-reading or certainties.',
        suggestedNextSteps: Array.isArray(res.suggestedNextSteps) ? res.suggestedNextSteps : [],
        readyToSendReplies: Array.isArray(res.readyToSendReplies) ? res.readyToSendReplies : [],
      };

      if (isFollowUp) {
        setFollowUpThread((prev) => [
          ...prev,
          {
            question: followUpQuestion.trim(),
            directGuidance: normalized.directGuidance,
            suggestedNextSteps: normalized.suggestedNextSteps,
            readyToSendReplies: normalized.readyToSendReplies,
          },
        ]);
        setFollowUpText('');
        setFollowUpLoading(false);
      } else {
        setAnalysis(normalized);
        setLoading(false);
      }

      void recordGeneration({
        uid: firebaseUser.uid,
        mode: 'psychology',
        situation: `Psychology: ${normalized.overallVibe}`,
        language,
        inputText: isFollowUp
          ? `${conversationText}\n\nFollow-up: ${followUpQuestion.trim()}`
          : conversationText,
        summary: normalized.directGuidance || normalized.conversationContext,
        replies: {
          romanticReply: normalized.readyToSendReplies[0]?.message || '',
          funnyReply: '',
          emotionalReply: normalized.readyToSendReplies[1]?.message || normalized.emotionalLanguage,
          smartReply: normalized.readyToSendReplies[2]?.message || normalized.suggestedNextSteps[0] || '',
        },
      })
        .then(() => refreshUserData())
        .catch((err) => console.error('Background save failed:', err));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Analysis failed. Please try again.';
      setError(msg);
      void logAppError({ uid: firebaseUser.uid, source: 'ConversationPsychology', message: msg });
    } finally {
      setLoading(false);
      setFollowUpLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center shrink-0">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
              {t.psychology.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {t.psychology.subtitle}
            </p>
          </div>
        </div>
        {analysis && (
          <button
            type="button"
            onClick={() => {
              setAnalysis(null);
              setFollowUpThread([]);
              setConversationText('');
              setFollowUpText('');
              setError('');
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#26233A] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#6C4CF1] cursor-pointer"
          >
            New Topic
          </button>
        )}
      </div>

      <CreditsExhaustedBanner />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowSignalCheck((v) => !v)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#151725] border border-slate-200 dark:border-[#262940] hover:border-[#4F46E5] text-sm font-semibold text-[#1E1F2E] dark:text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Brain className="w-4 h-4 text-[#4F46E5]" />
          {showSignalCheck ? 'Hide Yes / No Signal Check' : 'Quick Yes / No Signal Check (Samjhein Kyun Nahi Aa Raha Reply)'}
        </button>
      </div>

      {showSignalCheck && (
        <MindSignalDecoder
          compact
          onDeepAnalyze={(summary) => {
            setConversationText(summary);
            setShowSignalCheck(false);
            setError('');
          }}
        />
      )}

      <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-5 sm:p-6 space-y-4">
        {!analysis && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.psychology.starterLabel}
            </div>
            <div className="flex flex-wrap gap-2">
              {uiExtras.urbanStarters.slice(0, 5).map((starter) => (
                <button
                  key={starter.id}
                  type="button"
                  onClick={() => {
                    setConversationText(starter.text);
                    setError('');
                  }}
                  className="text-left text-xs sm:text-sm px-3.5 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] text-slate-700 dark:text-slate-200 hover:border-[#4F46E5]/60 cursor-pointer"
                >
                  {starter.label} · {starter.text.length > 44 ? `${starter.text.slice(0, 44)}...` : starter.text}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end">
          <VoiceMicButton
            language={language}
            onTranscript={(spoken) =>
              setConversationText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
            }
          />
        </div>

        <textarea
          rows={4}
          value={conversationText}
          onChange={(e) => setConversationText(e.target.value)}
          placeholder={t.psychology.placeholder}
          className="w-full p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] text-base focus:outline-none focus:border-[#4F46E5]"
        />

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div className="sm:max-w-xs w-full">
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              ariaLabel="Psychology guidance language"
            />
          </div>

          <button
            type="button"
            disabled={loading || followUpLoading}
            onClick={() => handleAnalyze()}
            className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
            {loading ? t.psychology.loadingBtn : t.psychology.submitBtn}
          </button>
        </div>
      </div>

      {analysis && (
        <div className="space-y-5">
          {/* Direct Guidance / Solution Card */}
          <div className="rw-reply-surface rounded-2xl p-6 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
                <Sparkles className="w-4 h-4" />
                {t.psychology.solutionTitle}
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Vibe: <strong className="text-[#24213A] dark:text-white">{analysis.overallVibe}</strong> · {analysis.messageTone}
              </span>
            </div>
            <p className="text-sm sm:text-base text-[#1E1B33] dark:text-slate-100 rw-script-prose">
              {analysis.directGuidance}
            </p>
          </div>

          {/* Ready-to-Send Messages */}
          {analysis.readyToSendReplies.length > 0 && (
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
              <h2 className="font-display text-base font-bold mb-4">
                {t.psychology.readyRepliesTitle}
              </h2>
              <div className="grid md:grid-cols-3 gap-4">
                {analysis.readyToSendReplies.map((item, idx) => {
                  const key = `main-${idx}`;
                  return (
                    <div
                      key={key}
                      className="p-4 rounded-xl rw-reply-surface flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA] mb-1.5">
                          {item.label}
                        </div>
                        <p className="text-sm text-[#1E1B33] dark:text-slate-100 rw-script-prose mb-4">
                          {item.message}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-[#26233A]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopy(key, item.message)}
                            className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === key ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                              </>
                            )}
                          </button>
                          <WhatsAppButton text={item.message} compact />
                        </div>
                        <button
                          type="button"
                          disabled={savedKeys[key]}
                          onClick={() => handleSaveReply(key, item.message)}
                          className="text-xs font-medium inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${savedKeys[key] ? 'fill-[#F472B6] text-[#F472B6]' : ''}`} />
                          {savedKeys[key] ? t.common.saved : t.common.save}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
              <h2 className="font-display text-base font-bold mb-3">What Might Be Happening</h2>
              {(analysis.conversationContext || analysis.emotionalLanguage) && (
                <p className="text-xs text-slate-600 dark:text-slate-300 mb-3 leading-relaxed">
                  {analysis.conversationContext} {analysis.emotionalLanguage}
                </p>
              )}
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                {analysis.communicationPatterns.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
              <h2 className="font-display text-base font-bold mb-3">What to Avoid &amp; Possible Misunderstandings</h2>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                {analysis.possibleMisunderstandings.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          </div>

          {analysis.suggestedNextSteps.length > 0 && (
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
              <h2 className="font-display text-base font-bold mb-3">Healthy Next Steps</h2>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                {analysis.suggestedNextSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Persistent Multi-Turn Conversation Thread */}
          {followUpThread.length > 0 && (
            <div className="space-y-4">
              {followUpThread.map((turn, turnIdx) => (
                <div
                  key={turnIdx}
                  className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-4"
                >
                  <div className="p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/70 dark:border-[#2B2742]">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                      You asked
                    </div>
                    <p className="text-sm text-[#24213A] dark:text-slate-100">{turn.question}</p>
                  </div>

                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
                      <Sparkles className="w-3.5 h-3.5" />
                      ReplyWala Solution
                    </div>
                    <p className="text-sm text-[#24213A] dark:text-slate-100 leading-relaxed">
                      {turn.directGuidance}
                    </p>
                  </div>

                  {turn.readyToSendReplies.length > 0 && (
                    <div className="grid md:grid-cols-3 gap-3">
                      {turn.readyToSendReplies.map((item, rIdx) => {
                        const key = `turn-${turnIdx}-${rIdx}`;
                        return (
                          <div
                            key={key}
                            className="p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] flex flex-col justify-between"
                          >
                            <div>
                              <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA] mb-1">
                                {item.label}
                              </div>
                              <p className="text-xs sm:text-sm text-[#24213A] dark:text-slate-100 leading-relaxed mb-3">
                                {item.message}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-[#26233A]">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(key, item.message)}
                                  className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedKey === key ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                                    </>
                                  )}
                                </button>
                                <WhatsAppButton text={item.message} compact />
                              </div>
                              <button
                                type="button"
                                disabled={savedKeys[key]}
                                onClick={() => handleSaveReply(key, item.message)}
                                className="text-xs font-medium inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                <Bookmark className={`w-3.5 h-3.5 ${savedKeys[key] ? 'fill-[#F472B6] text-[#F472B6]' : ''}`} />
                                {savedKeys[key] ? t.common.saved : t.common.save}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {turn.suggestedNextSteps.length > 0 && (
                    <ul className="space-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                      {turn.suggestedNextSteps.map((step, sIdx) => (
                        <li key={sIdx}>{step}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Interactive Follow-Up */}
          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.psychology.followUpLabel}
              </div>
              <VoiceMicButton
                language={language}
                compact
                onTranscript={(spoken) =>
                  setFollowUpText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={followUpText}
                onChange={(e) => setFollowUpText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !loading && !followUpLoading) {
                    e.preventDefault();
                    handleAnalyze(followUpText);
                  }
                }}
                placeholder="e.g., Agar woh message seen karke bhi reply na kare toh kya karun?"
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
              />
              <button
                type="button"
                disabled={loading || followUpLoading || !followUpText.trim()}
                onClick={() => handleAnalyze(followUpText)}
                className="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl bg-[#24213A] dark:bg-[#6C4CF1] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {followUpLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                {followUpLoading ? 'Replying...' : t.psychology.followUpBtn}
              </button>
            </div>
          </div>

          {/* Calm Perspective Footer Note */}
          <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-[#151322] border border-slate-200 dark:border-[#26233A] text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#6C4CF1]" />
            <span>{analysis.interpretationsDisclaimer}</span>
          </div>
        </div>
      )}
    </div>
  );
}
