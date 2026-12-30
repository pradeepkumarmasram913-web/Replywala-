import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Mail,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  MessageCircle,
  Instagram,
  RefreshCw,
  Ticket,
} from 'lucide-react';
import { auth, googleProvider, configureAuthPersistence } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { normalizeReferralCode } from '../lib/db';
import { AppView } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';

interface AuthViewsProps {
  mode: 'login' | 'signup';
  onNavigate: (view: AppView) => void;
  onOpenLegal: (section: 'privacy' | 'terms') => void;
}

export function AuthViews({ mode, onNavigate, onOpenLegal }: AuthViewsProps) {
  const {
    firebaseUser,
    refreshUserData,
    logout,
    appLanguage,
    t,
    pendingReferralCode,
    setPendingReferralCode,
  } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem('replywala_pending_email') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorType, setErrorType] = useState<'' | 'invalid-credential' | 'email-in-use'>('');
  const [infoMsg, setInfoMsg] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const autoCheckingRef = useRef(false);

  const activeUnverifiedUser = firebaseUser && !firebaseUser.emailVerified ? firebaseUser : null;
  const activeVerificationEmail = (activeUnverifiedUser?.email || email || '').trim();
  const isGmailPending = /@(gmail|googlemail)\.com$/i.test(activeVerificationEmail);
  const showVerificationScreen = Boolean(activeUnverifiedUser || (needsVerification && auth.currentUser && !auth.currentUser.emailVerified));

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const sendVerificationEmailSafe = useCallback(async (user: User) => {
    try {
      const continueUrl =
        typeof window !== 'undefined' && window.location?.origin
          ? `${window.location.origin}/`
          : undefined;
      if (continueUrl && /^https?:\/\//i.test(continueUrl)) {
        await sendEmailVerification(user, {
          url: continueUrl,
          handleCodeInApp: false,
        });
        return;
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code !== 'auth/unauthorized-continue-uri' &&
        code !== 'auth/invalid-continue-uri' &&
        code !== 'auth/missing-continue-uri'
      ) {
        throw err;
      }
    }
    await sendEmailVerification(user);
  }, []);

  const isExpiredTokenError = (err: unknown): boolean => {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    return (
      code === 'auth/user-token-expired' ||
      code === 'auth/invalid-user-token' ||
      msg.includes('user-token-expired') ||
      msg.includes('invalid-user-token')
    );
  };

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      setErrorType('');
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method > Email/Password). You can enable it there or sign in immediately with Google below.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      setErrorType('invalid-credential');
      return 'Could not sign in with that email and password. Either the password is incorrect, this email is not registered yet (create an account first), or you previously signed up with Google.';
    }
    if (code === 'auth/invalid-email') {
      setErrorType('');
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/email-already-in-use') {
      setErrorType('email-in-use');
      return 'An account with this email already exists. Sign in with your password, reset your password if needed, or click "Continue with Google" if you originally signed up with Google.';
    }
    if (code === 'auth/weak-password') {
      setErrorType('');
      return 'Password should be at least 6 characters long.';
    }
    if (code === 'auth/too-many-requests') {
      setErrorType('');
      return 'Too many attempts right now. Please wait a minute before trying again.';
    }
    if (code === 'auth/user-disabled') {
      setErrorType('');
      return 'This account has been disabled. Please contact ReplyWala support.';
    }
    if (code === 'auth/network-request-failed') {
      setErrorType('');
      return 'Network error while connecting. Please check your internet connection and try again.';
    }
    if (code === 'auth/unauthorized-domain') {
      setErrorType('');
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return appLanguage === 'Hindi'
        ? `यह डोमेन (${currentHost}) अभी Firebase Authorized Domains में जुड़ा नहीं है। Google लॉगिन चालू करने के लिए Firebase Console → Authentication → Settings → Authorized domains में "${currentHost}" जोड़ें। तब तक आप नीचे Email और Password से भी लॉगिन कर सकते हैं।`
        : appLanguage === 'English'
        ? `This domain (${currentHost}) is not added to Firebase Authorized Domains yet. To enable Google Sign-In here, add "${currentHost}" in Firebase Console → Authentication → Settings → Authorized domains. Meanwhile, you can sign in with Email & Password below.`
        : `Yeh domain (${currentHost}) abhi Firebase Authorized Domains mein add nahi hai. Google Sign-In chalu karne ke liye Firebase Console → Authentication → Settings → Authorized domains mein "${currentHost}" add karein. Tab tak aap neeche Email & Password se bhi sign up/login kar sakte hain.`;
    }
    if (code === 'auth/popup-blocked') {
      setErrorType('');
      return appLanguage === 'Hindi'
        ? 'ब्राउज़र ने Google लॉगिन पॉपअप ब्लॉक कर दिया। ऊपर ⋮ मेनू से "Open in Chrome" चुनें या नीचे Email और Password से लॉगिन करें।'
        : appLanguage === 'English'
        ? 'Google sign-in popup was blocked. Please allow popups, tap ⋮ → "Open in Chrome", or sign in with Email & Password below.'
        : 'Browser ne Google login popup block kar diya hai. Popups allow karein ya upar ⋮ menu se "Open in Chrome" kholkar try karein (ya neeche Email & Password use karein).';
    }
    if (code === 'auth/popup-closed-by-user') {
      setErrorType('');
      return appLanguage === 'Hindi'
        ? 'Google लॉगिन विंडो पूरी होने से पहले बंद हो गई। कृपया दोबारा कोशिश करें।'
        : 'Google sign-in window was closed before completing. Please try again.';
    }
    if (isExpiredTokenError(err)) {
      setErrorType('');
      return 'Your verification session refreshed. Please sign in again with your password or Continue with Google.';
    }
    setErrorType('');
    return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setErrorType('');
    setInfoMsg('');
    setLoading(true);
    try {
      await configureAuthPersistence(rememberMe);
      await signInWithPopup(auth, googleProvider);
      try {
        window.localStorage.removeItem('replywala_pending_email');
      } catch {
        // Ignore storage error
      }
      setNeedsVerification(false);
      await refreshUserData();
      onNavigate('dashboard');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorType('');
    setInfoMsg('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setLoading(true);
    try {
      await configureAuthPersistence(rememberMe);
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      let currentUser = cred.user;
      if (!currentUser.emailVerified) {
        try {
          await currentUser.reload();
          currentUser = auth.currentUser || currentUser;
        } catch {
          // Keep current user instance
        }
      }
      if (!currentUser.emailVerified) {
        try {
          window.localStorage.setItem('replywala_pending_email', currentUser.email || email.trim());
        } catch {
          // Ignore storage error
        }
        setNeedsVerification(true);
        setInfoMsg(
          appLanguage === 'Hindi'
            ? 'आपका ईमेल अभी वेरिफाई नहीं हुआ है। कृपया अपना Gmail (Inbox / Spam / Promotions) चेक करें या सीधे Google से तुरंत लॉगिन करें।'
            : appLanguage === 'English'
            ? 'Your email is not verified yet. Check your Inbox, Spam, or Promotions folder — or tap Continue with Google for instant verified login.'
            : 'Aapka email abhi verify nahi hua hai. Inbox / Spam / Promotions folder check karein — ya neeche Google button se turant verified login karein!'
        );
        return;
      }
      await currentUser.getIdToken(true);
      try {
        window.localStorage.removeItem('replywala_pending_email');
      } catch {
        // Ignore storage error
      }
      await refreshUserData();
      onNavigate('dashboard');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorType('');
    setInfoMsg('');
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Please fill in your email and password.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!ageConfirmed) {
      setError('Please confirm that you are 17 years or older.');
      return;
    }
    if (!termsAccepted) {
      setError('Please accept the Terms and Privacy Policy to continue.');
      return;
    }

    setLoading(true);
    try {
      await configureAuthPersistence(true);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      try {
        window.localStorage.setItem('replywala_pending_email', cred.user.email || email.trim());
      } catch {
        // Ignore storage error
      }
      let emailSentOk = false;
      try {
        await sendVerificationEmailSafe(cred.user);
        emailSentOk = true;
        setResendCooldown(60);
      } catch {
        // Account is created even if email delivery is momentarily rate-limited
        emailSentOk = false;
      }
      setNeedsVerification(true);
      setInfoMsg(
        emailSentOk
          ? appLanguage === 'Hindi'
            ? 'अकाउंट बन गया! हमने आपके ईमेल पर वेरिफिकेशन लिंक भेजा है। Inbox / Spam / Promotions चेक करें या सीधे Google से तुरंत लॉगिन करें।'
            : appLanguage === 'English'
            ? 'Account created! We sent a verification link to your email (check Inbox, Spam, or Promotions). You can also tap Continue with Google for instant login.'
            : 'Account ban gaya! Email par verification link bhej diya hai (Inbox / Spam / Promotions check karein). Gmail user ho toh neeche Google button se turant login bhi kar sakte ho!'
          : appLanguage === 'Hindi'
          ? 'अकाउंट बन गया! ईमेल अभी थोड़ी देर में भेजें या सीधे Google से तुरंत लॉगिन करें।'
          : 'Account ban gaya! Verification email abhi rate-limit par hai — 1 minute baad Resend karein ya neeche Google button se turant login karein.'
      );
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorType('');
    setInfoMsg('');
    if (!email.trim()) {
      setError('Enter your registered email address first.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Password reset link sent! Check your email inbox (or spam folder). You can also use it to set a password if you previously used Google Sign-In.');
      setForgotMode(false);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    const user = auth.currentUser;
    if (!user) {
      setNeedsVerification(false);
      onNavigate('login');
      return;
    }
    const pendingEmail = (user.email || email).trim();
    if (pendingEmail && !email) setEmail(pendingEmail);

    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      await user.reload();
      if (auth.currentUser?.emailVerified) {
        await auth.currentUser.getIdToken(true);
        try {
          window.localStorage.removeItem('replywala_pending_email');
        } catch {
          // Ignore storage error
        }
        setNeedsVerification(false);
        await refreshUserData({
          fullName: fullName.trim() || auth.currentUser.displayName || undefined,
          ageConfirmed: true,
          termsAccepted: true,
        });
        onNavigate('dashboard');
      } else {
        setError(
          appLanguage === 'Hindi'
            ? 'ईमेल अभी भी वेरिफाई नहीं दिखा रहा है। कृपया Inbox के साथ Spam और Promotions फ़ोल्डर चेक करें — या Gmail होने पर सीधे "Continue with Google" दबाएं।'
            : appLanguage === 'English'
            ? 'Email is still not verified yet. Check Spam/Promotions in your inbox — or if this is a Gmail account, tap "Continue with Google" below for instant login.'
            : 'Email abhi verify nahi dikha raha. Inbox ke sath Spam / Promotions folder check karein — ya Gmail user ho toh neeche "Continue with Google" dabakar turant login karein!'
        );
      }
    } catch (err) {
      if (isExpiredTokenError(err)) {
        // Firebase expires the old refresh token immediately when email verification succeeds.
        // If we still have credentials in memory, sign in seamlessly; otherwise return cleanly to Login.
        if (pendingEmail && password) {
          try {
            await configureAuthPersistence(true);
            const cred = await signInWithEmailAndPassword(auth, pendingEmail, password);
            if (cred.user.emailVerified) {
              try {
                window.localStorage.removeItem('replywala_pending_email');
              } catch {
                // Ignore
              }
              await refreshUserData({
                fullName: fullName.trim() || cred.user.displayName || undefined,
                ageConfirmed: true,
                termsAccepted: true,
              });
              onNavigate('dashboard');
              return;
            }
          } catch {
            // Fall through to clean sign-in prompt below
          }
        }
        try {
          await logout();
        } catch {
          // Ignore logout errors
        }
        setNeedsVerification(false);
        if (pendingEmail) setEmail(pendingEmail);
        onNavigate('login');
        setInfoMsg(
          'Email verify hone ke baad aapka session refresh ho gaya hai. Dashboard kholne ke liye apna password daalkar Sign In karein (ya Google se continue karein).'
        );
      } else {
        setError(mapAuthError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser || resendCooldown > 0) return;
    const pendingEmail = (auth.currentUser.email || email).trim();
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      await sendVerificationEmailSafe(auth.currentUser);
      setResendCooldown(60);
      setInfoMsg(
        appLanguage === 'Hindi'
          ? 'नया वेरिफिकेशन लिंक भेज दिया गया है! कृपया Inbox, Spam और Promotions फ़ोल्डर देखें।'
          : appLanguage === 'English'
          ? 'Verification link resent! Please check your Inbox, Spam, and Promotions folders.'
          : 'Naya verification link bhej diya hai! Please Inbox ke sath Spam aur Promotions folder bhi check karein.'
      );
    } catch (err) {
      if (isExpiredTokenError(err)) {
        try {
          await logout();
        } catch {
          // Ignore
        }
        setNeedsVerification(false);
        if (pendingEmail) setEmail(pendingEmail);
        onNavigate('login');
        setInfoMsg('Your email may already be verified or your session expired. Please Sign In below to continue.');
      } else {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/too-many-requests') {
          setResendCooldown(60);
          setError(
            appLanguage === 'Hindi'
              ? 'बहुत जल्दी दोबारा भेजा गया है। कृपया 1 मिनट इंतज़ार करें या सीधे "Continue with Google" से तुरंत लॉगिन करें।'
              : 'Verification email temporarily rate-limited. Please wait 1 minute, check Spam/Promotions for the earlier email, or tap "Continue with Google" for instant login.'
          );
        } else {
          setError(mapAuthError(err));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  // Auto-check email verification silently when user returns from Gmail / Mail app
  useEffect(() => {
    if (!showVerificationScreen) return;
    const checkSilently = async () => {
      const user = auth.currentUser;
      if (!user || user.emailVerified || autoCheckingRef.current || loading) return;
      autoCheckingRef.current = true;
      try {
        await user.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
          try {
            window.localStorage.removeItem('replywala_pending_email');
          } catch {
            // Ignore
          }
          setNeedsVerification(false);
          await refreshUserData({
            fullName: fullName.trim() || auth.currentUser.displayName || undefined,
            ageConfirmed: true,
            termsAccepted: true,
          });
          onNavigate('dashboard');
        }
      } catch {
        // Silent background check
      } finally {
        autoCheckingRef.current = false;
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkSilently();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [showVerificationScreen, loading, fullName, refreshUserData, onNavigate]);

  const handleUseDifferentAccount = async () => {
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      window.localStorage.removeItem('replywala_pending_email');
    } catch {
      // Ignore storage error
    }
    try {
      await logout();
      setNeedsVerification(false);
      setEmail('');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7FF] dark:bg-[#0E0D16] rw-ambient-canvas flex flex-col justify-center px-4 pt-8 pb-20 sm:py-10">
      <div className="max-w-md w-full mx-auto">
        <div className="flex items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#6C4CF1] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {t.auth.backHome}
          </button>
          <LanguageSwitcher compact />
        </div>

        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-7 sm:p-8 shadow-sm">
          <div className="mb-6">
            <div className="font-display text-xl font-bold text-[#24213A] dark:text-white mb-1">
              Reply<span className="text-[#6C4CF1]">Wala</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
              {forgotMode
                ? t.auth.forgotPassword
                : mode === 'login'
                ? t.auth.loginTitle
                : t.auth.signupTitle}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {forgotMode
                ? 'Enter your email to receive a secure password reset link.'
                : mode === 'login'
                ? t.auth.loginSubtitle
                : t.auth.signupSubtitle}
            </p>
          </div>

          {pendingReferralCode && !showVerificationScreen && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span>
                Invite Code Applied: <strong className="font-mono">{pendingReferralCode}</strong> — Verify email / sign in to unlock <strong>+5 Free AI Credits</strong>!
              </span>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 space-y-2">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {errorType === 'invalid-credential' && (
                <div className="pl-6 flex flex-wrap items-center gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setErrorType('');
                      setForgotMode(false);
                      onNavigate('signup');
                    }}
                    className="font-semibold text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                  >
                    Create a new account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setErrorType('');
                      setForgotMode(true);
                    }}
                    className="font-semibold text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                  >
                    Reset / set password
                  </button>
                </div>
              )}
              {errorType === 'email-in-use' && (
                <div className="pl-6 flex flex-wrap items-center gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setErrorType('');
                      setForgotMode(false);
                      onNavigate('login');
                    }}
                    className="font-semibold text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                  >
                    Go to Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setErrorType('');
                      setForgotMode(true);
                    }}
                    className="font-semibold text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                  >
                    Reset / set password
                  </button>
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {showVerificationScreen ? (
            <div className="space-y-3.5">
              <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#1E1B30] border border-slate-200 dark:border-[#26233A] text-sm text-slate-700 dark:text-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Mail className="w-4 h-4 text-[#6C4CF1] shrink-0" />
                  {appLanguage === 'Hindi'
                    ? 'ईमेल वेरिफिकेशन ज़रूरी है'
                    : appLanguage === 'English'
                    ? 'Email Verification Required'
                    : 'Email Verify Karna Zaroori Hai'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {appLanguage === 'Hindi' ? (
                    <>
                      हमने <strong className="break-all">{activeVerificationEmail}</strong> पर लिंक भेजा है।{' '}
                      <strong>Inbox, Spam और Promotions</strong> फ़ोल्डर चेक करके लिंक पर क्लिक करें।
                    </>
                  ) : appLanguage === 'English' ? (
                    <>
                      We sent a verification link to <strong className="break-all">{activeVerificationEmail}</strong>. Check your{' '}
                      <strong>Inbox, Spam, or Promotions</strong> folder and click the link to continue.
                    </>
                  ) : (
                    <>
                      Humne <strong className="break-all">{activeVerificationEmail}</strong> par verification link bheja hai.{' '}
                      <strong>Inbox, Spam aur Promotions</strong> folder check karke link par tap karein.
                    </>
                  )}
                </p>
              </div>

              {/* Fastest path for Gmail users: 1-tap verified Google Sign-In */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full min-h-[48px] rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60 shadow-sm shadow-[#6C4CF1]/20"
                >
                  <svg className="w-4 h-4 shrink-0 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  {isGmailPending
                    ? appLanguage === 'Hindi'
                      ? 'Google से तुरंत लॉगिन करें (लिंक की ज़रूरत नहीं)'
                      : appLanguage === 'English'
                      ? 'Continue with Google (Instant Login)'
                      : 'Google Se Turant Login Karein (No Email Wait)'
                    : 'Continue with Google (Instant Login)'}
                </button>
                {isGmailPending && (
                  <p className="text-[11px] text-center text-emerald-700 dark:text-emerald-300 font-medium">
                    {appLanguage === 'Hindi'
                      ? 'Gmail यूज़र्स के लिए सबसे आसान तरीका — ईमेल लिंक के बिना तुरंत लॉगिन!'
                      : appLanguage === 'English'
                      ? 'Fastest option for Gmail users — verifies and logs you in immediately.'
                      : 'Gmail users ke liye sabse fast — link ke bina 1 tap me verified login!'}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 text-[11px] text-slate-400 py-0.5">
                <div className="flex-1 h-px bg-slate-200 dark:bg-[#26233A]" />
                <span>{appLanguage === 'Hindi' ? 'या ईमेल लिंक से' : 'or via email link'}</span>
                <div className="flex-1 h-px bg-slate-200 dark:bg-[#26233A]" />
              </div>

              <button
                type="button"
                onClick={handleCheckVerification}
                disabled={loading}
                className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                {loading ? 'Checking...' : 'I Have Verified My Email'}
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={loading || resendCooldown > 0}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-[#26233A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#6C4CF1] cursor-pointer disabled:opacity-60"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Verification Email'}
                </button>
                {isGmailPending && (
                  <a
                    href="https://mail.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-[#26233A] text-xs font-medium text-[#6C4CF1] dark:text-[#A78BFA] hover:border-[#6C4CF1] inline-flex items-center justify-center gap-1.5"
                  >
                    Open Gmail <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={handleUseDifferentAccount}
                disabled={loading}
                className="w-full text-xs text-slate-500 hover:text-[#6C4CF1] py-1 cursor-pointer disabled:opacity-60"
              >
                Use a different email / Sign out
              </button>
            </div>
          ) : forgotMode ? (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => setForgotMode(false)}
                className="w-full text-xs text-slate-500 hover:text-[#6C4CF1] cursor-pointer"
              >
                Back to Login
              </button>
            </form>
          ) : (
            <>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-[#2B2742] bg-white dark:bg-[#100F1A] hover:bg-slate-50 dark:hover:bg-[#1A1828] text-sm font-semibold text-[#24213A] dark:text-white flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {t.auth.googleBtn}
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <div className="flex-1 h-px bg-slate-200 dark:bg-[#26233A]" />
                <span>or with email</span>
                <div className="flex-1 h-px bg-slate-200 dark:bg-[#26233A]" />
              </div>

              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      {t.auth.emailLabel}
                    </label>
                    <input
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      {t.auth.passwordLabel}
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-slate-300 text-[#6C4CF1] focus:ring-[#6C4CF1]"
                      />
                      {t.auth.rememberMe}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setErrorType('');
                        setInfoMsg('');
                        setForgotMode(true);
                      }}
                      className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                    >
                      {t.auth.forgotPassword}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[46px] rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    {t.auth.signInBtn}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignupSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      {t.auth.fullNameLabel}
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Verma"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min 6 chars"
                          className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Confirm Password
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Referral / Invite Code (Optional · +5 Free Credits)
                    </label>
                    <input
                      type="text"
                      value={pendingReferralCode}
                      onChange={(e) => setPendingReferralCode(normalizeReferralCode(e.target.value))}
                      placeholder="e.g. RWXXXX1234"
                      maxLength={20}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm font-mono uppercase tracking-wider focus:outline-none focus:border-[#6C4CF1]"
                    />
                  </div>

                  <div className="space-y-2.5 pt-1 text-xs text-slate-600 dark:text-slate-300">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ageConfirmed}
                        onChange={(e) => setAgeConfirmed(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-[#6C4CF1]"
                      />
                      <span>I confirm that I am 17 years of age or older.</span>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-[#6C4CF1]"
                      />
                      <span>
                        I agree to the{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('terms')}
                          className="text-[#6C4CF1] hover:underline cursor-pointer"
                        >
                          Terms of Service
                        </button>{' '}
                        and{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('privacy')}
                          className="text-[#6C4CF1] hover:underline cursor-pointer"
                        >
                          Privacy Policy
                        </button>
                        .
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[46px] rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    {t.auth.createAccountBtn}
                  </button>
                </form>
              )}

              <div className="mt-5 p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#2B2742] flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center -space-x-1 shrink-0 mt-0.5">
                  <MessageCircle className="w-4 h-4 text-[#16A34A]" />
                  <Instagram className="w-3.5 h-3.5 text-[#C13584]" />
                </span>
                <span>
                  {appLanguage === 'Hindi'
                    ? 'लॉगिन करते ही WhatsApp और Instagram 1-टैप कनेक्ट तुरंत चालू मिलता है — मोबाइल, टैबलेट और लैपटॉप सभी पर।'
                    : appLanguage === 'English'
                    ? 'WhatsApp & Instagram 1-tap send and chat import are automatically ready once you sign in—on mobile, tablet, or laptop.'
                    : 'Login karte hi WhatsApp & Instagram 1-Tap Connect apne aap ready milta hai — mobile, tablet aur laptop sab par.'}
                </span>
              </div>

              <div className="mt-5 pt-5 border-t border-slate-100 dark:border-[#26233A] text-center text-xs text-slate-500 dark:text-slate-400">
                {mode === 'login' ? (
                  <>
                    {t.auth.newHere}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setErrorType('');
                        setInfoMsg('');
                        onNavigate('signup');
                      }}
                      className="font-semibold text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                    >
                      {t.auth.createOne}
                    </button>
                  </>
                ) : (
                  <>
                    {t.auth.alreadyAccount}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setErrorType('');
                        setInfoMsg('');
                        onNavigate('login');
                      }}
                      className="font-semibold text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                    >
                      {t.auth.signInLink}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
