import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Brain,
  Gift,
  Heart,
  History,
  Image as ImageIcon,
  MessageSquare,
  Palette,
  Smile,
  Sparkles,
  Star,
  User,
  Users,
  Copy,
  Check,
  Crown,
  Share2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchSavedReplies, fetchUserHistory, formatExpiryDate } from '../lib/db';
import { LANGUAGE_CHOICES } from '../lib/i18n';
import { AppView, ConversationRecord, SavedReplyRecord } from '../types';
import { CreditsExhaustedBanner } from './SubscriptionPlans';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MindSignalDecoder } from './MindSignalDecoder';
import { HeroReplyWorkbench } from './HeroReplyWorkbench';

interface DashboardHomeProps {
  onNavigate: (view: AppView) => void;
  onImportToGenerator?: (chatText: string) => void;
  onOpenPsychology?: (prefillText: string) => void;
}

export function DashboardHome({
  onNavigate,
  onImportToGenerator,
  onOpenPsychology,
}: DashboardHomeProps) {
  const {
    firebaseUser,
    profile,
    credits,
    subscription,
    remainingCredits,
    openSubscriptionModal,
    appLanguage,
    t,
    uiExtras,
  } = useAuth();
  const expiryLabel = formatExpiryDate(subscription?.expiresAt);
  const currentPlanTitle =
    subscription?.planName ||
    (credits?.plan === 'premium' ? 'Pro Plan' : 'Free Plan');
  const activeLangMeta = LANGUAGE_CHOICES.find((c) => c.value === appLanguage);
  const [recentConvs, setRecentConvs] = useState<ConversationRecord[]>([]);
  const [favorites, setFavorites] = useState<SavedReplyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!firebaseUser) return;
      try {
        const [hist, favs] = await Promise.all([
          fetchUserHistory(firebaseUser.uid),
          fetchSavedReplies(firebaseUser.uid),
        ]);
        if (!mounted) return;
        setRecentConvs(hist.conversations.slice(0, 4));
        setFavorites(favs.slice(0, 4));
      } catch (err) {
        console.error(err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [firebaseUser]);

  const primaryCards: Array<{
    title: string;
    desc: string;
    view: AppView;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      title: t.dashboard.cards.generatorTitle,
      desc: t.dashboard.cards.generatorDesc,
      view: 'generator',
      icon: <Sparkles className="w-5 h-5" />,
      accent: 'bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]',
    },
    {
      title: t.dashboard.cards.psychologyTitle,
      desc: t.dashboard.cards.psychologyDesc,
      view: 'psychology',
      icon: <Brain className="w-5 h-5" />,
      accent: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    },
    {
      title: t.dashboard.cards.screenshotTitle,
      desc: t.dashboard.cards.screenshotDesc,
      view: 'screenshot',
      icon: <ImageIcon className="w-5 h-5" />,
      accent: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
    {
      title: t.sidebar.compliment,
      desc: 'Kisi bhi insaan, ladki, dost ya family ki dil ko chhoone wali aur classy tarif likhein.',
      view: 'compliment',
      icon: <Star className="w-5 h-5" />,
      accent: 'bg-pink-500/10 text-pink-600 dark:text-pink-400',
    },
  ];

  const secondaryTools: Array<{
    title: string;
    view: AppView;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      title: t.dashboard.cards.romanticTitle,
      view: 'romantic',
      icon: <Heart className="w-4 h-4" />,
      accent: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    },
    {
      title: t.dashboard.cards.funnyTitle,
      view: 'funny',
      icon: <Smile className="w-4 h-4" />,
      accent: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    },
    {
      title: t.dashboard.cards.problemTitle,
      view: 'problem_solver',
      icon: <Users className="w-4 h-4" />,
      accent: 'bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]',
    },
    {
      title: t.dashboard.cards.plannerTitle,
      view: 'planner',
      icon: <Gift className="w-4 h-4" />,
      accent: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    },
    {
      title: t.dashboard.cards.storyTitle,
      view: 'story',
      icon: <Palette className="w-4 h-4" />,
      accent: 'bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]',
    },
    {
      title: t.dashboard.cards.referTitle,
      view: 'refer',
      icon: <Share2 className="w-4 h-4" />,
      accent: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
    {
      title: t.dashboard.cards.savedTitle,
      view: 'saved',
      icon: <Bookmark className="w-4 h-4" />,
      accent: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    },
    {
      title: t.dashboard.cards.historyTitle,
      view: 'history',
      icon: <History className="w-4 h-4" />,
      accent: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    },
    {
      title: t.dashboard.cards.profileTitle,
      view: 'profile',
      icon: <User className="w-4 h-4" />,
      accent: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    },
  ];

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-7">
      {/* Simple, Calm Welcome Header */}
      <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E1F2E] dark:text-white leading-tight">
            {t.dashboard.welcomeTitle}
            {profile?.fullName ? `, ${profile.fullName.split(' ')[0]}` : ''}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 mt-1.5">
            {t.dashboard.welcomeSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="sm:hidden">
            <LanguageSwitcher compact />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('psychology')}
            className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#2A2D45] bg-[#F6F7FB] dark:bg-[#0F101B] hover:border-[#4F46E5] text-[#1E1F2E] dark:text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Brain className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            {t.dashboard.cards.psychologyTitle}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('compliment')}
            className="min-h-[46px] px-4 py-2.5 rounded-xl border border-pink-200 dark:border-pink-800/60 bg-pink-50 dark:bg-pink-950/30 hover:border-pink-500 text-pink-700 dark:text-pink-300 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Star className="w-4 h-4" />
            {t.sidebar.compliment}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {t.dashboard.ctaGenerate}
          </button>
        </div>
      </div>

      <CreditsExhaustedBanner />

      {/* Big Centerpiece Screenshot AI Upload Workbench */}
      <HeroReplyWorkbench
        compactHeading
        onNavigate={onNavigate}
        onImportToGenerator={onImportToGenerator}
      />

      {/* 4 Core Quick Actions */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {primaryCards.map((card) => (
          <button
            key={card.view}
            type="button"
            onClick={() => onNavigate(card.view)}
            className="text-left bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] hover:border-[#4F46E5] rounded-2xl p-5 sm:p-6 transition-colors flex flex-col justify-between cursor-pointer group"
          >
            <div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${card.accent}`}>
                {card.icon}
              </div>
              <div className="font-display text-lg font-bold text-[#1E1F2E] dark:text-white mb-1.5">
                {card.title}
              </div>
              <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {card.desc}
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#4F46E5] dark:text-[#A5B4FC] group-hover:translate-x-0.5 transition-transform">
              {t.dashboard.openTool} <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        ))}
      </div>

      {/* Interactive Yes / No Mind & Signal Decoder */}
      <MindSignalDecoder
        compact
        onDeepAnalyze={(prefillText) => {
          if (onOpenPsychology) {
            onOpenPsychology(prefillText);
          } else {
            onNavigate('psychology');
          }
        }}
      />

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.metricTotalReplies}</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#1E1F2E] dark:text-white mt-1">
            {profile?.totalRepliesGenerated ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.metricRemainingCredits}</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#4F46E5] dark:text-[#A5B4FC] mt-1">
            {remainingCredits}
          </div>
        </div>
        <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.metricFavorites}</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#1E1F2E] dark:text-white mt-1">
            {loading ? '—' : favorites.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-1.5">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.metricPlanLang}</div>
            <div className="font-display text-base sm:text-lg font-bold text-[#1E1F2E] dark:text-white mt-1 truncate">
              {currentPlanTitle} · {activeLangMeta?.shortLabel || appLanguage}
            </div>
            {credits?.plan === 'premium' && expiryLabel && (
              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                Valid until {expiryLabel}
              </div>
            )}
          </div>
          {credits?.plan !== 'premium' ? (
            <button
              type="button"
              onClick={() => openSubscriptionModal(remainingCredits <= 0 ? 'exhausted' : 'upgrade')}
              className="text-left text-xs font-semibold text-[#4F46E5] dark:text-[#A5B4FC] inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" /> {uiExtras.upgradePro}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openSubscriptionModal('upgrade')}
              className="text-left text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" /> Manage / Extend
            </button>
          )}
        </div>
      </div>

      {/* More Helpful Tools (Clean, Uncluttered Strip) */}
      <div>
        <h2 className="font-display text-base sm:text-lg font-bold text-[#1E1F2E] dark:text-white mb-3">
          {t.dashboard.toolsHeading}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {secondaryTools.map((tool) => (
            <button
              key={tool.view}
              type="button"
              onClick={() => onNavigate(tool.view)}
              className="min-h-[56px] text-left bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] hover:border-[#4F46E5] rounded-xl px-4 py-3 transition-colors flex items-center gap-3 cursor-pointer"
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${tool.accent}`}>
                {tool.icon}
              </div>
              <span className="font-display text-sm font-semibold text-[#1E1F2E] dark:text-white truncate">
                {tool.title}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Conversations & Favorite Replies */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1E1F2E] dark:text-white">
              {t.dashboard.recentTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-sm font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline cursor-pointer"
            >
              {t.dashboard.viewAll}
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#22253A] animate-pulse" />
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#22253A] animate-pulse" />
            </div>
          ) : recentConvs.length === 0 ? (
            <div className="py-8 text-center">
              <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-base text-slate-500 dark:text-slate-400 mb-3">
                {t.dashboard.emptyRecent}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('generator')}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#4F46E5] text-white text-sm font-medium cursor-pointer"
              >
                {t.dashboard.ctaGenerate}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#262940]">
              {recentConvs.map((c) => (
                <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {c.situation} · {c.language}
                    </div>
                    <p className="text-sm sm:text-base font-medium text-[#1E1F2E] dark:text-slate-100 truncate mt-0.5">
                      {c.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('history')}
                    className="text-sm font-medium text-[#4F46E5] dark:text-[#A5B4FC] shrink-0 cursor-pointer"
                  >
                    {t.dashboard.openTool}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1E1F2E] dark:text-white">
              {t.dashboard.savedTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('saved')}
              className="text-sm font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline cursor-pointer"
            >
              {t.dashboard.viewAll}
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#22253A] animate-pulse" />
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#22253A] animate-pulse" />
            </div>
          ) : favorites.length === 0 ? (
            <div className="py-8 text-center">
              <Bookmark className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-base text-slate-500 dark:text-slate-400">
                {t.dashboard.emptySaved}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#262940]">
              {favorites.map((fav) => (
                <div key={fav.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {fav.category} · {fav.language}
                    </div>
                    <p className="text-sm sm:text-base text-[#1E1F2E] dark:text-slate-100 line-clamp-2 mt-0.5">
                      {fav.replyText}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(fav.id, fav.replyText)}
                    aria-label="Copy saved reply"
                    className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-[#262940] flex items-center justify-center text-slate-500 hover:text-[#4F46E5] shrink-0 cursor-pointer"
                  >
                    {copiedId === fav.id ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
