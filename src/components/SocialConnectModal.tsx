import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Instagram,
  Link2,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  loadSocialPrefs,
  parseWhatsAppExportText,
  saveSocialPrefs,
  SOCIAL_PREFS_EVENT,
  SocialIntegrationPrefs,
} from '../lib/socialIntegration';
import { AppView } from '../types';

interface SocialConnectModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
  onImportChatText?: (chatText: string) => void;
}

export function SocialConnectModal({
  open,
  onClose,
  onNavigate,
  onImportChatText,
}: SocialConnectModalProps) {
  const { firebaseUser, appLanguage } = useAuth();
  const [prefs, setPrefs] = useState<SocialIntegrationPrefs>(() =>
    loadSocialPrefs(firebaseUser?.uid)
  );
  const [importStatus, setImportStatus] = useState('');
  const [importError, setImportError] = useState('');
  const waFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPrefs(loadSocialPrefs(firebaseUser?.uid));
  }, [firebaseUser?.uid, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const updatePref = (key: 'whatsappEnabled' | 'instagramEnabled', value: boolean) => {
    const next: SocialIntegrationPrefs = {
      ...prefs,
      [key]: value,
      updatedAt: Date.now(),
    };
    setPrefs(next);
    saveSocialPrefs(firebaseUser?.uid, next);
  };

  const handleWhatsAppTxtFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    setImportStatus('');

    if (file.size > 5 * 1024 * 1024) {
      setImportError('Chat export file is too large (max 5MB).');
      return;
    }

    try {
      const raw = await file.text();
      const parsed = parseWhatsAppExportText(raw);
      if (!parsed.trim()) {
        setImportError('Could not find readable messages in this file. Please pick a WhatsApp .txt export.');
        return;
      }
      if (onImportChatText) {
        onImportChatText(parsed);
        setImportStatus(
          appLanguage === 'Hindi'
            ? 'WhatsApp चैट सफलतापूर्वक लोड हो गई!'
            : appLanguage === 'English'
            ? 'WhatsApp chat imported into AI Reply Studio!'
            : 'WhatsApp chat Studio mein load ho gayi! Ab reply generate karein.'
        );
        window.setTimeout(() => {
          onClose();
        }, 700);
      }
    } catch {
      setImportError('Failed to read this file. Please choose a valid .txt WhatsApp export.');
    }
  };

  const titleText =
    appLanguage === 'Hindi'
      ? 'WhatsApp और Instagram कनेक्ट करें'
      : appLanguage === 'English'
      ? 'Connect WhatsApp & Instagram'
      : 'WhatsApp & Instagram Connect Karein';

  const subtitleText =
    appLanguage === 'Hindi'
      ? '1 क्लिक में दोनों ऐप्स से चैट लाएं और सीधे तैयार रिप्लाई भेजें।'
      : appLanguage === 'English'
      ? 'Import chats & send AI replies directly to WhatsApp and Instagram in one tap.'
      : '1 click mein chat import karein aur banaye hue replies seedha WhatsApp & Instagram par bhejein.';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#26233A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                {titleText}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{subtitleText}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {importStatus && (
            <div className="p-3 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/30 text-xs font-medium text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{importStatus}</span>
            </div>
          )}

          {importError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {importError}
            </div>
          )}

          {/* WhatsApp Card */}
          <div className="p-4 rounded-2xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#2B2742] space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#16A34A]/15 text-[#15803D] dark:text-[#4ADE80] flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-sm font-bold text-[#24213A] dark:text-white">
                    WhatsApp Quick Connect
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {prefs.whatsappEnabled
                      ? '1-Tap Send button har reply par ON hai'
                      : 'Shortcut abhi band hai — neeche se ON karein'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => updatePref('whatsappEnabled', !prefs.whatsappEnabled)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  prefs.whatsappEnabled
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] text-slate-700 dark:text-slate-200 hover:border-[#16A34A]'
                }`}
              >
                {prefs.whatsappEnabled ? 'Connected ✓' : 'Connect WhatsApp'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onImportChatText && (
                <button
                  type="button"
                  onClick={() => waFileInputRef.current?.click()}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] hover:border-[#16A34A] text-xs font-semibold text-[#24213A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#16A34A]" />
                  {appLanguage === 'Hindi'
                    ? 'WhatsApp चैट (.txt) इम्पोर्ट करें'
                    : appLanguage === 'English'
                    ? 'Import WhatsApp Chat (.txt)'
                    : 'WhatsApp Chat (.txt) Import Karein'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('screenshot');
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] hover:border-[#6C4CF1] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#6C4CF1]" />
                {appLanguage === 'Hindi'
                  ? 'WA स्क्रीनशॉट पढ़ें'
                  : appLanguage === 'English'
                  ? 'Read WA Screenshot'
                  : 'WA Screenshot Padhein'}
              </button>

              <a
                href="https://wa.me/"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] hover:border-[#16A34A] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <span>Open WhatsApp</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <input
              ref={waFileInputRef}
              type="file"
              accept=".txt,text/plain"
              onChange={handleWhatsAppTxtFile}
              className="hidden"
            />
          </div>

          {/* Instagram Card */}
          <div className="p-4 rounded-2xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#2B2742] space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#E1306C]/15 text-[#C13584] dark:text-[#F472B6] flex items-center justify-center">
                  <Instagram className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-sm font-bold text-[#24213A] dark:text-white">
                    Instagram DM &amp; Story Connect
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {prefs.instagramEnabled
                      ? '1-Tap Copy + IG DM button har reply par ON hai'
                      : 'Shortcut abhi band hai — neeche se ON karein'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => updatePref('instagramEnabled', !prefs.instagramEnabled)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  prefs.instagramEnabled
                    ? 'bg-[#C13584] text-white'
                    : 'bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] text-slate-700 dark:text-slate-200 hover:border-[#C13584]'
                }`}
              >
                {prefs.instagramEnabled ? 'Connected ✓' : 'Connect Instagram'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('screenshot');
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] hover:border-[#C13584] text-xs font-semibold text-[#24213A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#C13584]" />
                {appLanguage === 'Hindi'
                  ? 'IG DM स्क्रीनशॉट से रिप्लाई बनाएं'
                  : appLanguage === 'English'
                  ? 'Read IG DM Screenshot'
                  : 'IG DM Screenshot Padhein'}
              </button>

              <a
                href="https://www.instagram.com/direct/inbox/"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] hover:border-[#C13584] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <span>Open Instagram DM</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Honest Privacy Explanation */}
          <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-[#12101E] border border-slate-200/80 dark:border-[#26233A] text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#6C4CF1] shrink-0 mt-0.5" />
            <span>
              {appLanguage === 'Hindi'
                ? 'आपकी गोपनीयता सुरक्षित है: पर्सनल WhatsApp और Instagram चैट को कोई ऐप बैकग्राउंड में नहीं पढ़ सकता। ReplyWala 1-टैप सेंड, चैट एक्सपोर्ट (.txt) और स्क्रीनशॉट के ज़रिए तुरंत मदद करता है।'
                : appLanguage === 'English'
                ? '100% Private Workflow: Personal WhatsApp & Instagram accounts do not allow background inbox reading. ReplyWala connects via 1-tap direct send, WhatsApp .txt import, and private screenshot reading.'
                : '100% Private Connection: Personal WhatsApp aur Instagram chats background mein read nahi ki jaatin. ReplyWala aapko 1-Tap Send, WhatsApp .txt Chat Import, aur Screenshot Reading se turant connect karta hai.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SocialConnectButtonProps {
  onNavigate: (view: AppView) => void;
  onImportChatText?: (chatText: string) => void;
  compact?: boolean;
}

export function SocialConnectButton({
  onNavigate,
  onImportChatText,
  compact = false,
}: SocialConnectButtonProps) {
  const { firebaseUser, appLanguage } = useAuth();
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<SocialIntegrationPrefs>(() =>
    loadSocialPrefs(firebaseUser?.uid)
  );

  useEffect(() => {
    setPrefs(loadSocialPrefs(firebaseUser?.uid));
    const onPrefsChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<SocialIntegrationPrefs>).detail;
      if (detail) setPrefs(detail);
    };
    window.addEventListener(SOCIAL_PREFS_EVENT, onPrefsChanged);
    return () => window.removeEventListener(SOCIAL_PREFS_EVENT, onPrefsChanged);
  }, [firebaseUser?.uid]);

  const anyEnabled = prefs.whatsappEnabled || prefs.instagramEnabled;
  const label =
    appLanguage === 'Hindi'
      ? compact
        ? 'WhatsApp & IG'
        : 'WhatsApp & Instagram कनेक्ट करें'
      : appLanguage === 'English'
      ? compact
        ? 'WhatsApp & IG'
        : 'Connect WhatsApp & Instagram'
      : compact
      ? 'WhatsApp & IG'
      : 'Connect WhatsApp & IG';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#26233A] bg-white dark:bg-[#171525] hover:border-[#16A34A] text-xs font-semibold text-[#24213A] dark:text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        <span className="inline-flex items-center -space-x-1">
          <MessageCircle className="w-4 h-4 text-[#16A34A]" />
          <Instagram className="w-3.5 h-3.5 text-[#C13584]" />
        </span>
        <span>{label}</span>
        {anyEnabled && <span className="w-2 h-2 rounded-full bg-[#16A34A]" aria-hidden="true" />}
      </button>

      <SocialConnectModal
        open={open}
        onClose={() => setOpen(false)}
        onNavigate={onNavigate}
        onImportChatText={onImportChatText}
      />
    </>
  );
}
