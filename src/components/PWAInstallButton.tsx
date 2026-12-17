import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { appLanguage } = useAuth();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const label =
    appLanguage === 'Hindi'
      ? compact
        ? 'ऐप इंस्टॉल'
        : 'फोन ऐप इंस्टॉल करें'
      : appLanguage === 'English'
      ? compact
        ? 'Install App'
        : 'Install Phone App'
      : compact
      ? 'Install App'
      : 'Phone App Install Karein';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#6C4CF1]/40 bg-[#6C4CF1]/10 hover:bg-[#6C4CF1]/20 text-[#6C4CF1] dark:text-[#A78BFA] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#2B2742] bg-white dark:bg-[#171525] hover:border-[#6C4CF1] text-xs font-semibold text-[#24213A] dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#6C4CF1]" />
          <span>{label}</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                  {appLanguage === 'Hindi'
                    ? 'iPhone / iPad पर इंस्टॉल करें'
                    : appLanguage === 'English'
                    ? 'Install on iPhone / iPad'
                    : 'iPhone / iPad Par App Lagayein'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close"
                  className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5">
                {appLanguage === 'Hindi' ? (
                  <>
                    1. Safari में नीचे <strong>Share</strong> आइकन दबाएं।<br />
                    2. स्क्रॉल करके <strong>Add to Home Screen</strong> चुनें।
                  </>
                ) : appLanguage === 'English' ? (
                  <>
                    1. Tap the <strong>Share</strong> button in your Safari toolbar.<br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                ) : (
                  <>
                    1. Safari toolbar mein <strong>Share</strong> button dabayein.<br />
                    2. Niche scroll karke <strong>Add to Home Screen</strong> par tap karein.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[40px] rounded-xl bg-[#6C4CF1] text-white text-xs font-semibold cursor-pointer"
              >
                {appLanguage === 'Hindi' ? 'ठीक है' : appLanguage === 'English' ? 'Got it' : 'Samajh Gaya'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { appLanguage } = useAuth();

  if (isOnline) return null;

  const text =
    appLanguage === 'Hindi'
      ? 'ऑफ़लाइन मोड — सेव किया हुआ डेटा उपलब्ध है'
      : appLanguage === 'English'
      ? 'Offline Mode — Viewing cached app shell'
      : 'Offline Mode — Internet band hai, purana data dikh raha hai';

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}
