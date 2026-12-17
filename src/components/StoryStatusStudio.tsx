import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Brain,
  Check,
  Copy,
  Download,
  Instagram,
  Loader2,
  Palette,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  storyCreatorApi,
  type StoryConceptItem,
  type StoryCreatorResponse,
} from '../lib/aiClient';
import { logAppError, recordGeneration, saveFavoriteReply } from '../lib/db';
import { copyReplySafe } from '../lib/socialIntegration';
import { LanguageOption } from '../types';
import { CreditsExhaustedBanner } from './SubscriptionPlans';
import { VoiceMicButton } from './VoiceMicButton';
import { WhatsAppButton } from './WhatsAppButton';
import { LanguagePicker } from './LanguagePicker';

interface StoryColorTheme {
  id: string;
  name: string;
  psychology: string;
  gradStart: string;
  gradMid: string;
  gradEnd: string;
  accentHex: string;
  textHex: string;
  subtextHex: string;
}

const STORY_COLOR_THEMES: StoryColorTheme[] = [
  {
    id: 'royal_violet',
    name: 'Royal Violet',
    psychology: 'Admiration, depth & creative warmth',
    gradStart: '#2E1065',
    gradMid: '#6C4CF1',
    gradEnd: '#1E1B4B',
    accentHex: '#DDD6FE',
    textHex: '#FFFFFF',
    subtextHex: '#EDE9FE',
  },
  {
    id: 'rose_sunset',
    name: 'Rose Sunset',
    psychology: 'Affection, romance & warm celebration',
    gradStart: '#831843',
    gradMid: '#DB2777',
    gradEnd: '#D97706',
    accentHex: '#FDE68A',
    textHex: '#FFFFFF',
    subtextHex: '#FCE7F3',
  },
  {
    id: 'midnight_velvet',
    name: 'Midnight Velvet',
    psychology: 'Calm maturity, quiet elegance & trust',
    gradStart: '#0F172A',
    gradMid: '#1E1B4B',
    gradEnd: '#312E81',
    accentHex: '#C7D2FE',
    textHex: '#F8FAFC',
    subtextHex: '#E2E8F0',
  },
  {
    id: 'emerald_sage',
    name: 'Emerald Sage',
    psychology: 'Peace, gratitude & fresh beginnings',
    gradStart: '#022C22',
    gradMid: '#047857',
    gradEnd: '#0F766E',
    accentHex: '#A7F3D0',
    textHex: '#FFFFFF',
    subtextHex: '#D1FAE5',
  },
  {
    id: 'warm_marigold',
    name: 'Warm Marigold',
    psychology: 'Festive joy, friendship & energy',
    gradStart: '#7C2D12',
    gradMid: '#EA580C',
    gradEnd: '#D97706',
    accentHex: '#FEF08A',
    textHex: '#FFFFFF',
    subtextHex: '#FFEDD5',
  },
  {
    id: 'blush_champagne',
    name: 'Blush Champagne',
    psychology: 'Intimate love & anniversary tenderness',
    gradStart: '#4C0519',
    gradMid: '#BE123C',
    gradEnd: '#881337',
    accentHex: '#FECDD3',
    textHex: '#FFF1F2',
    subtextHex: '#FFE4E6',
  },
];

const OCCASION_OPTIONS = [
  'My Birthday',
  'Wife / Husband Birthday',
  'Best Friend Birthday',
  'Partner / Crush Birthday',
  'Wedding / Love Anniversary',
  'Raksha Bandhan / Sibling Bond',
  'Parents / Family Appreciation',
  'Daily Attitude & Mood',
  'Healing & Self-Growth',
  'Big Win / Celebration',
];

const RELATION_OPTIONS = [
  'Myself',
  'Wife',
  'Husband',
  'Girlfriend',
  'Boyfriend',
  'Crush',
  'Best Friend',
  'Sister / Brother',
  'Parents',
];

const MINDSET_OPTIONS: Array<{ id: string; label: string; hint: string }> = [
  { id: 'Gratitude & Blessed', label: 'Gratitude & Blessed', hint: 'Thankful, warm & grounded' },
  { id: 'Deeply Romantic', label: 'Deeply Romantic', hint: 'Heartfelt, close & devoted' },
  { id: 'Playful & Inside-Joke', label: 'Playful & Fun', hint: 'Teasing, light & memorable' },
  { id: 'Proud & Celebratory', label: 'Proud & Celebratory', hint: 'Hype, admiring & joyful' },
  { id: 'Calm & Classy', label: 'Calm & Classy', hint: 'Minimal, mature & understated' },
  { id: 'Emotional & Nostalgic', label: 'Emotional & Nostalgic', hint: 'Memories & deep feelings' },
  { id: 'Bold & Confident', label: 'Bold & Confident', hint: 'Self-worth & main character' },
];

const PLATFORM_OPTIONS = [
  'Instagram Story (9:16)',
  'WhatsApp Status (9:16)',
  'Instagram Post / Reel',
  'WhatsApp + Instagram Combo',
];

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = `${current} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function downloadStoryCardPng(params: {
  theme: StoryColorTheme;
  occasionLabel: string;
  headline: string;
  body: string;
  footerTag: string;
  recipientName?: string;
}) {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, params.theme.gradStart);
  grad.addColorStop(0.55, params.theme.gradMid);
  grad.addColorStop(1, params.theme.gradEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.34, 60, width * 0.5, height * 0.34, 680);
  glow.addColorStop(0, 'rgba(255,255,255,0.16)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Clean hairline editorial border
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(72, 96, width - 144, height - 192);

  // Top occasion kicker
  ctx.fillStyle = params.theme.accentHex;
  ctx.textAlign = 'center';
  ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
  const topText = params.recipientName?.trim()
    ? `${params.occasionLabel} · For ${params.recipientName.trim()}`
    : params.occasionLabel;
  ctx.fillText(topText.toUpperCase(), width / 2, 230, width - 220);

  // Divider line
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 90, 278);
  ctx.lineTo(width / 2 + 90, 278);
  ctx.stroke();

  // Headline
  ctx.fillStyle = params.theme.textHex;
  ctx.font = '800 76px "Plus Jakarta Sans", system-ui, sans-serif';
  const headlineLines = wrapCanvasLines(ctx, params.headline.trim() || 'Special Moment', width - 220);
  let y = 520;
  for (const line of headlineLines.slice(0, 4)) {
    ctx.fillText(line, width / 2, y);
    y += 96;
  }

  // Body
  y += 50;
  ctx.fillStyle = params.theme.subtextHex;
  ctx.font = '500 46px "DM Sans", system-ui, sans-serif';
  const bodyLines = wrapCanvasLines(ctx, params.body.trim(), width - 230);
  for (const line of bodyLines.slice(0, 10)) {
    ctx.fillText(line, width / 2, y);
    y += 68;
  }

  // Footer tag
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(width / 2 - 70, height - 290);
  ctx.lineTo(width / 2 + 70, height - 290);
  ctx.stroke();

  ctx.fillStyle = params.theme.accentHex;
  ctx.font = '600 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(params.footerTag.trim() || 'Made with Heart', width / 2, height - 215, width - 220);

  const link = document.createElement('a');
  link.download = `replywala-story-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function StoryStatusStudio() {
  const { firebaseUser, appLanguage, remainingCredits, requireCreditOrOpenPlans, refreshUserData, t } =
    useAuth();

  const [occasion, setOccasion] = useState(OCCASION_OPTIONS[1]);
  const [relation, setRelation] = useState('Wife');
  const [recipientName, setRecipientName] = useState('');
  const [mindsetMood, setMindsetMood] = useState(MINDSET_OPTIONS[0].id);
  const [platform, setPlatform] = useState(PLATFORM_OPTIONS[0]);
  const [colorPreference, setColorPreference] = useState('auto');
  const [details, setDetails] = useState('');
  const [language, setLanguage] = useState<LanguageOption>(appLanguage);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<StoryCreatorResponse | null>(null);
  const [selectedConceptIdx, setSelectedConceptIdx] = useState(0);

  // Live editable preview state for the 9:16 visual card
  const [activeColorId, setActiveColorId] = useState<string>('rose_sunset');
  const [cardHeadline, setCardHeadline] = useState('Happy Birthday My Favorite Human');
  const [cardBody, setCardBody] = useState(
    'Har din thoda aur special lagta hai jab saath tumhara ho. Aaj ka din sirf tumhari muskaan ke naam.'
  );
  const [cardFooter, setCardFooter] = useState('Always Grateful');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);

  const activeTheme =
    STORY_COLOR_THEMES.find((c) => c.id === activeColorId) || STORY_COLOR_THEMES[0];

  const applyConceptToCard = (concept: StoryConceptItem) => {
    setCardHeadline(concept.storyHeadline);
    setCardBody(concept.storyBody);
    setCardFooter(concept.footerTag);
    if (colorPreference === 'auto') {
      setActiveColorId(concept.colorId);
    } else {
      setActiveColorId(colorPreference);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireCreditOrOpenPlans()) return;

    setError('');
    setLoading(true);
    try {
      const res = await storyCreatorApi({
        occasion,
        recipientRelation: relation,
        recipientName,
        mindsetMood,
        platform,
        colorPreference,
        details,
        language,
      });

      setResult(res);
      setSelectedConceptIdx(0);
      if (res.storyConcepts?.[0]) {
        applyConceptToCard(res.storyConcepts[0]);
      } else if (res.mindPsychology?.recommendedColorId) {
        setActiveColorId(res.mindPsychology.recommendedColorId);
      }

      if (firebaseUser) {
        const primary = res.storyConcepts?.[0];
        await recordGeneration({
          uid: firebaseUser.uid,
          mode: 'story',
          situation: `${occasion} (${relation})`,
          language,
          inputText: `${occasion} · ${relation}${recipientName ? ` · ${recipientName}` : ''} · ${mindsetMood}${details ? ` — ${details}` : ''}`,
          summary: res.mindPsychology?.emotionalTone || mindsetMood,
          replies: {
            romanticReply: res.storyConcepts?.[0]?.storyBody || '',
            funnyReply: res.storyConcepts?.[1]?.storyBody || '',
            emotionalReply: res.storyConcepts?.[2]?.storyBody || '',
            smartReply: primary?.captionWithHashtags || '',
          },
        });
        await refreshUserData();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create story right now.';
      setError(msg);
      if (firebaseUser) {
        logAppError({ uid: firebaseUser.uid, source: 'story-creator', message: msg });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyReplySafe(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    }
  };

  const handleSave = async (key: string, text: string) => {
    if (!firebaseUser || !text.trim()) return;
    setError('');
    try {
      await saveFavoriteReply({
        uid: firebaseUser.uid,
        category: mindsetMood.includes('Playful')
          ? 'Funny'
          : mindsetMood.includes('Romantic')
          ? 'Romantic'
          : mindsetMood.includes('Classy') || mindsetMood.includes('Bold')
          ? 'Smart'
          : 'Emotional',
        replyText: text,
        contextSnippet: `${occasion} · ${platform}`,
        language,
      });
      setSavedKey(key);
      setTimeout(() => setSavedKey(null), 1600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save story reply right now.');
    }
  };

  const shareTextForCard = `${cardHeadline}\n\n${cardBody}\n\n— ${cardFooter}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white flex items-center gap-2">
            <Palette className="w-6 h-6 text-[#6C4CF1]" />
            {appLanguage === 'Hindi'
              ? 'इंस्टाग्राम व व्हाट्सएप स्टोरी स्टूडियो'
              : appLanguage === 'English'
              ? 'Story & Status Studio'
              : 'Instagram & WhatsApp Story Studio'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {appLanguage === 'Hindi'
              ? 'जन्मदिन, सालगिरह, रक्षाबंधन या दैनिक मूड के लिए मन और रंग की समझ के साथ स्टोरी कार्ड व कैप्शन बनाएं।'
              : 'Birthday, anniversary, dost ya wife ke liye mindset aur color psychology ke hisab se ready-to-post Story Cards & Captions banayein.'}
          </p>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
          {remainingCredits} {t.common.creditsLeft}
        </div>
      </div>

      <CreditsExhaustedBanner />

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Button-First Builder Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-7 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 sm:p-6 space-y-5"
        >
          {/* Occasion Buttons */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              1. Occasion Chunein (Kiske liye story banani hai?)
            </label>
            <div className="flex flex-wrap gap-2">
              {OCCASION_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setOccasion(item);
                    if (item.includes('My Birthday')) setRelation('Myself');
                    else if (item.includes('Wife / Husband')) setRelation('Wife');
                    else if (item.includes('Best Friend')) setRelation('Best Friend');
                    else if (item.includes('Partner / Crush')) setRelation('Girlfriend');
                    else if (item.includes('Raksha Bandhan')) setRelation('Sister / Brother');
                    else if (item.includes('Parents')) setRelation('Parents');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    occasion === item
                      ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                      : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-700 dark:text-slate-200 hover:border-[#6C4CF1]/50'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Relationship + Name */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                2. Relationship / Person
              </label>
              <div className="flex flex-wrap gap-1.5">
                {RELATION_OPTIONS.map((rel) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => setRelation(rel)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                      relation === rel
                        ? 'bg-[#24213A] dark:bg-white text-white dark:text-[#24213A] border-transparent'
                        : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {rel}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                Person Ka Naam (Optional)
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g., Priya, Rohit, Didi..."
                maxLength={60}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
              />
            </div>
          </div>

          {/* Mindset & Emotional Vibe */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              3. Mindset &amp; Emotional Vibe (Unke / Aapke mind ke hisab se)
            </label>
            <div className="grid sm:grid-cols-2 gap-2">
              {MINDSET_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMindsetMood(m.id)}
                  className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    mindsetMood === m.id
                      ? 'bg-[#6C4CF1]/10 border-[#6C4CF1] text-[#24213A] dark:text-white'
                      : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">{m.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.hint}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Platform & Color Psychology */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                4. Platform Chunein
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PLATFORM_OPTIONS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlatform(p)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                      platform === p
                        ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                        : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                5. Story Language
              </label>
              <LanguagePicker
                value={language}
                onChange={setLanguage}
                ariaLabel="Story Language"
              />
            </div>
          </div>

          {/* Color Psychology Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              6. Color Psychology Theme
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setColorPreference('auto')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  colorPreference === 'auto'
                    ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                    : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-700 dark:text-slate-200'
                }`}
              >
                AI Mind-Match Color
              </button>
              {STORY_COLOR_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    setColorPreference(theme.id);
                    setActiveColorId(theme.id);
                  }}
                  title={theme.psychology}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border inline-flex items-center gap-2 cursor-pointer ${
                    colorPreference === theme.id
                      ? 'border-[#6C4CF1] bg-[#6C4CF1]/10 text-[#24213A] dark:text-white'
                      : 'border-slate-200 dark:border-[#2B2742] bg-white dark:bg-[#100F1A] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${theme.gradMid}, ${theme.gradEnd})`,
                    }}
                  />
                  <span>{theme.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Personal Note / Memory */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Special Memory / Inside Joke / Personal Detail (Optional)
              </label>
              <VoiceMicButton
                language={language}
                onTranscript={(text) =>
                  setDetails((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text))
                }
              />
            </div>
            <textarea
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={800}
              placeholder="Jaise: 3 saal ho gaye shaadi ko, chai aur late night drive pasand hai, ya best friend ke saath college yaadein..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading
              ? 'Mind & Color Psychology Padh Rahe Hain...'
              : 'Mindset Story & Visual Card Banao'}
          </button>
        </form>

        {/* Right: Live 9:16 Visual Story Card Preview + PNG Download */}
        <div className="lg:col-span-5 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#24213A] dark:text-white">
                9:16 Story Card Preview
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeTheme.name} · {activeTheme.psychology}
              </p>
            </div>
            <Instagram className="w-4 h-4 text-[#6C4CF1]" />
          </div>

          {/* Vertical Story Preview Canvas */}
          <div className="flex justify-center">
            <div
              className="w-full max-w-[270px] aspect-[9/16] rounded-2xl p-5 flex flex-col justify-between text-center shadow-lg relative overflow-hidden"
              style={{
                background: `linear-gradient(155deg, ${activeTheme.gradStart}, ${activeTheme.gradMid}, ${activeTheme.gradEnd})`,
                color: activeTheme.textHex,
              }}
            >
              <div className="border border-white/25 rounded-xl h-full w-full p-4 flex flex-col justify-between">
                <div className="space-y-1.5 pt-2">
                  <div
                    className="text-[10px] font-semibold tracking-widest uppercase"
                    style={{ color: activeTheme.accentHex }}
                  >
                    {occasion}
                    {recipientName.trim() ? ` · ${recipientName.trim()}` : ''}
                  </div>
                  <div className="w-10 h-px bg-white/30 mx-auto" />
                </div>

                <div className="space-y-3 my-auto">
                  <h3 className="font-display text-lg font-extrabold leading-tight">
                    {cardHeadline}
                  </h3>
                  <p
                    className="text-xs leading-relaxed whitespace-pre-line"
                    style={{ color: activeTheme.subtextHex }}
                  >
                    {cardBody}
                  </p>
                </div>

                <div className="space-y-1.5 pb-1">
                  <div className="w-8 h-px bg-white/25 mx-auto" />
                  <div
                    className="text-[11px] font-semibold"
                    style={{ color: activeTheme.accentHex }}
                  >
                    {cardFooter}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Live Card Text Tweaks */}
          <div className="space-y-2 pt-1">
            <input
              type="text"
              value={cardHeadline}
              onChange={(e) => setCardHeadline(e.target.value)}
              aria-label="Edit story headline"
              className="w-full px-3 py-1.5 rounded-lg bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs font-semibold"
            />
            <textarea
              rows={2}
              value={cardBody}
              onChange={(e) => setCardBody(e.target.value)}
              aria-label="Edit story body"
              className="w-full px-3 py-1.5 rounded-lg bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadStoryCardPng({
                  theme: activeTheme,
                  occasionLabel: occasion,
                  headline: cardHeadline,
                  body: cardBody,
                  footerTag: cardFooter,
                  recipientName,
                })
              }
              className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download HD Story PNG
            </button>
            <WhatsAppButton text={shareTextForCard} compact />
            <button
              type="button"
              onClick={() => handleCopy('preview', shareTextForCard)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2B2742] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'preview' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* AI Mind & Color Psychology Output + 3 Story Concepts */}
      {result && (
        <div className="space-y-5">
          {/* Mind & Color Psychology Card */}
          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-[#24213A] dark:text-white">
                <Brain className="w-5 h-5 text-[#6C4CF1]" />
                Mind &amp; Color Psychology Reading
              </div>
              <span className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
                {result.mindPsychology.emotionalTone}
              </span>
            </div>

            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/70 dark:border-[#2B2742]">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Audience &amp; Emotional Impact
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {result.mindPsychology.audienceImpact}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/70 dark:border-[#2B2742]">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Color Psychology Match
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {result.mindPsychology.colorPsychology}
                </p>
              </div>
            </div>

            {result.whatToAvoid && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                <strong>Avoid:</strong> {result.whatToAvoid}
              </p>
            )}
          </div>

          {/* 3 Generated Story Concepts */}
          <div className="grid md:grid-cols-3 gap-4">
            {result.storyConcepts.map((concept, idx) => {
              const isSelected = selectedConceptIdx === idx;
              const themeMatch =
                STORY_COLOR_THEMES.find((c) => c.id === concept.colorId) || STORY_COLOR_THEMES[0];
              const fullShare = `${concept.storyHeadline}\n\n${concept.storyBody}\n\n${concept.captionWithHashtags}`;

              return (
                <div
                  key={`${concept.styleLabel}-${idx}`}
                  className={`rw-reply-surface rounded-2xl p-5 border-2 flex flex-col justify-between gap-4 transition-colors ${
                    isSelected
                      ? '!border-[#6C4CF1]'
                      : 'border-slate-200/80 dark:border-[#26233A]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#6C4CF1] dark:text-[#A78BFA]">
                        {concept.styleLabel}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{
                            background: `linear-gradient(135deg, ${themeMatch.gradMid}, ${themeMatch.gradEnd})`,
                          }}
                        />
                        {themeMatch.name}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-sm font-bold text-[#24213A] dark:text-white rw-script-prose">
                        {concept.storyHeadline}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-1.5 rw-script-prose">
                        {concept.storyBody}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-[#F8F7FF]/90 dark:bg-[#100F1A]/90 border border-slate-200/60 dark:border-[#2B2742] space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Caption &amp; Hashtags
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 rw-script-prose">
                        {concept.captionWithHashtags}
                      </p>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      <strong>Music / Sticker Tip:</strong> {concept.musicAndStickerTip}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-[#26233A]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedConceptIdx(idx);
                        applyConceptToCard(concept);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#6C4CF1] text-white text-xs font-semibold cursor-pointer"
                    >
                      Load on Story Card
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(`c-${idx}`, fullShare)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2B2742] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === `c-${idx}` ? (
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {t.common.copy}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave(`s-${idx}`, fullShare)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2B2742] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${
                          savedKey === `s-${idx}` ? 'fill-[#6C4CF1] text-[#6C4CF1]' : ''
                        }`}
                      />
                      {savedKey === `s-${idx}` ? t.common.saved : t.common.save}
                    </button>
                    <WhatsAppButton text={fullShare} compact />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
