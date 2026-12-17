import React, { useEffect, useState } from 'react';
import { Check, Instagram, Send, Share2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  copyReplySafe,
  loadSocialPrefs,
  SOCIAL_PREFS_EVENT,
  SocialIntegrationPrefs,
} from '../lib/socialIntegration';

interface WhatsAppButtonProps {
  text: string;
  compact?: boolean;
}

export function WhatsAppButton({ text, compact = false }: WhatsAppButtonProps) {
  const { appLanguage, firebaseUser } = useAuth();
  const [prefs, setPrefs] = useState<SocialIntegrationPrefs>(() =>
    loadSocialPrefs(firebaseUser?.uid)
  );
  const [igCopied, setIgCopied] = useState(false);

  useEffect(() => {
    setPrefs(loadSocialPrefs(firebaseUser?.uid));
    const onPrefsChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<SocialIntegrationPrefs>).detail;
      if (detail) setPrefs(detail);
    };
    window.addEventListener(SOCIAL_PREFS_EVENT, onPrefsChanged);
    return () => window.removeEventListener(SOCIAL_PREFS_EVENT, onPrefsChanged);
  }, [firebaseUser?.uid]);

  if (!text.trim()) return null;

  const waHref = `https://wa.me/?text=${encodeURIComponent(text)}`;
  const igHref = 'https://www.instagram.com/direct/inbox/';
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const waLabel = compact
    ? 'WhatsApp'
    : appLanguage === 'Hindi'
    ? 'WhatsApp पर भेजें'
    : appLanguage === 'English'
    ? 'Send on WhatsApp'
    : 'WhatsApp Par Bhejo';

  const igLabel = igCopied
    ? appLanguage === 'Hindi'
      ? 'कॉपी हुआ! IG खोलें'
      : appLanguage === 'English'
      ? 'Copied! Paste in IG'
      : 'Copied! Paste IG'
    : compact
    ? 'Instagram'
    : appLanguage === 'Hindi'
    ? 'Instagram DM भेजें'
    : appLanguage === 'English'
    ? 'Send on Instagram'
    : 'Instagram DM Bhejo';

  const handleInstagramTap = () => {
    void copyReplySafe(text);
    setIgCopied(true);
    window.setTimeout(() => setIgCopied(false), 2200);
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({ text });
    } catch {
      // Ignore user-cancelled share sheet
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      {prefs.whatsappEnabled && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-[#16A34A]/10 hover:bg-[#16A34A]/20 text-[#15803D] dark:text-[#4ADE80] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{waLabel}</span>
        </a>
      )}

      {prefs.instagramEnabled && (
        <a
          href={igHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleInstagramTap}
          title="Copies this reply & opens Instagram Direct Inbox"
          className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-[#E1306C]/10 hover:bg-[#E1306C]/20 text-[#C13584] dark:text-[#F472B6] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          {igCopied ? (
            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
          ) : (
            <Instagram className="w-3.5 h-3.5" />
          )}
          <span>{igLabel}</span>
        </a>
      )}

      {canNativeShare && (
        <button
          type="button"
          onClick={handleNativeShare}
          aria-label="Share reply to any app"
          title="Share to WhatsApp, Instagram, Telegram..."
          className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1E1B30] hover:bg-[#6C4CF1]/10 text-slate-600 dark:text-slate-300 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Share2 className="w-3.5 h-3.5 text-[#6C4CF1]" />
          {!compact && <span>Share</span>}
        </button>
      )}
    </div>
  );
}
