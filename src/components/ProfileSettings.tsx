import React, { useEffect, useState } from 'react';
import {
  deleteUser,
  EmailAuthProvider,
  linkWithCredential,
  updatePassword,
} from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Loader2,
  MessageSquare,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { deleteAllUserData, formatExpiryDate, submitFeedback, updateUserPreferences } from '../lib/db';
import { AppView, FeedbackRecord, LanguageOption, ThemeOption } from '../types';
import { SocialConnectButton } from './SocialConnectModal';
import { ReferAndEarnCard } from './ReferAndEarn';
import { LanguagePicker } from './LanguagePicker';

interface ProfileSettingsProps {
  onNavigate: (view: AppView) => void;
  onImportToGenerator?: (chatText: string) => void;
}

export function ProfileSettings({ onNavigate, onImportToGenerator }: ProfileSettingsProps) {
  const {
    firebaseUser,
    account,
    profile,
    credits,
    subscription,
    remainingCredits,
    setThemeMode,
    appLanguage,
    setAppLanguage,
    t,
    refreshUserData,
    logout,
  } = useAuth();
  const expiryLabel = formatExpiryDate(subscription?.expiresAt);

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [languagePref, setLanguagePref] = useState<LanguageOption>(appLanguage);
  useEffect(() => {
    setLanguagePref(appLanguage);
  }, [appLanguage]);
  const [themePref, setThemePref] = useState<ThemeOption>(profile?.themePreference || 'light');
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefStatus, setPrefStatus] = useState('');
  const [prefError, setPrefError] = useState('');

  // Password change
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwStatus, setPwStatus] = useState('');
  const [pwError, setPwError] = useState('');

  // Feedback form
  const [fbCategory, setFbCategory] = useState<FeedbackRecord['category']>('General');
  const [fbRating, setFbRating] = useState(5);
  const [fbMessage, setFbMessage] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbSuccess, setFbSuccess] = useState('');
  const [fbError, setFbError] = useState('');

  // Account deletion confirmation
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingPrefs(true);
    setPrefStatus('');
    setPrefError('');
    try {
      await updateUserPreferences(firebaseUser.uid, {
        fullName: fullName.trim() || profile?.fullName,
        languagePreference: languagePref,
        themePreference: themePref,
      });
      setThemeMode(themePref);
      setAppLanguage(languagePref);
      await refreshUserData();
      setPrefStatus('Preferences updated.');
    } catch (err) {
      setPrefError(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwStatus('');
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    if (!auth.currentUser) return;
    setPwLoading(true);
    try {
      if (isPasswordProvider) {
        await updatePassword(auth.currentUser, newPassword);
        setPwStatus('Password updated successfully.');
      } else if (auth.currentUser.email) {
        const cred = EmailAuthProvider.credential(auth.currentUser.email, newPassword);
        await linkWithCredential(auth.currentUser, cred);
        await refreshUserData();
        setPwStatus('Password added! You can now sign in with either Google or Email & Password.');
      }
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        setPwError('For security, please sign out and sign back in right before setting or changing your password.');
      } else if (code === 'auth/weak-password') {
        setPwError('Password should be at least 6 characters long.');
      } else if (code === 'auth/provider-already-linked') {
        setPwError('Password sign-in is already linked to this account.');
      } else {
        setPwError(err instanceof Error ? err.message : 'Could not update password.');
      }
    } finally {
      setPwLoading(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !fbMessage.trim()) return;
    setFbSubmitting(true);
    setFbSuccess('');
    setFbError('');
    try {
      await submitFeedback({
        uid: firebaseUser.uid,
        userName: profile?.fullName || account?.fullName || 'ReplyWala User',
        userEmail: account?.email || firebaseUser.email || 'user@replywala.app',
        category: fbCategory,
        rating: fbRating,
        message: fbMessage.trim(),
      });
      setFbMessage('');
      setFbSuccess('Thank you! Your feedback has been sent to the ReplyWala team.');
    } catch (err) {
      setFbError(err instanceof Error ? err.message : 'Could not send feedback right now. Please try again.');
    } finally {
      setFbSubmitting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!firebaseUser || !auth.currentUser) return;
    setDeletingAccount(true);
    setDeleteError('');
    try {
      await deleteAllUserData(firebaseUser.uid);
      await deleteUser(auth.currentUser);
      await logout();
      onNavigate('landing');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        setDeleteError('Please sign out and sign back in right before deleting your account.');
      } else {
        setDeleteError(err instanceof Error ? err.message : 'Could not delete account.');
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const isPasswordProvider = firebaseUser?.providerData.some((p) => p.providerId === 'password');

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
          {t.profile.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          {t.profile.subtitle}
        </p>
      </div>

      {/* Account & Preferences */}
      <form
        onSubmit={handleSavePrefs}
        className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 font-display text-base font-bold">
          <User className="w-4 h-4 text-[#6C4CF1]" />
          {t.profile.detailsTitle}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.profile.fullNameLabel}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.profile.emailLabel}
            </label>
            <input
              type="email"
              value={account?.email || firebaseUser?.email || ''}
              disabled
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#100F1A]/60 border border-slate-200 dark:border-[#2B2742] text-sm text-slate-500"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.profile.defaultLangLabel}
            </label>
            <LanguagePicker
              value={languagePref}
              onChange={setLanguagePref}
              ariaLabel={t.profile.defaultLangLabel}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.profile.themeLabel}
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742]">
              {(['light', 'dark', 'system'] as ThemeOption[]).map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => setThemePref(th)}
                  className={`py-2 text-xs font-medium rounded-lg capitalize cursor-pointer ${
                    themePref === th ? 'bg-[#6C4CF1] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {th}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          {prefError ? (
            <span className="text-xs text-red-600">{prefError}</span>
          ) : (
            <span className="text-xs text-[#16A34A]">{prefStatus}</span>
          )}
          <button
            type="submit"
            disabled={savingPrefs}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            {savingPrefs && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t.profile.savePrefsBtn}
          </button>
        </div>
      </form>

      {/* AI Usage Information */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="font-display text-base font-bold">{t.profile.usageTitle}</div>
          {credits?.plan !== 'premium' && (
            <button
              type="button"
              onClick={() => onNavigate('plans')}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              View Subscription Plans
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <div className="text-xs text-slate-500">{t.profile.currentPlan}</div>
            <div className="font-display text-lg font-bold capitalize mt-0.5">
              {subscription?.planName || credits?.plan || 'free'}
            </div>
            {credits?.plan === 'premium' && expiryLabel && (
              <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Valid until {expiryLabel}
              </div>
            )}
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.profile.remainingToday}</div>
            <div className="font-display text-lg font-bold tabular-nums text-[#6C4CF1] mt-0.5">
              {remainingCredits}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.profile.dailyAllowance}</div>
            <div className="font-display text-lg font-bold tabular-nums mt-0.5">
              {(credits?.dailyLimit ?? 10) + (credits?.bonusCredits ?? 0)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.profile.lifetimeReplies}</div>
            <div className="font-display text-lg font-bold tabular-nums mt-0.5">
              {profile?.totalRepliesGenerated ?? 0}
            </div>
          </div>
        </div>
      </div>

      {/* Refer & Earn (+5 Free Credits) */}
      <ReferAndEarnCard compact />

      {/* WhatsApp & Instagram Integration */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="font-display text-base font-bold text-[#24213A] dark:text-white">
            {appLanguage === 'Hindi'
              ? 'WhatsApp और Instagram इंटीग्रेशन'
              : appLanguage === 'English'
              ? 'WhatsApp & Instagram Integration'
              : 'WhatsApp & Instagram Integration'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {appLanguage === 'Hindi'
              ? '1-टैप सेंड शॉर्टकट, चैट इम्पोर्ट (.txt) और IG DM शॉर्टकट यहां से मैनेज करें।'
              : appLanguage === 'English'
              ? 'Manage 1-tap WhatsApp & Instagram DM quick-send buttons and chat imports.'
              : '1-Tap WhatsApp & Instagram DM send buttons aur chat import yahan se connect karein.'}
          </p>
        </div>
        <SocialConnectButton
          onNavigate={onNavigate}
          onImportChatText={onImportToGenerator}
        />
      </div>

      {/* Password Change or Setup */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5 font-display text-base font-bold">
          <Shield className="w-4 h-4 text-[#6C4CF1]" />
          {t.profile.securityTitle}
        </div>

        {!isPasswordProvider && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            You signed in with Google. You can optionally set a ReplyWala password below so you can also sign in using your email &amp; password.
          </p>
        )}

        <form onSubmit={handlePasswordChange} className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isPasswordProvider ? 'New Password' : 'Create Password'}
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 6 chars"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Confirm Password</label>
            <input
              type="password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Repeat password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={pwLoading}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#2B2742] hover:border-[#6C4CF1] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {pwLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {pwLoading
              ? 'Saving...'
              : isPasswordProvider
              ? 'Update Password'
              : 'Set Email Password'}
          </button>
        </form>
        {pwError && <p className="text-xs text-red-600">{pwError}</p>}
        {pwStatus && <p className="text-xs text-[#16A34A]">{pwStatus}</p>}
      </div>

      {/* Feedback Submission */}
      <form
        onSubmit={handleFeedbackSubmit}
        className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5 font-display text-base font-bold">
          <MessageSquare className="w-4 h-4 text-[#6C4CF1]" />
          {t.profile.feedbackTitle}
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Category</label>
            <select
              value={fbCategory}
              onChange={(e) => setFbCategory(e.target.value as FeedbackRecord['category'])}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
            >
              <option value="General">General</option>
              <option value="AI Quality">AI Quality</option>
              <option value="Feature Request">Feature Request</option>
              <option value="Bug Report">Bug Report</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Rating (1-5)</label>
            <select
              value={fbRating}
              onChange={(e) => setFbRating(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
            >
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {r} / 5
                </option>
              ))}
            </select>
          </div>
        </div>
        <textarea
          rows={3}
          value={fbMessage}
          onChange={(e) => setFbMessage(e.target.value)}
          placeholder="Tell us what works well or what we should improve..."
          className="w-full p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
          required
        />
        <div className="flex items-center justify-between gap-4">
          {fbError ? (
            <span className="text-xs text-red-600">{fbError}</span>
          ) : fbSuccess ? (
            <span className="text-xs text-[#16A34A] inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {fbSuccess}
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={fbSubmitting}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#6C4CF1] text-white text-xs font-semibold cursor-pointer"
          >
            {fbSubmitting ? 'Sending...' : t.profile.submitFeedbackBtn}
          </button>
        </div>
      </form>

      {/* Privacy & Delete Account */}
      <div className="bg-white dark:bg-[#171525] border border-red-200/80 dark:border-red-900/50 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5 font-display text-base font-bold text-red-600 dark:text-red-400">
          <AlertTriangle className="w-4 h-4" />
          {t.profile.deleteTitle}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Deleting your account permanently removes your profile, conversation history, saved replies, and usage records from ReplyWala. This action cannot be undone.
        </p>

        {deleteError && <p className="text-xs text-red-600">{deleteError}</p>}

        {!confirmDeleteStep ? (
          <button
            type="button"
            onClick={() => setConfirmDeleteStep(true)}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.profile.deleteBtn}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={deletingAccount}
              onClick={handleDeleteAccount}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {deletingAccount ? 'Deleting Account...' : 'Confirm Permanent Deletion'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteStep(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#26233A] text-xs font-medium cursor-pointer"
            >
              {t.common.cancel}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
