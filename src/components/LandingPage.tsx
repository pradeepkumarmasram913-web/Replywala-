import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Copy,
  Check,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Moon,
  ShieldCheck,
  Smile,
  Sparkles,
  Sun,
  Brain,
  Menu,
  X,
} from 'lucide-react';
import {
  FAQ_ITEMS,
  LANDING_EXAMPLES,
  SAMPLE_TESTIMONIALS,
} from '../lib/constants';
import { useAuth } from '../context/AuthContext';
import { AppView } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import { MindSignalDecoder } from './MindSignalDecoder';
import { HeroReplyWorkbench } from './HeroReplyWorkbench';

import type { LegalSection } from './LegalModal';

interface LandingPageProps {
  onNavigate: (view: AppView) => void;
  onOpenLegal: (section: LegalSection) => void;
}

export function LandingPage({ onNavigate, onOpenLegal }: LandingPageProps) {
  const { isAuthenticated, pricing, theme, setThemeMode, t } = useAuth();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleCopyExample = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1600);
  };

  const primaryAction = () => {
    onNavigate(isAuthenticated ? 'generator' : 'signup');
  };

  return (
    <div id="home" className="min-h-screen bg-[#F6F7FB] dark:bg-[#0D0E16] rw-ambient-canvas text-[#1E1F2E] dark:text-[#F3F4FF] transition-colors">
      {/* Top Bar: Strictly 3 Zones */}
      <header className="sticky top-0 z-40 bg-[#F6F7FB]/90 dark:bg-[#0D0E16]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-[#262940]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Wordmark */}
          <a
            href="#home"
            className="font-display text-xl font-bold tracking-tight text-[#1E1F2E] dark:text-white whitespace-nowrap shrink-0"
          >
            Reply<span className="text-[#4F46E5]">Wala</span>
          </a>

          {/* Zone 2: Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#home" className="hover:text-[#6C4CF1] transition-colors whitespace-nowrap shrink-0">
              {t.nav.home}
            </a>
            <a href="#features" className="hover:text-[#6C4CF1] transition-colors whitespace-nowrap shrink-0">
              {t.nav.features}
            </a>
            <a href="#how-it-works" className="hover:text-[#6C4CF1] transition-colors whitespace-nowrap shrink-0">
              {t.nav.howItWorks}
            </a>
            <a href="#pricing" className="hover:text-[#6C4CF1] transition-colors whitespace-nowrap shrink-0">
              {t.nav.pricing}
            </a>
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'login')}
              className="hover:text-[#6C4CF1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? t.nav.dashboard : t.nav.login}
            </button>
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={primaryAction}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? t.nav.openStudio : t.nav.getStarted}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-[#26233A] text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-[#26233A] bg-white dark:bg-[#171525] px-4 py-4 space-y-2">
            <div className="pb-2 flex items-center justify-between gap-2 flex-wrap">
              <LanguageSwitcher />
              <PWAInstallButton compact />
            </div>
            <a href="#home" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 text-sm font-medium">
              {t.nav.home}
            </a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 text-sm font-medium">
              {t.nav.features}
            </a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 text-sm font-medium">
              {t.nav.howItWorks}
            </a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 text-sm font-medium">
              {t.nav.pricing}
            </a>
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(isAuthenticated ? 'dashboard' : 'login');
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-[#26233A] text-sm font-medium cursor-pointer"
              >
                {isAuthenticated ? t.nav.dashboard : t.nav.login}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  primaryAction();
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#6C4CF1] text-white text-sm font-medium cursor-pointer"
              >
                {t.nav.getStarted}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section: Big Centered Screenshot AI Workbench */}
      <div className="bg-[radial-gradient(ellipse_at_top,_rgba(236,72,153,0.08),_transparent_60%),radial-gradient(ellipse_at_bottom_right,_rgba(108,76,241,0.08),_transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(236,72,153,0.14),_transparent_60%),radial-gradient(ellipse_at_bottom_right,_rgba(108,76,241,0.14),_transparent_60%)]">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-12 lg:pb-16 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <LanguageSwitcher />
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span>{t.hero.point1}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{t.hero.point2}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{t.hero.point3}</span>
            </div>
          </div>

          <HeroReplyWorkbench onNavigate={onNavigate} />

          {/* Concise Editorial Overview & Pro Tip */}
          <div className="max-w-4xl mx-auto pt-4 space-y-6">
            <div className="grid md:grid-cols-2 gap-6 pt-6 border-t border-slate-200/80 dark:border-[#262940]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1E1F2E] dark:text-white mb-2">
                  ReplyWala Screenshot AI Analyzer
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  WhatsApp chat, Instagram story, ya Tinder / Bumble / Hinge profile ka screenshot upload ya paste karein. AI photo aur context dekh kar — sirf text nahi — bilkul natural Hinglish ya casual English replies aur respectful tarif banata hai.
                </p>
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#1E1F2E] dark:text-white mb-2">
                  Why Screenshot AI works better
                </h2>
                <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  <li><strong>Dating Profile Openers:</strong> Photo vibe aur bio dekh kar stand-out pehla message.</li>
                  <li><strong>Dry Text Rescuer:</strong> &ldquo;Hmm / Ok&rdquo; chats ko playful aur smart tareeke se revive karein.</li>
                  <li><strong>Story Tarif:</strong> Kisi ki bhi photo ya IG story par classy, genuine compliment.</li>
                </ul>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-900/50 text-xs sm:text-sm text-indigo-950 dark:text-indigo-200 leading-relaxed">
              <strong>Pro Tip:</strong> Image save karne ki bhi zaroorat nahi — desktop par <span className="font-mono font-semibold">Win+Shift+S</span> ya <span className="font-mono font-semibold">Cmd+Shift+4</span> se screenshot lekar seedha is page par <span className="font-mono font-semibold">Ctrl+V</span> / <span className="font-mono font-semibold">Cmd+V</span> paste kar dein.
            </div>
          </div>
        </section>
      </div>

      {/* Example Conversation Cards */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
            {t.sections.showcaseEyebrow}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#24213A] dark:text-white">
            {t.sections.showcaseTitle}
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {LANDING_EXAMPLES.map((item, idx) => (
            <div
              key={item.category}
              className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 flex flex-col justify-between transition-colors hover:border-[#6C4CF1]/40"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-4">
                  <span className="font-semibold text-[#24213A] dark:text-white">{item.category}</span>
                  <span>{item.language}</span>
                </div>
                <div className="mb-4 pb-4 border-b border-slate-100 dark:border-[#26233A]">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Their message</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">&ldquo;{item.incoming}&rdquo;</p>
                </div>
                <div>
                  <p className="text-xs text-[#6C4CF1] dark:text-[#A78BFA] mb-1">ReplyWala suggestion</p>
                  <p className="text-sm text-[#24213A] dark:text-slate-100 leading-relaxed">{item.reply}</p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-[#26233A] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyExample(item.reply, idx)}
                  className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#6C4CF1] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedIdx === idx ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy reply
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={primaryAction}
                  className="text-xs font-medium text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                >
                  Try yours
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live Interactive Yes / No Mind & Signal Check */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12">
        <MindSignalDecoder
          onDeepAnalyze={() => onNavigate(isAuthenticated ? 'psychology' : 'signup')}
        />
      </section>

      {/* How ReplyWala Works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
        <div className="grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-2xl overflow-hidden border border-slate-200/80 dark:border-[#26233A] bg-gradient-to-br from-[#F3E8FF] to-[#FCE7F3] dark:from-[#1B182C] dark:to-[#23192D] min-h-[280px]">
              <img
                src="/src/assets/images/feature_workspace_desk_1797226920357.jpg"
                alt="Minimalist desk setup with smartphone, coffee cup, and notebook"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
              {t.sections.howEyebrow}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#24213A] dark:text-white mb-8">
              {t.sections.howTitle}
            </h2>

            <div className="grid sm:grid-cols-2 gap-6">
              {[
                {
                  step: '01. Share Context',
                  title: 'Enter your conversation or upload a screenshot',
                  body: 'Paste the last few texts or upload a PNG/JPG chat screenshot. You can edit extracted text before sending.',
                },
                {
                  step: '02. Set Situation',
                  title: 'Choose your situation & language',
                  body: 'Pick who sent the last message, your relationship context, and Hinglish, Hindi, or English.',
                },
                {
                  step: '03. Understand Tone',
                  title: 'AI understands the context',
                  body: 'ReplyWala evaluates emotional cues and conversation pacing without jumping to false assumptions.',
                },
                {
                  step: '04. Reply Naturally',
                  title: 'Get personalized reply suggestions',
                  body: 'Receive Romantic, Funny, Emotional, and Smart options you can refine, copy, or save to Favorites.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6"
                >
                  <p className="text-xs font-mono font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
                    {item.step}
                  </p>
                  <h3 className="font-display text-base font-semibold text-[#24213A] dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Bento Section */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
            {t.sections.featuresEyebrow}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#24213A] dark:text-white">
            {t.sections.featuresTitle}
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          <div className="md:col-span-2 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-7">
            <div className="w-10 h-10 rounded-xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center mb-4">
              <MessageCircle className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#24213A] dark:text-white mb-2">
              Beyond Generic AI: Person Playbooks, Timing &amp; Next-Move Predictor
            </h3>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Unlike regular chatbots that write stiff essays, ReplyWala remembers who you&apos;re texting, matches real Indian WhatsApp rhythm, tells you when to reply, warns what NOT to send, and prepares your 2nd follow-up move.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-7">
            <div className="w-10 h-10 rounded-xl bg-[#F472B6]/15 text-[#F472B6] flex items-center justify-center mb-4">
              <Heart className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#24213A] dark:text-white mb-2">
              20 Relationship Problem Guides
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Navigate seen-no-reply, misunderstandings, long-distance stress, or &ldquo;We need to talk&rdquo; with healthy, non-manipulative guidance.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-7">
            <div className="w-10 h-10 rounded-xl bg-[#A78BFA]/15 text-[#6C4CF1] dark:text-[#A78BFA] flex items-center justify-center mb-4">
              <ImageIcon className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#24213A] dark:text-white mb-2">
              Privacy-First Screenshot Analyzer
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Upload PNG or JPG screenshots to extract chronological chat turns, edit sensitive text, and generate context-aware replies without storing images.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-7">
            <div className="w-10 h-10 rounded-xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center mb-4">
              <Brain className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#24213A] dark:text-white mb-2">
              Conversation Psychology Insights
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Understand tone, emotional words, and possible misunderstandings—framed responsibly as possibilities, never mind-reading claims.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-7">
            <div className="w-10 h-10 rounded-xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center mb-4">
              <Smile className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#24213A] dark:text-white mb-2">
              Dedicated Romantic &amp; Funny Modes
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              23 curated occasions from First Love and Long Distance check-ins to friendly comebacks for &ldquo;Hmm&rdquo; and &ldquo;Okay&rdquo;.
            </p>
          </div>
        </div>
      </section>

      {/* Sample Testimonials Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-sm font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
              Sample User Stories (Illustrative Examples)
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#24213A] dark:text-white">
              How Young Indians Use ReplyWala Everyday
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
            Note: These are clearly marked sample stories illustrating typical scenarios until verified community reviews are published.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {SAMPLE_TESTIMONIALS.map((t) => (
            <div
              key={t.name}
              className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 flex flex-col justify-between"
            >
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed mb-6">
                &ldquo;{t.quote}&rdquo;
              </p>
              <div className="flex items-center gap-3 pt-4 border-t border-slate-100 dark:border-[#26233A]">
                <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                  <img
                    src={t.avatar}
                    alt={t.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#24213A] dark:text-white truncate">
                    {t.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {t.role}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Generic Chatbot vs ReplyWala Comparison */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="max-w-2xl mb-8">
          <p className="text-sm font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
            {t.sections.compareEyebrow}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#24213A] dark:text-white">
            {t.sections.compareTitle}
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white/70 dark:bg-[#141221] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Regular Generic AI Chatbot
            </div>
            <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-[#1B182B] text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              &ldquo;I completely understand that you are busy right now! Please take your time and let me know whenever you are free to catch up. 😊&rdquo;
            </div>
            <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400 list-disc pl-5">
              <li>Sounds stiff, formal, and instantly looks copied from AI</li>
              <li>Doesn&apos;t know your crush or partner&apos;s dry texting habits</li>
              <li>Zero warning on send timing or what mistake to avoid</li>
              <li>Leaves you stuck again when they reply &ldquo;Hmm&rdquo;</li>
            </ul>
          </div>

          <div className="bg-white dark:bg-[#171525] border-2 border-[#6C4CF1]/50 rounded-2xl p-6 space-y-4">
            <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
              ReplyWala Studio
            </div>
            <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-[#6C4CF1]/20 text-sm text-[#24213A] dark:text-slate-100 leading-relaxed">
              &ldquo;Cool, kaam nipta le. Free ho toh ping kar dena 👍&rdquo;
            </div>
            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-200 list-disc pl-5">
              <li>Matches real Indian WhatsApp cadence across 11 Indian languages (Hinglish, Hindi, Marathi, Gujarati, Punjabi, Bengali, Tamil, Telugu, Kannada, Malayalam &amp; English)</li>
              <li>Remembers each person via saved Person Playbooks</li>
              <li>Includes Send Timing, Mistake Blocker &amp; Live Chat Preview</li>
              <li>Gives your ready 2nd-message reply before they even respond</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
            {t.sections.pricingEyebrow}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#24213A] dark:text-white mb-2">
            {t.sections.pricingTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t.sections.pricingSubtitle}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-4xl">
          {/* Free Plan */}
          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <div className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">
                For Everyday Chats
              </div>
              <h3 className="font-display text-2xl font-bold text-[#24213A] dark:text-white mb-4">
                Free Plan
              </h3>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="font-display text-4xl font-bold tabular-nums text-[#24213A] dark:text-white">
                  ₹{pricing.freePriceInr}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">/ month</span>
              </div>

              <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300 mb-8">
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span className="tabular-nums">{pricing.freeDailyCredits} AI reply generations per day</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>Romantic, Funny, Emotional &amp; Smart tones</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>11 Indian Languages (Hinglish, Hindi, Marathi, Tamil &amp; more)</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>Private conversation history &amp; favorites</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={primaryAction}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-[#34304D] hover:border-[#6C4CF1] text-sm font-semibold text-[#24213A] dark:text-white transition-colors cursor-pointer"
            >
              Start Free
            </button>
          </div>

          {/* Premium Plan */}
          <div className="bg-white dark:bg-[#171525] border-2 border-[#6C4CF1] rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <div className="text-sm font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-1">
                For Deep Clarity &amp; High Usage
              </div>
              <h3 className="font-display text-2xl font-bold text-[#24213A] dark:text-white mb-4">
                Premium Plan
              </h3>
              <div className="flex items-baseline gap-2 mb-6">
                <span className="font-display text-4xl font-bold tabular-nums text-[#24213A] dark:text-white">
                  ₹{pricing.premiumMonthlyPriceInr}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  / month (or ₹{pricing.premiumYearlyPriceInr}/yr)
                </span>
              </div>

              <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300 mb-8">
                <li className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#6C4CF1] shrink-0" />
                  <span className="tabular-nums">{pricing.premiumDailyCredits} AI playbook generations per day</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#6C4CF1] shrink-0" />
                  <span>Unlimited Person Playbooks, Timing &amp; Mistake Blocker</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#6C4CF1] shrink-0" />
                  <span>Full Chat Screenshot OCR &amp; 2nd-Message Predictor</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#6C4CF1] shrink-0" />
                  <span>Interactive Conversation Psychology &amp; Draft Fixer</span>
                </li>
              </ul>
            </div>

            {pricing.paymentsEnabled || Boolean(pricing.upiId) ? (
              <button
                type="button"
                onClick={() => onNavigate(isAuthenticated ? 'plans' : 'signup')}
                className="w-full min-h-[46px] rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Choose Pro Plan
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? 'plans' : 'signup')}
                  className="w-full min-h-[46px] rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Start {pricing.freeDailyCredits} Free Uses &amp; See Plans
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
        <div className="mb-8">
          <p className="text-sm font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-2">FAQ</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#24213A] dark:text-white">
            Common Questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-display text-base font-semibold text-[#24213A] dark:text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 dark:border-[#26233A] bg-white dark:bg-[#131120]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="font-display text-lg font-bold text-[#24213A] dark:text-white">
              Reply<span className="text-[#6C4CF1]">Wala</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Har Conversation Ka Perfect Reply · © {new Date().getFullYear()} ReplyWala
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-[#6C4CF1] cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-[#6C4CF1] cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('refund')}
              className="hover:text-[#6C4CF1] cursor-pointer"
            >
              Refund &amp; Return Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('shipping')}
              className="hover:text-[#6C4CF1] cursor-pointer"
            >
              Delivery Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('disclaimer')}
              className="hover:text-[#6C4CF1] cursor-pointer"
            >
              Disclaimer
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('contact')}
              className="hover:text-[#6C4CF1] cursor-pointer"
            >
              Contact Us
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('about')}
              className="hover:text-[#6C4CF1] cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => setThemeMode(theme === 'dark' ? 'light' : 'dark')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#26233A] text-xs font-medium cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
