import React, { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Brain,
  Crown,
  Gift,
  Heart,
  History,
  Home,
  Image as ImageIcon,
  LogOut,
  Menu,
  MessageSquarePlus,
  Moon,
  Palette,
  Share2,
  Shield,
  Smile,
  Sparkles,
  Star,
  Sun,
  User,
  Users,
  X,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppView } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import { SocialConnectButton } from './SocialConnectModal';
import type { LegalSection } from './LegalModal';

interface AppShellProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onBack?: () => void;
  canGoBack?: boolean;
  onImportToGenerator?: (chatText: string) => void;
  onOpenLegal?: (section: LegalSection) => void;
  children: React.ReactNode;
}

const VIEW_LABELS: Record<AppView, string> = {
  landing: 'Home',
  login: 'Login',
  signup: 'Sign Up',
  dashboard: 'Dashboard',
  generator: 'Generate a Reply',
  romantic: 'Romantic Mode',
  funny: 'Funny Mode',
  compliment: 'Tarif & Compliments',
  problem_solver: 'Relationship Problem Solver',
  psychology: 'Conversation Psychology',
  screenshot: 'Chat Screenshot Analyzer',
  planner: 'Gift, Birthday & Date Planner',
  story: 'IG & WA Story Studio',
  refer: 'Refer & Earn (+5)',
  plans: 'Subscription Plans',
  history: 'Conversation History',
  saved: 'Saved Replies',
  profile: 'My Profile & Settings',
  admin: 'Admin Dashboard',
  legal: 'Legal',
};

export function AppShell({
  currentView,
  onNavigate,
  onBack,
  canGoBack = false,
  onImportToGenerator,
  onOpenLegal,
  children,
}: AppShellProps) {
  const {
    profile,
    remainingCredits,
    credits,
    isAdmin,
    aiConfigured,
    serverReachable,
    recheckAiHealth,
    theme,
    setThemeMode,
    t,
    uiExtras,
    openSubscriptionModal,
    referralBonusNotice,
    dismissReferralBonusNotice,
    logout,
  } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navGroups: Array<{
    title: string;
    items: Array<{ view: AppView; label: string; icon: React.ReactNode; badge?: string }>;
  }> = [
    {
      title: t.sidebar.groupTools,
      items: [
        { view: 'dashboard', label: t.sidebar.dashboard, icon: <Home className="w-4 h-4" /> },
        { view: 'generator', label: t.sidebar.generator, icon: <Sparkles className="w-4 h-4" /> },
        { view: 'compliment', label: t.sidebar.compliment, icon: <Star className="w-4 h-4" />, badge: 'NEW' },
        { view: 'romantic', label: t.sidebar.romantic, icon: <Heart className="w-4 h-4" /> },
        { view: 'funny', label: t.sidebar.funny, icon: <Smile className="w-4 h-4" /> },
        { view: 'problem_solver', label: t.sidebar.problem_solver, icon: <Users className="w-4 h-4" /> },
        { view: 'psychology', label: t.sidebar.psychology, icon: <Brain className="w-4 h-4" /> },
        { view: 'screenshot', label: t.sidebar.screenshot, icon: <ImageIcon className="w-4 h-4" /> },
      ],
    },
    {
      title: t.sidebar.groupStudios,
      items: [
        { view: 'story', label: t.sidebar.story, icon: <Palette className="w-4 h-4" /> },
        { view: 'planner', label: t.sidebar.planner, icon: <Gift className="w-4 h-4" /> },
      ],
    },
    {
      title: t.sidebar.groupAccount,
      items: [
        { view: 'refer', label: t.sidebar.refer, icon: <Share2 className="w-4 h-4" />, badge: '+5' },
        { view: 'plans', label: t.sidebar.plans, icon: <Crown className="w-4 h-4" /> },
        { view: 'saved', label: t.sidebar.saved, icon: <Bookmark className="w-4 h-4" /> },
        { view: 'history', label: t.sidebar.history, icon: <History className="w-4 h-4" /> },
        { view: 'profile', label: t.sidebar.profile, icon: <User className="w-4 h-4" /> },
        ...(isAdmin
          ? [{ view: 'admin' as AppView, label: t.sidebar.admin, icon: <Shield className="w-4 h-4" /> }]
          : []),
      ],
    },
  ];

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F6F7FB] dark:bg-[#0D0E16] rw-ambient-canvas text-[#1E1F2E] dark:text-[#F3F4FF] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#151725] border-r border-slate-200/80 dark:border-[#262940]">
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200/80 dark:border-[#26233A]">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="font-display text-xl font-bold tracking-tight text-[#24213A] dark:text-white cursor-pointer"
          >
            Reply<span className="text-[#6C4CF1]">Wala</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.title}
              </div>
              {group.items.map((item) => {
                const active = currentView === item.view;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => handleNav(item.view)}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#6C4CF1] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-[#F8F7FF] dark:hover:bg-[#1E1B30] hover:text-[#24213A] dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200/80 dark:border-[#26233A] space-y-3">
          <div className="p-3 rounded-xl bg-[#F8F7FF] dark:bg-[#1D1A2E] border border-slate-200/70 dark:border-[#2B2742] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.sidebar.dailyCredits}</div>
              {credits?.plan === 'premium' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  PRO
                </span>
              )}
            </div>
            <div className="font-display text-lg font-bold tabular-nums text-[#24213A] dark:text-white">
              {remainingCredits}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                / {(credits?.dailyLimit ?? 10) + (credits?.bonusCredits ?? 0)} {t.sidebar.leftSuffix}
              </span>
            </div>
            {credits?.plan !== 'premium' && (
              <button
                type="button"
                onClick={() => openSubscriptionModal(remainingCredits <= 0 ? 'exhausted' : 'upgrade')}
                className="w-full py-1.5 px-2.5 rounded-lg bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Crown className="w-3 h-3" />
                {remainingCredits <= 0 ? uiExtras.rechargePro : uiExtras.viewProPlans}
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setThemeMode(theme === 'dark' ? 'light' : 'dark')}
              className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-[#26233A] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:border-[#6C4CF1]/50 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === 'dark' ? t.sidebar.light : t.sidebar.dark}
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                onNavigate('landing');
              }}
              className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-[#26233A] text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center justify-center gap-1.5 hover:text-red-600 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.sidebar.logout}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-20 lg:pb-8">
        {/* Top Context Header */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-[#F6F7FB]/90 dark:bg-[#0D0E16]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-[#262940] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="lg:hidden min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-[#26233A] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            {(currentView !== 'dashboard' || canGoBack) && (
              <button
                type="button"
                onClick={() => (onBack ? onBack() : onNavigate('dashboard'))}
                aria-label="Go back"
                className="min-h-[36px] px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-[#26233A] bg-white dark:bg-[#171525] hover:border-[#6C4CF1] text-xs font-semibold text-[#24213A] dark:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#6C4CF1]" />
                <span>{uiExtras.back}</span>
              </button>
            )}
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">
              <span className="hidden md:inline">ReplyWala</span>
              <span className="hidden md:inline mx-2" aria-hidden="true">/</span>
              <span className="font-semibold text-[#24213A] dark:text-white">
                {t.sidebar[currentView] || VIEW_LABELS[currentView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <LanguageSwitcher compact />
            </div>
            <div className="hidden sm:inline-flex">
              <SocialConnectButton
                compact
                onNavigate={onNavigate}
                onImportChatText={onImportToGenerator}
              />
            </div>
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => handleNav('refer')}
              title={t.sidebar.refer}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold tabular-nums cursor-pointer transition-colors border ${
                currentView === 'refer'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-300/60 dark:border-emerald-800/60 hover:bg-emerald-500/20'
              }`}
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>+5</span>
            </button>
            <button
              type="button"
              onClick={() => openSubscriptionModal(remainingCredits <= 0 ? 'exhausted' : 'upgrade')}
              title={t.sidebar.dailyCredits}
              className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold tabular-nums cursor-pointer transition-colors border ${
                remainingCredits <= 0 && credits?.plan !== 'premium'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300/70 dark:border-amber-700/60'
                  : 'bg-white dark:bg-[#171525] border-slate-200 dark:border-[#26233A] text-slate-700 dark:text-slate-200 hover:border-[#6C4CF1]'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0" />
              <span>{remainingCredits}</span>
              <span className="hidden xl:inline">{t.sidebar.creditsLeft}</span>
            </button>
            <button
              type="button"
              onClick={() => handleNav('generator')}
              className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.sidebar.newReply}</span>
              <span className="sm:hidden">{t.bottomNav.generate}</span>
            </button>
          </div>
        </header>

        {/* Mobile Slide-Out Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-[#151322] h-full flex flex-col p-4 z-10 border-r border-slate-200 dark:border-[#26233A]">
              <div className="flex items-center justify-between pb-4 mb-3 border-b border-slate-200 dark:border-[#26233A]">
                <span className="font-display text-lg font-bold">
                  Reply<span className="text-[#6C4CF1]">Wala</span>
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mb-3 pb-3 border-b border-slate-100 dark:border-[#26233A] flex items-center justify-between gap-2">
                <LanguageSwitcher compact />
                <PWAInstallButton compact />
              </div>
              <nav className="flex-1 space-y-4 overflow-y-auto pr-1">
                {navGroups.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {group.title}
                    </div>
                    {group.items.map((item) => {
                      const active = currentView === item.view;
                      return (
                        <button
                          key={item.view}
                          type="button"
                          onClick={() => handleNav(item.view)}
                          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                            active
                              ? 'bg-[#6C4CF1] text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-[#F8F7FF] dark:hover:bg-[#1E1B30]'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            {item.icon}
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>
              <div className="pt-3 border-t border-slate-200 dark:border-[#26233A] space-y-2.5">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <LanguageSwitcher compact />
                  <PWAInstallButton compact />
                </div>
                <div className="flex justify-center">
                  <SocialConnectButton
                    onNavigate={handleNav}
                    onImportChatText={(txt) => {
                      onImportToGenerator?.(txt);
                      setDrawerOpen(false);
                    }}
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setThemeMode(theme === 'dark' ? 'light' : 'dark')}
                    className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-[#26233A] text-xs font-medium cursor-pointer"
                  >
                    {theme === 'dark' ? t.sidebar.light : t.sidebar.dark}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      onNavigate('landing');
                    }}
                    className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-[#26233A] text-xs font-medium text-red-600 cursor-pointer"
                  >
                    {t.sidebar.logout}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* System Notices & Main Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8">
          {referralBonusNotice && (
            <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
                <span className="font-medium">{referralBonusNotice}</span>
              </div>
              <button
                type="button"
                onClick={dismissReferralBonusNotice}
                aria-label="Dismiss referral notice"
                className="p-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {aiConfigured === false && (
            <div className="mb-6 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-sm text-amber-900 dark:text-amber-200 flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <div className="font-semibold">
                    {serverReachable === false
                      ? 'Backend API / Netlify Function not deployed yet'
                      : 'AI connection not configured'}
                  </div>
                  <p className="text-xs mt-1 opacity-90 leading-relaxed">
                    {serverReachable === false
                      ? 'Push the updated project (with netlify.toml & netlify/functions) to GitHub and redeploy on Netlify so /api/* routes connect.'
                      : typeof window !== 'undefined' && window.location.hostname.includes('netlify')
                        ? 'Add GEMINI_API_KEY in Netlify → Site configuration → Environment variables, then trigger a fresh deploy in Netlify Deploys.'
                        : 'Gemini API credentials are not configured on the server yet. Add GEMINI_API_KEY in Settings > Secrets to enable live AI generation.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void recheckAiHealth()}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/40 hover:bg-amber-200/80 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Recheck
              </button>
            </div>
          )}

          {profile?.status === 'suspended' ? (
            <div className="bg-white dark:bg-[#171525] border border-red-200 dark:border-red-900/60 rounded-2xl p-8 text-center">
              <h2 className="font-display text-xl font-bold text-red-600 mb-2">
                Account Suspended
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Your account has been paused by an administrator. Please contact support@replywala.in for assistance.
              </p>
            </div>
          ) : (
            children
          )}

          {onOpenLegal && (
            <footer className="mt-10 pt-5 border-t border-slate-200/70 dark:border-[#26233A] flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span>© {new Date().getFullYear()} ReplyWala · Digital AI Service</span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <button type="button" onClick={() => onOpenLegal('privacy')} className="hover:text-[#6C4CF1] cursor-pointer">
                  Privacy
                </button>
                <button type="button" onClick={() => onOpenLegal('terms')} className="hover:text-[#6C4CF1] cursor-pointer">
                  Terms
                </button>
                <button type="button" onClick={() => onOpenLegal('refund')} className="hover:text-[#6C4CF1] cursor-pointer">
                  Refund &amp; Return
                </button>
                <button type="button" onClick={() => onOpenLegal('shipping')} className="hover:text-[#6C4CF1] cursor-pointer">
                  Delivery
                </button>
                <button type="button" onClick={() => onOpenLegal('disclaimer')} className="hover:text-[#6C4CF1] cursor-pointer">
                  Disclaimer
                </button>
                <button type="button" onClick={() => onOpenLegal('contact')} className="hover:text-[#6C4CF1] cursor-pointer">
                  Contact Us
                </button>
              </div>
            </footer>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (Home, Reply, Story, History, Profile) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#151322]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#26233A] grid grid-cols-5 items-center">
        {[
          { view: 'dashboard' as AppView, label: t.bottomNav.home, icon: Home },
          { view: 'generator' as AppView, label: t.bottomNav.generate, icon: Sparkles },
          { view: 'story' as AppView, label: t.bottomNav.story, icon: Palette },
          { view: 'history' as AppView, label: t.bottomNav.history, icon: History },
          { view: 'profile' as AppView, label: t.bottomNav.profile, icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = currentView === tab.view;
          return (
            <button
              key={tab.view}
              type="button"
              onClick={() => handleNav(tab.view)}
              className={`relative h-full flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                active ? 'text-[#6C4CF1]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#6C4CF1]" />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
