import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Brain,
  Gift,
  Heart,
  HeartHandshake,
  History,
  Image as ImageIcon,
  MessageSquare,
  Palette,
  Smile,
  Sparkles,
  User,
  Users,
  Copy,
  Check,
  Crown,
  Share2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchSavedReplies, fetchUserHistory } from '../lib/db';
import { LANGUAGE_CHOICES } from '../lib/i18n';
import { AppView, ConversationRecord, SavedReplyRecord } from '../types';
import { SocialConnectButton } from './SocialConnectModal';
import { CreditsExhaustedBanner } from './SubscriptionPlans';
import { LanguageSwitcher } from './LanguageSwitcher';

interface DashboardHomeProps {
  onNavigate: (view: AppView) => void;
  onImportToGenerator?: (chatText: string) => void;
}

export function DashboardHome({ onNavigate, onImportToGenerator }: DashboardHomeProps) {
  const { firebaseUser, profile, credits, remainingCredits, openSubscriptionModal, appLanguage, t, uiExtras } = useAuth();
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

  const dashboardCards: Array<{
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
      accent: 'bg-[#6C4CF1]/10 text-[#6C4CF1]',
    },
    {
      title: t.dashboard.cards.romanticTitle,
      desc: t.dashboard.cards.romanticDesc,
      view: 'romantic',
      icon: <Heart className="w-5 h-5" />,
      accent: 'bg-[#F472B6]/15 text-[#F472B6]',
    },
    {
      title: t.dashboard.cards.funnyTitle,
      desc: t.dashboard.cards.funnyDesc,
      view: 'funny',
      icon: <Smile className="w-5 h-5" />,
      accent: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    },
    {
      title: t.dashboard.cards.problemTitle,
      desc: t.dashboard.cards.problemDesc,
      view: 'problem_solver',
      icon: <Users className="w-5 h-5" />,
      accent: 'bg-[#A78BFA]/15 text-[#6C4CF1] dark:text-[#A78BFA]',
    },
    {
      title: t.dashboard.cards.psychologyTitle,
      desc: t.dashboard.cards.psychologyDesc,
      view: 'psychology',
      icon: <Brain className="w-5 h-5" />,
      accent: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    },
    {
      title: t.dashboard.cards.emotionalTitle,
      desc: t.dashboard.cards.emotionalDesc,
      view: 'problem_solver',
      icon: <HeartHandshake className="w-5 h-5" />,
      accent: 'bg-[#16A34A]/10 text-[#16A34A]',
    },
    {
      title: t.dashboard.cards.screenshotTitle,
      desc: t.dashboard.cards.screenshotDesc,
      view: 'screenshot',
      icon: <ImageIcon className="w-5 h-5" />,
      accent: 'bg-[#6C4CF1]/10 text-[#6C4CF1]',
    },
    {
      title: t.dashboard.cards.plannerTitle,
      desc: t.dashboard.cards.plannerDesc,
      view: 'planner',
      icon: <Gift className="w-5 h-5" />,
      accent: 'bg-[#F472B6]/15 text-[#F472B6]',
    },
    {
      title: t.dashboard.cards.storyTitle,
      desc: t.dashboard.cards.storyDesc,
      view: 'story',
      icon: <Palette className="w-5 h-5" />,
      accent: 'bg-[#6C4CF1]/10 text-[#6C4CF1]',
    },
    {
      title: t.dashboard.cards.referTitle,
      desc: t.dashboard.cards.referDesc,
      view: 'refer',
      icon: <Share2 className="w-5 h-5" />,
      accent: 'bg-emerald-500/12 text-[#16A34A]',
    },
    {
      title: t.dashboard.cards.savedTitle,
      desc: t.dashboard.cards.savedDesc,
      view: 'saved',
      icon: <Bookmark className="w-5 h-5" />,
      accent: 'bg-[#F472B6]/15 text-[#F472B6]',
    },
    {
      title: t.dashboard.cards.historyTitle,
      desc: t.dashboard.cards.historyDesc,
      view: 'history',
      icon: <History className="w-5 h-5" />,
      accent: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
    },
    {
      title: t.dashboard.cards.profileTitle,
      desc: t.dashboard.cards.profileDesc,
      view: 'profile',
      icon: <User className="w-5 h-5" />,
      accent: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
    },
  ];

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#24213A] dark:text-white">
            {t.dashboard.welcomeTitle}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
            {t.dashboard.welcomeSubtitle}{profile?.fullName ? `, ${profile.fullName.split(' ')[0]}` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="sm:hidden">
            <LanguageSwitcher compact />
          </div>
          <SocialConnectButton
            onNavigate={onNavigate}
            onImportChatText={onImportToGenerator}
          />
          <button
            type="button"
            onClick={() => onNavigate('refer')}
            className="min-h-[46px] px-4 py-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/15 text-[#16A34A] dark:text-emerald-300 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            {uiExtras.referShort}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className="min-h-[46px] px-6 py-3 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {t.dashboard.ctaGenerate}
          </button>
        </div>
      </div>

      <CreditsExhaustedBanner />

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.metricTotalReplies}</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#24213A] dark:text-white mt-1">
            {profile?.totalRepliesGenerated ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.metricRemainingCredits}</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#6C4CF1] dark:text-[#A78BFA] mt-1">
            {remainingCredits}
          </div>
        </div>
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.metricFavorites}</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#24213A] dark:text-white mt-1">
            {loading ? '—' : favorites.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 flex flex-col justify-between gap-2">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.metricPlanLang}</div>
            <div className="font-display text-lg font-bold text-[#24213A] dark:text-white mt-1 capitalize truncate">
              {credits?.plan ?? 'free'} · {activeLangMeta?.shortLabel || appLanguage}
            </div>
          </div>
          {credits?.plan !== 'premium' && (
            <button
              type="button"
              onClick={() => openSubscriptionModal(remainingCredits <= 0 ? 'exhausted' : 'upgrade')}
              className="text-left text-[11px] font-semibold text-[#6C4CF1] dark:text-[#A78BFA] inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <Crown className="w-3 h-3" /> {uiExtras.upgradePro}
            </button>
          )}
        </div>
      </div>

      {/* 10 Feature Cards */}
      <div>
        <h2 className="font-display text-lg font-bold text-[#24213A] dark:text-white mb-4">
          {t.dashboard.toolsHeading}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {dashboardCards.map((card) => (
            <button
              key={card.view + card.title}
              type="button"
              onClick={() => onNavigate(card.view)}
              className="text-left bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] hover:border-[#6C4CF1]/50 rounded-2xl p-5 transition-colors flex flex-col justify-between cursor-pointer group"
            >
              <div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3.5 ${card.accent}`}>
                  {card.icon}
                </div>
                <div className="font-display text-sm font-bold text-[#24213A] dark:text-white mb-1">
                  {card.title}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {card.desc}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#6C4CF1] dark:text-[#A78BFA] group-hover:translate-x-0.5 transition-transform">
                {t.dashboard.openTool} <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Conversations & Favorite Replies */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#24213A] dark:text-white">
              {t.dashboard.recentTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-[#6C4CF1] hover:underline cursor-pointer"
            >
              {t.dashboard.viewAll}
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#221F35] animate-pulse" />
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#221F35] animate-pulse" />
            </div>
          ) : recentConvs.length === 0 ? (
            <div className="py-8 text-center">
              <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                {t.dashboard.emptyRecent}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('generator')}
                className="px-4 py-2 rounded-xl bg-[#6C4CF1] text-white text-xs font-medium cursor-pointer"
              >
                {t.dashboard.ctaGenerate}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#26233A]">
              {recentConvs.map((c) => (
                <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {c.situation} · {c.language}
                    </div>
                    <p className="text-sm font-medium text-[#24213A] dark:text-slate-100 truncate mt-0.5">
                      {c.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('history')}
                    className="text-xs text-[#6C4CF1] shrink-0 cursor-pointer"
                  >
                    {t.dashboard.openTool}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#24213A] dark:text-white">
              {t.dashboard.savedTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('saved')}
              className="text-xs font-medium text-[#6C4CF1] hover:underline cursor-pointer"
            >
              {t.dashboard.viewAll}
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#221F35] animate-pulse" />
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#221F35] animate-pulse" />
            </div>
          ) : favorites.length === 0 ? (
            <div className="py-8 text-center">
              <Bookmark className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t.dashboard.emptySaved}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#26233A]">
              {favorites.map((fav) => (
                <div key={fav.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {fav.category} · {fav.language}
                    </div>
                    <p className="text-sm text-[#24213A] dark:text-slate-100 line-clamp-2 mt-0.5">
                      {fav.replyText}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(fav.id, fav.replyText)}
                    aria-label="Copy saved reply"
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-[#26233A] flex items-center justify-center text-slate-500 hover:text-[#6C4CF1] shrink-0 cursor-pointer"
                  >
                    {copiedId === fav.id ? (
                      <Check className="w-4 h-4 text-[#16A34A]" />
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
