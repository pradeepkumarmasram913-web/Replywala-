import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  claimPendingReferrerRewards,
  claimReferralCode,
  ensureUserDocuments,
  ensureUserReferralCode,
  fetchPricingConfig,
  getRemainingCredits,
  getTodayYmd,
  normalizeReferralCode,
  PENDING_REFERRAL_STORAGE_KEY,
  updateUserPreferences,
} from '../lib/db';
import { checkAiHealth, fetchSupportedLanguagesApi, GatewayMode, SupportedLanguageMeta, syncLanguagePreferenceApi } from '../lib/aiClient';
import { DEFAULT_PRICING } from '../lib/constants';
import {
  AppStrings,
  getAppStrings,
  getLanguageHtmlCode,
  getLocalizedUiExtras,
  isValidLanguageOption,
  LocalizedUiExtras,
} from '../lib/i18n';
import { LanguageOption, PricingConfig, SubscriptionRecord, ThemeOption, UsageCredits, UserAccount, UserProfile } from '../types';

export type SubscriptionModalReason = 'exhausted' | 'upgrade';

interface AuthContextValue {
  firebaseUser: User | null;
  isAuthenticated: boolean;
  authReady: boolean;
  account: UserAccount | null;
  profile: UserProfile | null;
  credits: UsageCredits | null;
  subscription: SubscriptionRecord | null;
  remainingCredits: number;
  isAdmin: boolean;
  pricing: PricingConfig;
  aiConfigured: boolean | null;
  serverReachable: boolean | null;
  recheckAiHealth: () => Promise<void>;
  gatewayConfigured: boolean;
  gatewayMode: GatewayMode;
  theme: 'light' | 'dark';
  setThemeMode: (mode: ThemeOption) => void;
  appLanguage: LanguageOption;
  setAppLanguage: (lang: LanguageOption) => void;
  t: AppStrings;
  uiExtras: LocalizedUiExtras;
  supportedLanguages: SupportedLanguageMeta[];
  subscriptionModalOpen: boolean;
  subscriptionModalReason: SubscriptionModalReason;
  openSubscriptionModal: (reason?: SubscriptionModalReason) => void;
  closeSubscriptionModal: () => void;
  requireCreditOrOpenPlans: () => boolean;
  pendingReferralCode: string;
  setPendingReferralCode: (code: string) => void;
  referralBonusNotice: string | null;
  dismissReferralBonusNotice: () => void;
  refreshUserData: (signupMeta?: {
    fullName?: string;
    ageConfirmed?: boolean;
    termsAccepted?: boolean;
  }) => Promise<void>;
  refreshPricing: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function resolveTheme(pref: ThemeOption): 'light' | 'dark' {
  if (pref === 'dark') return 'dark';
  if (pref === 'light') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function parseSavedLanguage(raw: string | null): LanguageOption | null {
  return isValidLanguageOption(raw) ? raw : null;
}

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore restricted storage in strict privacy browsers / iframes
  }
}

function safeStorageRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore restricted storage
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [credits, setCredits] = useState<UsageCredits | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pricing, setPricing] = useState<PricingConfig>(DEFAULT_PRICING);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [serverReachable, setServerReachable] = useState<boolean | null>(null);
  const [gatewayConfigured, setGatewayConfigured] = useState<boolean>(false);
  const [gatewayMode, setGatewayMode] = useState<GatewayMode>('none');
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState(false);
  const [subscriptionModalReason, setSubscriptionModalReason] =
    useState<SubscriptionModalReason>('upgrade');
  const [referralBonusNotice, setReferralBonusNotice] = useState<string | null>(null);
  const [pendingReferralCode, setPendingReferralCodeState] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = normalizeReferralCode(params.get('ref') || '');
      if (/^[A-Z0-9]{6,20}$/.test(fromUrl)) {
        localStorage.setItem(PENDING_REFERRAL_STORAGE_KEY, fromUrl);
        params.delete('ref');
        const nextQuery = params.toString();
        const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
        return fromUrl;
      }
      return normalizeReferralCode(localStorage.getItem(PENDING_REFERRAL_STORAGE_KEY) || '');
    } catch {
      return '';
    }
  });
  const prevRemainingRef = useRef<number | null>(null);

  const setPendingReferralCode = useCallback((code: string) => {
    const clean = normalizeReferralCode(code);
    setPendingReferralCodeState(clean);
    if (clean) {
      safeStorageSet(PENDING_REFERRAL_STORAGE_KEY, clean);
    } else {
      safeStorageRemove(PENDING_REFERRAL_STORAGE_KEY);
    }
  }, []);

  const dismissReferralBonusNotice = useCallback(() => {
    setReferralBonusNotice(null);
  }, []);

  const [themePref, setThemePref] = useState<ThemeOption>(() => {
    const saved = safeStorageGet('replywala_theme');
    return saved === 'dark' || saved === 'light' || saved === 'system' ? saved : 'light';
  });
  const [appLanguage, setAppLanguageState] = useState<LanguageOption>(() => {
    return parseSavedLanguage(safeStorageGet('replywala_language')) || 'Hinglish';
  });
  const [supportedLanguages, setSupportedLanguages] = useState<SupportedLanguageMeta[]>([]);

  const theme = resolveTheme(themePref);
  const t = getAppStrings(appLanguage);
  const uiExtras = getLocalizedUiExtras(appLanguage);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.lang = appLanguage;
    root.lang = getLanguageHtmlCode(appLanguage);
  }, [appLanguage]);

  const setThemeMode = useCallback((mode: ThemeOption) => {
    setThemePref(mode);
    safeStorageSet('replywala_theme', mode);
  }, []);

  const setAppLanguage = useCallback(
    (lang: LanguageOption) => {
      setAppLanguageState(lang);
      safeStorageSet('replywala_language', lang);
      safeStorageSet('replywala_lang_explicit', '1');
      const user = auth.currentUser;
      if (user && user.emailVerified) {
        setProfile((prev) => (prev ? { ...prev, languagePreference: lang } : prev));
        void updateUserPreferences(user.uid, { languagePreference: lang }).catch(() => {
          // Non-fatal if background sync fails
        });
        void syncLanguagePreferenceApi(lang).catch(() => {
          // Non-fatal if backend sync fails
        });
      }
    },
    []
  );

  const openSubscriptionModal = useCallback((reason: SubscriptionModalReason = 'upgrade') => {
    setSubscriptionModalReason(reason);
    setSubscriptionModalOpen(true);
  }, []);

  const closeSubscriptionModal = useCallback(() => {
    setSubscriptionModalOpen(false);
  }, []);

  const requireCreditOrOpenPlans = useCallback(() => {
    if (getRemainingCredits(credits) <= 0) {
      setSubscriptionModalReason('exhausted');
      setSubscriptionModalOpen(true);
      return false;
    }
    return true;
  }, [credits]);

  const refreshPricing = useCallback(async () => {
    const cfg = await fetchPricingConfig();
    setPricing(cfg);
  }, []);

  const refreshUserData = useCallback(
    async (signupMeta?: {
      fullName?: string;
      ageConfirmed?: boolean;
      termsAccepted?: boolean;
    }) => {
      const user = auth.currentUser;
      setFirebaseUser(user);
      if (!user || !user.emailVerified) {
        setAccount(null);
        setProfile(null);
        setCredits(null);
        setSubscription(null);
        setIsAdmin(false);
        prevRemainingRef.current = null;
        return;
      }
      const data = await ensureUserDocuments(user, signupMeta);
      let latestCredits = data.credits;

      // Settle referral code creation, pending referrer rewards, and pending ?ref= claim
      try {
        await ensureUserReferralCode(user.uid, data.profile.fullName);
        let bonusJustAdded = 0;

        const storedPending = normalizeReferralCode(
          safeStorageGet(PENDING_REFERRAL_STORAGE_KEY) || ''
        );
        if (/^[A-Z0-9]{6,20}$/.test(storedPending)) {
          try {
            const res = await claimReferralCode({
              refereeUid: user.uid,
              refereeName: data.profile.fullName,
              rawCode: storedPending,
            });
            bonusJustAdded += res.awardedCredits;
          } catch {
            // Invalid, self-referral, or already claimed — clear stored pending code
          } finally {
            safeStorageRemove(PENDING_REFERRAL_STORAGE_KEY);
            setPendingReferralCodeState('');
          }
        }

        const referrerAwarded = await claimPendingReferrerRewards(user.uid);
        bonusJustAdded += referrerAwarded;

        if (bonusJustAdded > 0) {
          const freshSnap = await getDoc(doc(db, 'usage_credits', user.uid));
          if (freshSnap.exists()) {
            latestCredits = freshSnap.data() as UsageCredits;
          }
          setReferralBonusNotice(
            `Badhai ho! Refer & Earn se +${bonusJustAdded} Free AI Credits aapke account mein add ho gaye!`
          );
        }
      } catch {
        // Non-blocking referral settlement
      }

      const nextRemaining = getRemainingCredits(latestCredits);
      const prevRemaining = prevRemainingRef.current;

      setAccount(data.account);
      setProfile(data.profile);
      setCredits(latestCredits);
      setSubscription(data.subscription);
      setIsAdmin(data.isAdmin);
      prevRemainingRef.current = nextRemaining;

      // Immediately show full Subscription Plan modal as soon as 10 free uses are exhausted
      if (
        prevRemaining !== null &&
        prevRemaining > 0 &&
        nextRemaining <= 0 &&
        latestCredits.plan === 'free'
      ) {
        setSubscriptionModalReason('exhausted');
        setSubscriptionModalOpen(true);
      }

      if (data.profile.themePreference) {
        setThemePref(data.profile.themePreference);
        safeStorageSet('replywala_theme', data.profile.themePreference);
      }
      const localExplicit = safeStorageGet('replywala_lang_explicit') === '1';
      const localLang = parseSavedLanguage(safeStorageGet('replywala_language'));
      if ((!localExplicit || !localLang) && data.profile.languagePreference) {
        setAppLanguageState(data.profile.languagePreference);
        safeStorageSet('replywala_language', data.profile.languagePreference);
        void syncLanguagePreferenceApi(data.profile.languagePreference).catch(() => {});
      } else if (localLang) {
        if (localLang !== data.profile.languagePreference) {
          void updateUserPreferences(user.uid, { languagePreference: localLang }).catch(() => {});
        }
        void syncLanguagePreferenceApi(localLang).catch(() => {});
      }
    },
    []
  );

  const recheckAiHealth = useCallback(async () => {
    const h = await checkAiHealth();
    setAiConfigured(h.aiConfigured);
    setServerReachable(h.serverReachable);
    setGatewayConfigured(Boolean(h.gatewayConfigured));
    setGatewayMode(h.gatewayMode ?? (h.gatewayConfigured ? 'live' : 'none'));
  }, []);

  useEffect(() => {
    refreshPricing();
    void recheckAiHealth();
    fetchSupportedLanguagesApi().then((langs) => {
      if (langs.length > 0) setSupportedLanguages(langs);
    });
  }, [refreshPricing, recheckAiHealth]);

  useEffect(() => {
    const syncIfNewDay = () => {
      if (
        document.visibilityState === 'visible' &&
        auth.currentUser?.emailVerified &&
        credits &&
        credits.lastResetDate !== getTodayYmd()
      ) {
        void refreshUserData().catch(() => {});
      }
    };
    if (auth.currentUser?.emailVerified && credits && credits.lastResetDate !== getTodayYmd()) {
      void refreshUserData().catch(() => {});
    }
    document.addEventListener('visibilitychange', syncIfNewDay);
    return () => document.removeEventListener('visibilitychange', syncIfNewDay);
  }, [credits, refreshUserData]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      let activeUser = user;
      if (activeUser && !activeUser.emailVerified) {
        try {
          if (activeUser.email) {
            safeStorageSet('replywala_pending_email', activeUser.email);
          }
          await activeUser.reload();
          activeUser = auth.currentUser;
          if (activeUser?.emailVerified) {
            await activeUser.getIdToken(true);
            safeStorageRemove('replywala_pending_email');
          }
        } catch (err) {
          const code = (err as { code?: string })?.code || '';
          const msg = err instanceof Error ? err.message : String(err);
          if (
            code === 'auth/user-token-expired' ||
            code === 'auth/invalid-user-token' ||
            code === 'auth/user-disabled' ||
            msg.includes('user-token-expired')
          ) {
            try {
              await signOut(auth);
            } catch {
              // Ignore signOut cleanup errors
            }
            activeUser = null;
          } else {
            console.error('Failed reloading unverified user state:', err);
          }
        }
      } else if (activeUser?.emailVerified) {
        safeStorageRemove('replywala_pending_email');
      }

      setFirebaseUser(activeUser);
      if (activeUser && activeUser.emailVerified) {
        try {
          await refreshUserData();
        } catch (err) {
          console.error('Failed loading user profile:', err);
        }
      } else {
        setAccount(null);
        setProfile(null);
        setCredits(null);
        setSubscription(null);
        setIsAdmin(false);
        prevRemainingRef.current = null;
      }
      setAuthReady(true);
    });
    return unsub;
  }, [refreshUserData]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setAccount(null);
    setProfile(null);
    setCredits(null);
    setSubscription(null);
    setIsAdmin(false);
    setSubscriptionModalOpen(false);
    prevRemainingRef.current = null;
  }, []);

  const isAuthenticated = Boolean(firebaseUser && firebaseUser.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        isAuthenticated,
        authReady,
        account,
        profile,
        credits,
        subscription,
        remainingCredits: getRemainingCredits(credits),
        isAdmin,
        pricing,
        aiConfigured,
        serverReachable,
        recheckAiHealth,
        gatewayConfigured,
        gatewayMode,
        theme,
        setThemeMode,
        appLanguage,
        setAppLanguage,
        t,
        uiExtras,
        supportedLanguages,
        subscriptionModalOpen,
        subscriptionModalReason,
        openSubscriptionModal,
        closeSubscriptionModal,
        requireCreditOrOpenPlans,
        pendingReferralCode,
        setPendingReferralCode,
        referralBonusNotice,
        dismissReferralBonusNotice,
        refreshUserData,
        refreshPricing,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
