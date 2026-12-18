import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Brain,
  Check,
  Clock,
  Copy,
  Eye,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  ShieldBan,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { REPLY_SITUATIONS } from '../lib/constants';
import { generateRepliesApi, practiceReplyApi } from '../lib/aiClient';
import { logAppError, recordGeneration, saveFavoriteReply } from '../lib/db';
import {
  BOND_OPTIONS,
  GOAL_OPTIONS,
  loadPersonPlaybooks,
  PersonPlaybook,
  savePersonPlaybooks,
  TEXTING_STYLE_OPTIONS,
} from '../lib/personPlaybooks';
import { AppView, GeneratedRepliesPayload, LanguageOption, SavedCategory } from '../types';
import { LANGUAGE_CHOICES, PLATFORM_VIBE_OPTIONS } from '../lib/i18n';
import { VoiceMicButton } from './VoiceMicButton';
import { WhatsAppButton } from './WhatsAppButton';
import { SocialConnectButton } from './SocialConnectModal';
import { CreditsExhaustedBanner } from './SubscriptionPlans';
import { LanguagePicker } from './LanguagePicker';

interface ReplyGeneratorProps {
  initialText?: string;
  onNavigate: (view: AppView) => void;
}

interface ExtendedReplyResult extends GeneratedRepliesPayload {
  contextSummary?: string;
  psychologyRead?: {
    emotionalState: string;
    confidenceLevel?: string;
    hiddenSubtext: string;
    replyStrategy: string;
  };
  timingAdvice?: {
    waitTime: string;
    reason: string;
  };
  avoidSaying?: string;
  whenToUse?: {
    romantic: string;
    funny: string;
    emotional: string;
    smart: string;
  };
  emojiRecommendation?: {
    emojis: string;
    reason: string;
  };
  nextMoveIf?: Array<{
    scenario: string;
    reactionHint: string;
    readyFollowUp: string;
  }>;
}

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
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
}

export function ReplyGenerator({ initialText = '', onNavigate }: ReplyGeneratorProps) {
  const { firebaseUser, appLanguage, t, uiExtras, remainingCredits, requireCreditOrOpenPlans, refreshUserData } = useAuth();
  const [conversationText, setConversationText] = useState(initialText);
  const [lastSender, setLastSender] = useState<'Them' | 'Me' | 'Both'>('Them');
  const [situation, setSituation] = useState(REPLY_SITUATIONS[0]);
  const [platformVibe, setPlatformVibe] = useState<string>(PLATFORM_VIBE_OPTIONS[0]);
  const [toneFocus, setToneFocus] = useState('Balanced');
  const [language, setLanguage] = useState<LanguageOption>(appLanguage);

  // Calibration controls that beat generic AI prompts
  const [replyLength, setReplyLength] = useState<'Crisp' | 'Natural' | 'Expressive'>('Natural');
  const [emojiStyle, setEmojiStyle] = useState<'None' | 'Light' | 'Expressive'>('Light');
  const [voiceStyle, setVoiceStyle] = useState<string>('Chill & Casual');

  // Person Playbook memory & optional advanced tuning
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const [playbooks, setPlaybooks] = useState<PersonPlaybook[]>([]);
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string>('');
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [personName, setPersonName] = useState('');
  const [personBond, setPersonBond] = useState(BOND_OPTIONS[0]);
  const [personStyle, setPersonStyle] = useState(TEXTING_STYLE_OPTIONS[0]);
  const [personGoal, setPersonGoal] = useState(GOAL_OPTIONS[0]);
  const [personNotes, setPersonNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ExtendedReplyResult | null>(null);
  const [previewCardKey, setPreviewCardKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [practiceDraft, setPracticeDraft] = useState('');
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceResult, setPracticeResult] = useState<{
    toneImpression: string;
    clarityScore: string;
    coachingFeedback: string;
    polishedVersion: string;
    possibleReactions: Array<{ scenario: string; sampleResponse: string }>;
  } | null>(null);

  useEffect(() => {
    if (initialText) setConversationText(initialText);
  }, [initialText]);

  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);

  useEffect(() => {
    if (!firebaseUser) return;
    setPlaybooks(loadPersonPlaybooks(firebaseUser.uid));
  }, [firebaseUser]);

  const activePlaybook = playbooks.find((p) => p.id === selectedPlaybookId) || null;

  const handleSavePerson = () => {
    if (!firebaseUser) return;
    if (!personName.trim()) {
      setError('Enter a name or nickname for this Person Playbook.');
      return;
    }
    const created: PersonPlaybook = {
      id: `pb_${Date.now()}`,
      name: personName.trim().slice(0, 40),
      bond: personBond,
      textingStyle: personStyle,
      goal: personGoal,
      notes: personNotes.trim().slice(0, 240),
      updatedAt: Date.now(),
    };
    const next = [created, ...playbooks].slice(0, 20);
    setPlaybooks(next);
    savePersonPlaybooks(firebaseUser.uid, next);
    setSelectedPlaybookId(created.id);
    setPersonName('');
    setPersonNotes('');
    setShowAddPerson(false);
    setError('');
  };

  const handleDeletePerson = (id: string) => {
    if (!firebaseUser) return;
    const next = playbooks.filter((p) => p.id !== id);
    setPlaybooks(next);
    savePersonPlaybooks(firebaseUser.uid, next);
    if (selectedPlaybookId === id) setSelectedPlaybookId('');
  };

  const runGeneration = async (refineInstruction?: string) => {
    if (!firebaseUser) return;
    if (!conversationText.trim()) {
      setError('Please enter or paste a conversation first.');
      return;
    }
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke 10 free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }

    setError('');
    setLoading(true);
    setSavedKeys({});
    setPreviewCardKey(null);
    try {
      const data = await generateRepliesApi({
        conversationText,
        lastSender,
        situation,
        toneFocus,
        language,
        platformVibe,
        replyLength,
        emojiStyle,
        voiceStyle,
        personProfile: activePlaybook
          ? {
              name: activePlaybook.name,
              bond: activePlaybook.bond,
              textingStyle: activePlaybook.textingStyle,
              goal: activePlaybook.goal,
              notes: activePlaybook.notes,
            }
          : undefined,
        refineInstruction,
        existingReplies: result
          ? {
              romanticReply: result.romanticReply,
              funnyReply: result.funnyReply,
              emotionalReply: result.emotionalReply,
              smartReply: result.smartReply,
            }
          : undefined,
      });

      setResult(data);
      setLoading(false);

      void recordGeneration({
        uid: firebaseUser.uid,
        mode: 'generator',
        lastSender,
        situation: activePlaybook ? `${situation} (${activePlaybook.name})` : situation,
        language,
        inputText: conversationText,
        summary: data.psychologyRead?.hiddenSubtext || data.contextSummary,
        replies: data,
      })
        .then(() => refreshUserData())
        .catch((err) => {
          console.error('Background save failed:', err);
        });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate replies.';
      setError(msg);
      void logAppError({
        uid: firebaseUser.uid,
        source: 'ReplyGenerator',
        message: msg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    }
  };

  const handleSave = async (key: string, category: SavedCategory, replyText: string) => {
    if (!firebaseUser) return;
    try {
      await saveFavoriteReply({
        uid: firebaseUser.uid,
        category,
        replyText,
        contextSnippet: conversationText.slice(0, 120),
        language,
      });
      setSavedKeys((prev) => ({ ...prev, [key]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save reply.');
    }
  };

  const runPractice = async (draftText?: string) => {
    const draftToTest = (draftText ?? practiceDraft).trim();
    if (!firebaseUser) return;
    if (!conversationText.trim() || !draftToTest) {
      setError('Enter both a conversation and a draft reply to rehearse.');
      return;
    }
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke 10 free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }
    if (draftText !== undefined) setPracticeDraft(draftText);
    setError('');
    setPracticeLoading(true);
    try {
      const res = await practiceReplyApi({
        conversationText,
        draftReply: draftToTest,
        language,
      });
      setPracticeResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to rehearse reply.';
      setError(msg);
    } finally {
      setPracticeLoading(false);
    }
  };

  const replyCards: Array<{
    key: keyof GeneratedRepliesPayload;
    whenKey: 'romantic' | 'funny' | 'emotional' | 'smart';
    title: string;
    category: SavedCategory;
    subtitle: string;
  }> = [
    { key: 'romanticReply', whenKey: 'romantic', title: uiExtras.toneLabels.romantic.title, category: 'Romantic', subtitle: uiExtras.toneLabels.romantic.subtitle },
    { key: 'funnyReply', whenKey: 'funny', title: uiExtras.toneLabels.funny.title, category: 'Funny', subtitle: uiExtras.toneLabels.funny.subtitle },
    { key: 'emotionalReply', whenKey: 'emotional', title: uiExtras.toneLabels.emotional.title, category: 'Emotional', subtitle: uiExtras.toneLabels.emotional.subtitle },
    { key: 'smartReply', whenKey: 'smart', title: uiExtras.toneLabels.smart.title, category: 'Smart', subtitle: uiExtras.toneLabels.smart.subtitle },
  ];
  const activeLanguageLabel = LANGUAGE_CHOICES.find((c) => c.value === language)?.nativeLabel || language;

  const lastIncomingSnippet =
    conversationText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(-1)[0] || conversationText.trim();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            {t.studio.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t.studio.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <SocialConnectButton
            onNavigate={onNavigate}
            onImportChatText={(chatText) => {
              setConversationText(chatText);
              setError('');
            }}
          />
          <button
            type="button"
            onClick={() => onNavigate('screenshot')}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#26233A] bg-white dark:bg-[#171525] text-xs font-medium inline-flex items-center gap-2 hover:border-[#6C4CF1] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ImageIcon className="w-4 h-4 text-[#6C4CF1]" />
            {t.studio.uploadScreenshot}
          </button>
        </div>
      </div>

      <CreditsExhaustedBanner />

      {/* Simple Core Input Card */}
      <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.studio.openersTitle}
          </div>
          <div className="flex flex-wrap gap-2">
            {uiExtras.urbanStarters.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setConversationText(preset.text);
                  setSituation(preset.situation);
                  setLastSender(preset.lastSender);
                  setPlatformVibe(preset.platform);
                  setError('');
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] hover:border-[#4F46E5] text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t.studio.conversationLabel}
            </label>
            <VoiceMicButton
              language={language}
              compact
              onTranscript={(spoken) =>
                setConversationText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
          </div>
          <textarea
            rows={4}
            value={conversationText}
            onChange={(e) => setConversationText(e.target.value)}
            placeholder={t.studio.conversationPlaceholder}
            className="w-full p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] text-base focus:outline-none focus:border-[#4F46E5] resize-y"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.studio.situationLabel}
            </label>
            <select
              value={situation}
              onChange={(e) => setSituation(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] text-sm sm:text-base focus:outline-none focus:border-[#4F46E5]"
            >
              {REPLY_SITUATIONS.map((sit) => (
                <option key={sit} value={sit}>
                  {sit}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.studio.replyLangLabel}
            </label>
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              ariaLabel={t.studio.replyLangLabel}
            />
          </div>
        </div>

        {/* Optional Style & Person Controls Toggle */}
        <div className="pt-1 border-t border-slate-100 dark:border-[#262940]">
          <button
            type="button"
            onClick={() => setShowAdvancedOptions((v) => !v)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] hover:border-[#4F46E5] text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#4F46E5]" />
            <span>
              {showAdvancedOptions
                ? 'Hide Style & Person Options'
                : `Customize Style & Person (Optional · ${platformVibe}, ${replyLength}${activePlaybook ? `, ${activePlaybook.name}` : ''})`}
            </span>
          </button>
        </div>

        {showAdvancedOptions && (
          <div className="space-y-5 pt-2">
            {/* Person Playbook Bar */}
            <div className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200/80 dark:border-[#262940] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#4F46E5] dark:text-[#A5B4FC]">
                    <UserCheck className="w-4 h-4" />
                    {t.studio.personTitle}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.studio.personSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddPerson((v) => !v)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#151725] border border-slate-200 dark:border-[#262940] hover:border-[#4F46E5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {showAddPerson ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-[#4F46E5]" />}
                  {showAddPerson ? t.studio.close : t.studio.addPerson}
                </button>
              </div>

              {playbooks.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPlaybookId('')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      selectedPlaybookId === ''
                        ? 'bg-[#4F46E5] text-white'
                        : 'bg-white dark:bg-[#151725] text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-[#262940]'
                    }`}
                  >
                    General / No Preset
                  </button>
                  {playbooks.map((pb) => (
                    <div key={pb.id} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedPlaybookId(pb.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          selectedPlaybookId === pb.id
                            ? 'bg-[#4F46E5] text-white'
                            : 'bg-white dark:bg-[#151725] text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-[#262940]'
                        }`}
                      >
                        {pb.name} · {pb.bond}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePerson(pb.id)}
                        aria-label={`Remove ${pb.name}`}
                        className="p-1.5 text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {activePlaybook && (
                <div className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200/60 dark:border-[#262940] flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    Active: <strong className="text-[#1E1F2E] dark:text-white">{activePlaybook.name}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Style: {activePlaybook.textingStyle}</span>
                  <span aria-hidden="true">·</span>
                  <span>Goal: {activePlaybook.goal}</span>
                </div>
              )}

              {showAddPerson && (
                <div className="pt-3 border-t border-slate-200/60 dark:border-[#262940] grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    placeholder="Name / Nickname (e.g., Riya)"
                    className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#151725] border border-slate-200 dark:border-[#262940] text-xs focus:outline-none focus:border-[#4F46E5]"
                  />
                  <select
                    value={personBond}
                    onChange={(e) => setPersonBond(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#151725] border border-slate-200 dark:border-[#262940] text-xs focus:outline-none focus:border-[#4F46E5]"
                  >
                    {BOND_OPTIONS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                  <select
                    value={personStyle}
                    onChange={(e) => setPersonStyle(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#151725] border border-slate-200 dark:border-[#262940] text-xs focus:outline-none focus:border-[#4F46E5]"
                  >
                    {TEXTING_STYLE_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select
                    value={personGoal}
                    onChange={(e) => setPersonGoal(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#151725] border border-slate-200 dark:border-[#262940] text-xs focus:outline-none focus:border-[#4F46E5]"
                  >
                    {GOAL_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={personNotes}
                    onChange={(e) => setPersonNotes(e.target.value)}
                    placeholder="Optional note (e.g., hates long texts, gets busy after 8pm)"
                    className="sm:col-span-2 lg:col-span-3 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#151725] border border-slate-200 dark:border-[#262940] text-xs focus:outline-none focus:border-[#4F46E5]"
                  />
                  <button
                    type="button"
                    onClick={handleSavePerson}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Person Playbook
                  </button>
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {uiExtras.platformLabel}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PLATFORM_VIBE_OPTIONS.map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setPlatformVibe(plat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer border ${
                      platformVibe === plat
                        ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                        : 'bg-[#F6F7FB] dark:bg-[#0F101B] border-slate-200 dark:border-[#262940] text-slate-600 dark:text-slate-300 hover:border-[#4F46E5]/50'
                    }`}
                  >
                    {plat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.studio.whoSentLast}
                </label>
                <select
                  value={lastSender}
                  onChange={(e) => setLastSender(e.target.value as 'Them' | 'Me' | 'Both')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] text-sm focus:outline-none focus:border-[#4F46E5]"
                >
                  <option value="Them">They sent the last message</option>
                  <option value="Me">I sent the last message</option>
                  <option value="Both">Back-and-forth thread</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.studio.voiceLabel}
                </label>
                <select
                  value={voiceStyle}
                  onChange={(e) => setVoiceStyle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] text-sm focus:outline-none focus:border-[#4F46E5]"
                >
                  <option value="Chill & Casual">Chill &amp; Casual</option>
                  <option value="Warm & Caring">Warm &amp; Caring</option>
                  <option value="Playful & Witty">Playful &amp; Witty</option>
                  <option value="Direct & High-Value">Direct &amp; High-Value</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.studio.lengthLabel}
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940]">
                  {(['Crisp', 'Natural', 'Expressive'] as const).map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setReplyLength(len)}
                      className={`py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                        replyLength === len
                          ? 'bg-white dark:bg-[#22253A] text-[#1E1F2E] dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {len}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.studio.emojiLabel}
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940]">
                  {(['None', 'Light', 'Expressive'] as const).map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmojiStyle(em)}
                      className={`py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                        emojiStyle === em
                          ? 'bg-white dark:bg-[#22253A] text-[#1E1F2E] dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.studio.toneLabel}
                </label>
                <select
                  value={toneFocus}
                  onChange={(e) => setToneFocus(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200 dark:border-[#262940] text-xs focus:outline-none focus:border-[#4F46E5]"
                >
                  <option value="Balanced">Balanced (All 4 Tones)</option>
                  <option value="Romantic">Lean Romantic</option>
                  <option value="Funny">Lean Funny</option>
                  <option value="Emotional">Lean Emotional</option>
                  <option value="Smart & Confident">Lean Smart &amp; Confident</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {t.studio.remainingCredits} <strong>{remainingCredits}</strong>
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={() => runGeneration()}
            className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? t.studio.generatingBtn : t.studio.generateBtn}
          </button>
        </div>
      </div>

      {/* Results Area */}
      {result && (
        <div className="space-y-5">
          {/* Before You Hit Send Tactical Brief */}
          <div className="grid md:grid-cols-3 gap-4">
            <div className="rw-reply-surface rounded-2xl p-5 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
                <Brain className="w-4 h-4" />
                {uiExtras.mindsetRead}
              </div>
              {result.psychologyRead?.emotionalState && (
                <div className="text-xs font-semibold text-[#24213A] dark:text-white rw-script-prose">
                  {result.psychologyRead.emotionalState}
                </div>
              )}
              {result.psychologyRead?.confidenceLevel && (
                <div className="text-[11px] font-medium text-[#6C4CF1] dark:text-[#A78BFA]">
                  {result.psychologyRead.confidenceLevel}
                </div>
              )}
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 rw-script-prose">
                {result.psychologyRead?.hiddenSubtext || result.contextSummary}
              </p>
            </div>

            <div className="rw-reply-surface rounded-2xl p-5 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                <Clock className="w-4 h-4" />
                {uiExtras.whenToSend}
              </div>
              <div className="text-xs font-semibold text-[#24213A] dark:text-white rw-script-prose">
                {result.timingAdvice?.waitTime || 'Natural pacing'}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 rw-script-prose">
                {result.timingAdvice?.reason || result.psychologyRead?.replyStrategy}
              </p>
              {result.emojiRecommendation?.emojis && (
                <div className="pt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <strong>Emoji ({result.emojiRecommendation.emojis}):</strong>{' '}
                  {result.emojiRecommendation.reason}
                </div>
              )}
            </div>

            <div className="rw-reply-surface rounded-2xl p-5 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
                <ShieldBan className="w-4 h-4" />
                {uiExtras.mistakeBlocker}
              </div>
              <div className="text-xs font-semibold text-[#24213A] dark:text-white">
                {uiExtras.whatNotToSend}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 rw-script-prose">
                {result.avoidSaying || 'Avoid double-texting out of anxiety.'}
              </p>
            </div>
          </div>

          {/* Refinement Action Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: uiExtras.regenerate, instr: 'Provide fresh, crisp alternative phrasing for all 4 replies.' },
              { label: uiExtras.shorterLine, instr: 'Make every reply ultra-short, natural, 4-10 words max.' },
              { label: uiExtras.moreRomantic, instr: 'Make all replies warmer, sweeter, and slightly more romantic while staying respectful.' },
              { label: uiExtras.moreWitty, instr: 'Infuse lighter, cleverer banter without sounding forced.' },
              { label: uiExtras.higherConfidence, instr: 'Make replies calmer, more grounded, with effortless self-respect.' },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                disabled={loading}
                onClick={() => runGeneration(btn.instr)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] hover:border-[#6C4CF1] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#6C4CF1]" />
                {btn.label}
              </button>
            ))}
          </div>

          {/* 4 Reply Cards */}
          <div className="grid md:grid-cols-2 gap-5">
            {replyCards.map((card) => {
              const text = result[card.key] || '';
              const isCopied = copiedKey === card.key;
              const isSaved = savedKeys[card.key];
              const isPreviewOpen = previewCardKey === card.key;
              return (
                <div
                  key={card.key}
                  className="rw-reply-surface rounded-2xl p-6 flex flex-col justify-between shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                          {card.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{card.subtitle}</p>
                      </div>
                      <span className="text-[11px] font-medium text-[#6C4CF1] dark:text-[#C4B5FD] shrink-0">
                        {activeLanguageLabel}
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-[#1E1B33] dark:text-slate-100 rw-script-prose whitespace-pre-wrap">
                      {text}
                    </p>
                    {result.whenToUse?.[card.whenKey] && (
                      <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400 rw-script-prose">
                        <strong>{uiExtras.bestWhen}</strong> {result.whenToUse[card.whenKey]}
                      </p>
                    )}

                    {/* Live Chat Bubble Preview */}
                    {isPreviewOpen && (
                      <div className="mt-4 p-3.5 rounded-xl bg-[#EFEAE2] dark:bg-[#0F181E] border border-slate-200/80 dark:border-[#26323A] space-y-2.5">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 text-center">
                          Chat Preview · {activePlaybook?.name || 'Contact'}
                        </div>
                        <div className="flex justify-start">
                          <div className="max-w-[82%] px-3 py-2 rounded-xl rounded-tl-sm bg-white dark:bg-[#1F2C34] text-xs text-[#24213A] dark:text-slate-100 shadow-xs">
                            {lastIncomingSnippet}
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <div className="max-w-[82%] px-3 py-2 rounded-xl rounded-tr-sm bg-[#D9FDD3] dark:bg-[#005C4B] text-xs text-[#111B21] dark:text-white shadow-xs">
                            {text}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-[#26233A] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleCopy(card.key, text)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F8F7FF] dark:bg-[#1E1B30] hover:bg-[#6C4CF1]/10 text-xs font-semibold text-[#24213A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                            {t.common.copied}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            {t.common.copy}
                          </>
                        )}
                      </button>
                      <WhatsAppButton text={text} compact />
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setPreviewCardKey(isPreviewOpen ? null : card.key)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#26233A] hover:border-[#6C4CF1] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#6C4CF1]" />
                        {isPreviewOpen ? uiExtras.hide : uiExtras.preview}
                      </button>

                      <button
                        type="button"
                        onClick={() => runPractice(text)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#26233A] hover:border-[#6C4CF1] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#6C4CF1]" />
                        {uiExtras.rehearse}
                      </button>

                      <button
                        type="button"
                        disabled={isSaved}
                        onClick={() => handleSave(card.key, card.category, text)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#26233A] hover:border-[#F472B6] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#F472B6] text-[#F472B6]' : ''}`} />
                        {isSaved ? t.common.saved : t.common.save}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 2-Step Next-Move Forecaster */}
          {Array.isArray(result.nextMoveIf) && result.nextMoveIf.length > 0 && (
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                  {uiExtras.whatsNextTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {uiExtras.whatsNextSub}
                </p>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                {result.nextMoveIf.map((branch, idx) => {
                  const key = `next-${idx}`;
                  return (
                    <div
                      key={key}
                      className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA] mb-1">
                          {branch.scenario}
                        </div>
                        {branch.reactionHint && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                            {branch.reactionHint}
                          </p>
                        )}
                        <p className="text-sm text-[#24213A] dark:text-slate-100 leading-relaxed">
                          &ldquo;{branch.readyFollowUp}&rdquo;
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-200/60 dark:border-[#26233A] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(key, branch.readyFollowUp)}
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
                        <WhatsAppButton text={branch.readyFollowUp} compact />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pre-Send Reply Rehearsal Panel */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#24213A] dark:text-white">
            {t.studio.draftTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t.studio.draftSubtitle}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={practiceDraft}
            onChange={(e) => setPracticeDraft(e.target.value)}
            placeholder="Type your draft reply to check tone and glow it up..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
          />
          <button
            type="button"
            disabled={practiceLoading}
            onClick={() => runPractice()}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#24213A] dark:bg-[#6C4CF1] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {practiceLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MessageCircle className="w-3.5 h-3.5" />}
            {practiceLoading ? 'Checking...' : t.studio.draftBtn}
          </button>
        </div>

        {practiceResult && (
          <div className="pt-3 border-t border-slate-100 dark:border-[#26233A] space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
                {practiceResult.clarityScore}
              </span>
              <span aria-hidden="true">·</span>
              <span>{practiceResult.toneImpression}</span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200">
              {practiceResult.coachingFeedback}
            </p>
            <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#16A34A] mb-1">Polished Suggestion</div>
                <p className="text-sm text-[#24213A] dark:text-slate-100">{practiceResult.polishedVersion}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy('polished-draft', practiceResult.polishedVersion)}
                  className="text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer text-[#6C4CF1]"
                >
                  {copiedKey === 'polished-draft' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                    </>
                  )}
                </button>
                <WhatsAppButton text={practiceResult.polishedVersion} compact />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {(practiceResult.possibleReactions || []).map((r, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742]"
                >
                  <div className="text-xs font-semibold text-slate-500 mb-1">
                    Possible Reaction · {r.scenario}
                  </div>
                  <p className="text-xs sm:text-sm text-[#24213A] dark:text-slate-200">
                    &ldquo;{r.sampleResponse}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
