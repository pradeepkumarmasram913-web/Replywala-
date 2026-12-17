import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Loader2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createRazorpayOrderApi, verifyRazorpayPaymentApi } from '../lib/aiClient';
import { fetchUserUpgradeRequests, submitUpgradeRequest } from '../lib/db';
import { copyReplySafe } from '../lib/socialIntegration';
import { UpgradeRequestRecord } from '../types';
import { ReferAndEarnCard } from './ReferAndEarn';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface SubscriptionContentProps {
  reason?: 'exhausted' | 'upgrade';
  onClose?: () => void;
  isModal?: boolean;
}

function SubscriptionPlanContent({
  reason = 'upgrade',
  onClose,
  isModal = false,
}: SubscriptionContentProps) {
  const {
    firebaseUser,
    account,
    profile,
    credits,
    remainingCredits,
    pricing,
    gatewayConfigured,
    appLanguage,
    refreshUserData,
  } = useAuth();

  const [selectedTier, setSelectedTier] = useState<'monthly' | 'yearly'>('monthly');
  const [upiRef, setUpiRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rzpLoading, setRzpLoading] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [myRequests, setMyRequests] = useState<UpgradeRequestRecord[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(false);

  const isPremium = credits?.plan === 'premium';
  const isExhaustedFree = !isPremium && (reason === 'exhausted' || remainingCredits <= 0);
  const totalAllowance = (credits?.dailyLimit ?? pricing.freeDailyCredits) + (credits?.bonusCredits ?? 0);

  const selectedAmount =
    selectedTier === 'yearly' ? pricing.premiumYearlyPriceInr : pricing.premiumMonthlyPriceInr;
  const yearlySavingsPct =
    pricing.premiumMonthlyPriceInr > 0
      ? Math.max(
          0,
          Math.round(
            (1 - pricing.premiumYearlyPriceInr / (pricing.premiumMonthlyPriceInr * 12)) * 100
          )
        )
      : 37;

  const hasUpiConfigured = Boolean(pricing.upiId && pricing.upiId.trim().length >= 3);
  const upiPayee = (pricing.upiPayeeName || 'ReplyWala Pro').trim();
  const upiLink = hasUpiConfigured
    ? `upi://pay?pa=${encodeURIComponent(pricing.upiId!.trim())}&pn=${encodeURIComponent(
        upiPayee
      )}&am=${selectedAmount}&cu=INR&tn=${encodeURIComponent(`ReplyWala ${selectedTier} Pro`)}`
    : '';

  useEffect(() => {
    let active = true;
    async function loadReqs() {
      if (!firebaseUser) return;
      setLoadingReqs(true);
      try {
        const list = await fetchUserUpgradeRequests(firebaseUser.uid);
        if (active) setMyRequests(list);
      } catch {
        // Non-fatal
      } finally {
        if (active) setLoadingReqs(false);
      }
    }
    loadReqs();
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const labels = {
    exhaustedBadge:
      appLanguage === 'Hindi'
        ? '10 मुफ़्त उपयोग पूरे हो गए (0 बाकी)'
        : appLanguage === 'English'
        ? '10 Free Uses Completed (0 Left)'
        : '10 Free Recharge Khatam (0 Baaki)',
    exhaustedTitle:
      appLanguage === 'Hindi'
        ? 'आगे इस्तेमाल करने के लिए सब्सक्रिप्शन प्लान चुनें'
        : appLanguage === 'English'
        ? 'Your 10 Free Credits Are Used — Choose a Subscription Plan'
        : 'Aapke 10 Free Uses Poore Ho Gaye — Subscription Plan Chunein',
    exhaustedDesc:
      appLanguage === 'Hindi'
        ? 'आपने अपने 10 मुफ़्त AI क्रेडिट का उपयोग कर लिया है। रोज़ 150+ रिप्लाई, स्क्रीनशॉट स्कैन, वॉइस इनपुट और गिफ्ट प्लानर अनलॉक करने के लिए नीचे से प्लान चुनें।'
        : appLanguage === 'English'
        ? 'You have finished your 10 free AI uses. Upgrade below to unlock high daily limits across Reply Studio, Screenshot OCR, Voice input, and Gift & Date Planner.'
        : 'Aapne apne 10 free AI credits use kar liye hain. Ab aage reply, screenshot scan, voice input aur Gift/Date Planner chalane ke liye neeche apna Pro Subscription chunein.',
    normalTitle:
      appLanguage === 'Hindi'
        ? 'ReplyWala सब्सक्रिप्शन प्लान्स'
        : appLanguage === 'English'
        ? 'ReplyWala Subscription Plans'
        : 'ReplyWala Subscription Plans',
    normalSubtitle:
      appLanguage === 'Hindi'
        ? 'अपनी ज़रूरत के हिसाब से सही प्लान चुनें और बिना रुकावट हर चैट में परफेक्ट जवाब पाएं।'
        : appLanguage === 'English'
        ? 'Simple, transparent INR plans built for everyday Indian conversations.'
        : 'Har chat mein confident aur natural replies ke liye apna plan chunein.',
    freeTierTitle:
      appLanguage === 'Hindi'
        ? 'फ्री रिचार्ज पैक'
        : appLanguage === 'English'
        ? 'Free Starter Pack'
        : 'Free Starter Pack',
    monthlyTitle:
      appLanguage === 'Hindi'
        ? 'प्रो मंथली प्लान'
        : appLanguage === 'English'
        ? 'Pro Monthly Plan'
        : 'Pro Monthly Plan',
    yearlyTitle:
      appLanguage === 'Hindi'
        ? 'प्रो ईयरली सेवर'
        : appLanguage === 'English'
        ? 'Pro Yearly Saver'
        : 'Pro Yearly Saver',
    checkoutTitle:
      appLanguage === 'Hindi'
        ? 'प्लान एक्टिवेट करें'
        : appLanguage === 'English'
        ? 'Complete Your Subscription'
        : 'Subscription Activate Karein',
  };

  const handleCopyUpi = async () => {
    if (!pricing.upiId) return;
    const ok = await copyReplySafe(pricing.upiId.trim());
    if (ok) {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1600);
    }
  };

  const handleSubmitUpiRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const cleanRef = upiRef.trim();
    if (cleanRef.length < 4) {
      setError(
        appLanguage === 'Hindi'
          ? 'कृपया सही UPI ट्रांज़ैक्शन ID / UTR नंबर दर्ज करें।'
          : 'Please enter a valid UPI Transaction ID / UTR reference (min 4 characters).'
      );
      return;
    }

    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      await submitUpgradeRequest({
        uid: firebaseUser.uid,
        userName: profile?.fullName || account?.fullName || 'ReplyWala User',
        userEmail: account?.email || firebaseUser.email || 'user@replywala.app',
        planTier: selectedTier,
        amountInr: selectedAmount,
        paymentMethod: 'upi',
        paymentReference: cleanRef,
      });
      setUpiRef('');
      setSuccessMsg(
        appLanguage === 'Hindi'
          ? 'आपका सब्सक्रिप्शन अनुरोध सबमिट हो गया है! वेरिफिकेशन के बाद आपका प्रो प्लान एक्टिव हो जाएगा।'
          : 'Subscription request submit ho gaya hai! Payment verify hote hi aapka Pro Plan active ho jayega.'
      );
      const updated = await fetchUserUpgradeRequests(firebaseUser.uid);
      setMyRequests(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit upgrade request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRazorpayPay = async () => {
    if (!firebaseUser) return;
    setError('');
    setSuccessMsg('');
    setRzpLoading(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay checkout. Please try UPI option below.');
      }
      const order = await createRazorpayOrderApi({
        planTier: selectedTier,
        amountInr: selectedAmount,
      });

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'ReplyWala Pro',
        description:
          selectedTier === 'yearly' ? 'Pro Yearly Subscription' : 'Pro Monthly Subscription',
        order_id: order.orderId,
        prefill: {
          name: profile?.fullName || account?.fullName || '',
          email: account?.email || firebaseUser.email || '',
        },
        theme: {
          color: '#6C4CF1',
        },
        modal: {
          ondismiss: () => {
            setRzpLoading(false);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await verifyRazorpayPaymentApi({
              ...response,
              planTier: selectedTier,
            });
            if (verified.verified) {
              await submitUpgradeRequest({
                uid: firebaseUser.uid,
                userName: profile?.fullName || account?.fullName || 'ReplyWala User',
                userEmail: account?.email || firebaseUser.email || 'user@replywala.app',
                planTier: selectedTier,
                amountInr: selectedAmount,
                paymentMethod: 'razorpay',
                paymentReference: verified.paymentId,
              });
              setSuccessMsg(
                `Payment verified (${verified.paymentId})! Your Pro subscription request is recorded and queued for activation.`
              );
              const updated = await fetchUserUpgradeRequests(firebaseUser.uid);
              setMyRequests(updated);
              await refreshUserData();
            }
          } catch (verifyErr) {
            setError(
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Payment verification failed. Contact support with your payment ID.'
            );
          } finally {
            setRzpLoading(false);
          }
        },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start online checkout.');
      setRzpLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Status / Exhaustion Header */}
      <div
        className={`rounded-2xl p-5 sm:p-6 border ${
          isExhaustedFree
            ? 'bg-gradient-to-br from-amber-50 via-white to-purple-50 dark:from-amber-950/30 dark:via-[#171525] dark:to-[#1F1838] border-amber-300/80 dark:border-amber-700/60'
            : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A]'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            {isExhaustedFree ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
                <Zap className="w-3.5 h-3.5" />
                {labels.exhaustedBadge}
              </span>
            ) : isPremium ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                <Crown className="w-3.5 h-3.5" />
                Pro Plan Active · {remainingCredits} / {totalAllowance} left
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-[#A78BFA] text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                Free Plan · {remainingCredits} / {totalAllowance} uses left
              </span>
            )}

            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#24213A] dark:text-white">
              {isExhaustedFree ? labels.exhaustedTitle : labels.normalTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {isExhaustedFree ? labels.exhaustedDesc : labels.normalSubtitle}
            </p>
          </div>

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close subscription plans"
              className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-[#2B2742] bg-white/80 dark:bg-[#100F1A] flex items-center justify-center text-slate-500 hover:text-[#24213A] dark:hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 3 Plan Comparison Cards */}
      <div className="grid md:grid-cols-3 gap-4">
        {/* Free Card */}
        <div
          className={`rounded-2xl p-5 border flex flex-col justify-between ${
            !isPremium
              ? 'bg-slate-50/90 dark:bg-[#131120] border-slate-300/80 dark:border-[#2B2742]'
              : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] opacity-80'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Trial / Starter
              </span>
              {!isPremium && (
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    remainingCredits <= 0
                      ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-[#26233A] dark:text-slate-200'
                  }`}
                >
                  {remainingCredits <= 0 ? 'Recharge Khatam' : 'Current Plan'}
                </span>
              )}
            </div>
            <h3 className="font-display text-lg font-bold text-[#24213A] dark:text-white">
              {labels.freeTierTitle}
            </h3>
            <div className="mt-2 mb-4 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                ₹{pricing.freePriceInr}
              </span>
              <span className="text-xs text-slate-500">/ {pricing.freeDailyCredits} uses</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                <span>{pricing.freeDailyCredits} Free AI Replies &amp; Tool Uses</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                <span>4 Tones (Romantic, Funny, Emotional, Smart)</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                <span>11 Indian Languages (Hinglish, Hindi, Marathi, Tamil &amp; more)</span>
              </li>
            </ul>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-200/70 dark:border-[#26233A] text-xs font-semibold text-slate-500 dark:text-slate-400">
            {remainingCredits <= 0 && !isPremium
              ? '0 / 10 credits left — Upgrade to continue'
              : `${remainingCredits} credits remaining`}
          </div>
        </div>

        {/* Monthly Pro Card */}
        <button
          type="button"
          onClick={() => setSelectedTier('monthly')}
          className={`text-left rounded-2xl p-5 border-2 flex flex-col justify-between transition-all cursor-pointer ${
            selectedTier === 'monthly'
              ? 'bg-white dark:bg-[#19162B] border-[#6C4CF1] shadow-lg shadow-[#6C4CF1]/10'
              : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] hover:border-[#6C4CF1]/50'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold text-[#6C4CF1] dark:text-[#A78BFA]">
                MOST POPULAR
              </span>
              <span
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                  selectedTier === 'monthly' ? 'border-[#6C4CF1] bg-[#6C4CF1]' : 'border-slate-300'
                }`}
              >
                {selectedTier === 'monthly' && <Check className="w-2.5 h-2.5 text-white" />}
              </span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#24213A] dark:text-white">
              {labels.monthlyTitle}
            </h3>
            <div className="mt-2 mb-4 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                ₹{pricing.premiumMonthlyPriceInr}
              </span>
              <span className="text-xs text-slate-500">/ month</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0 mt-0.5" />
                <span>
                  <strong>{pricing.premiumDailyCredits} AI Credits / Day</strong> (4,500+/mo)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0 mt-0.5" />
                <span>Unlimited Screenshot OCR + Voice Bolkar Likhein</span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0 mt-0.5" />
                <span>Gift, Birthday &amp; Date Planner + Person Playbooks</span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0 mt-0.5" />
                <span>1-Tap WhatsApp &amp; Instagram DM Share</span>
              </li>
            </ul>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 dark:border-[#26233A] text-xs font-bold text-[#6C4CF1] dark:text-[#A78BFA]">
            {selectedTier === 'monthly' ? 'Selected Plan ✓' : 'Select Monthly Plan →'}
          </div>
        </button>

        {/* Yearly Pro Card */}
        <button
          type="button"
          onClick={() => setSelectedTier('yearly')}
          className={`text-left rounded-2xl p-5 border-2 flex flex-col justify-between transition-all cursor-pointer ${
            selectedTier === 'yearly'
              ? 'bg-white dark:bg-[#19162B] border-[#6C4CF1] shadow-lg shadow-[#6C4CF1]/10'
              : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] hover:border-[#6C4CF1]/50'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                SAVE {yearlySavingsPct}%
              </span>
              <span
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                  selectedTier === 'yearly' ? 'border-[#6C4CF1] bg-[#6C4CF1]' : 'border-slate-300'
                }`}
              >
                {selectedTier === 'yearly' && <Check className="w-2.5 h-2.5 text-white" />}
              </span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#24213A] dark:text-white">
              {labels.yearlyTitle}
            </h3>
            <div className="mt-2 mb-4 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                ₹{pricing.premiumYearlyPriceInr}
              </span>
              <span className="text-xs text-slate-500">/ year</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  <strong>12 Months Pro Access</strong> (~₹
                  {Math.round(pricing.premiumYearlyPriceInr / 12)}/mo)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>{pricing.premiumDailyCredits} AI Credits / Day All Year</span>
              </li>
              <li className="flex items-start gap-2">
                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>All 11 AI Communication &amp; Planner Tools</span>
              </li>
              <li className="flex items-start gap-2">
                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>Priority Speed &amp; Full Chat Export</span>
              </li>
            </ul>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 dark:border-[#26233A] text-xs font-bold text-[#6C4CF1] dark:text-[#A78BFA]">
            {selectedTier === 'yearly' ? 'Selected Plan ✓' : 'Select Yearly Plan →'}
          </div>
        </button>
      </div>

      {/* Payment & Activation Section */}
      {!isPremium && (
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                {labels.checkoutTitle}:{' '}
                <span className="text-[#6C4CF1]">
                  {selectedTier === 'yearly' ? labels.yearlyTitle : labels.monthlyTitle} (₹
                  {selectedAmount})
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {appLanguage === 'Hindi'
                  ? 'पेमेंट करने के बाद अपना UTR / ट्रांज़ैक्शन नंबर डालें, आपका प्रो प्लान तुरंत वेरिफाई किया जाएगा।'
                  : 'Pay via Razorpay or UPI (GPay / PhonePe / Paytm) aur UTR / Transaction ID daal kar Pro Plan activate karein.'}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
              <ShieldCheck className="w-4 h-4" />
              100% Secure Activation
            </div>
          </div>

          {/* Option A: Live Razorpay Gateway (when configured & enabled by admin) */}
          {gatewayConfigured && pricing.paymentsEnabled && (
            <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-[#6C4CF1]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#24213A] dark:text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#6C4CF1]" />
                  Instant Online Payment (UPI / Cards / Netbanking)
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Powered by Razorpay · ₹{selectedAmount} INR
                </p>
              </div>
              <button
                type="button"
                disabled={rzpLoading}
                onClick={handleRazorpayPay}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
              >
                {rzpLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CreditCard className="w-4 h-4" />
                )}
                Pay ₹{selectedAmount} Online
              </button>
            </div>
          )}

          {/* Option B: Direct UPI Payment + UTR Submission */}
          <form onSubmit={handleSubmitUpiRequest} className="space-y-4">
            {hasUpiConfigured ? (
              <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Pay ₹{selectedAmount} via Any UPI App ({upiPayee})
                    </div>
                    <div className="font-mono text-sm sm:text-base font-bold text-[#24213A] dark:text-white mt-0.5">
                      {pricing.upiId}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#2B2742] bg-white dark:bg-[#171525] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Copied UPI
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy UPI ID
                        </>
                      )}
                    </button>
                    <a
                      href={upiLink}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      Open UPI App
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs text-slate-600 dark:text-slate-300">
                {appLanguage === 'Hindi'
                  ? 'सीधे अपग्रेड अनुरोध भेजें या एडमिन पैनल से UPI ID जोड़कर तुरंत भुगतान स्वीकार करें।'
                  : 'Apna payment reference / contact detail neeche submit karein—admin verify karke aapka Pro Plan turant activate kar denge.'}
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  {hasUpiConfigured
                    ? 'UPI Transaction ID / UTR Number (12 digits)'
                    : 'Payment Reference / Phone / Activation Note'}
                </label>
                <input
                  type="text"
                  value={upiRef}
                  onChange={(e) => setUpiRef(e.target.value)}
                  placeholder={
                    hasUpiConfigured
                      ? 'e.g., 434912345678 (Payment ke baad UTR daalein)'
                      : 'e.g., Requesting Monthly Pro activation / Ref #1234'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Crown className="w-4 h-4" />
                )}
                {submitting ? 'Submitting...' : 'Activate Pro Plan'}
              </button>
            </div>
          </form>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* Free Alternative: Refer & Earn (+5 Free Credits) */}
      {!isPremium && <ReferAndEarnCard compact />}

      {/* User's Recent Upgrade Requests */}
      {(loadingReqs || myRequests.length > 0) && (
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-3">
          <div className="font-display text-sm font-bold text-[#24213A] dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#6C4CF1]" />
            Your Subscription Requests
          </div>
          {loadingReqs ? (
            <div className="text-xs text-slate-500">Loading requests...</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#26233A]">
              {myRequests.map((req) => (
                <div key={req.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold capitalize text-[#24213A] dark:text-white">
                      {req.planTier} Pro (₹{req.amountInr})
                    </span>
                    <span className="text-slate-500 ml-2 font-mono">
                      Ref: {req.paymentReference}
                    </span>
                    {req.adminNote && (
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        Note: {req.adminNote}
                      </div>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold capitalize ${
                      req.status === 'approved'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : req.status === 'rejected'
                        ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function SubscriptionModal() {
  const { subscriptionModalOpen, subscriptionModalReason, closeSubscriptionModal } = useAuth();
  if (!subscriptionModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Subscription Plans"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#F8F7FF] dark:bg-[#0E0D16] border border-slate-200 dark:border-[#26233A] p-4 sm:p-6 shadow-2xl my-auto">
        <SubscriptionPlanContent
          reason={subscriptionModalReason}
          onClose={closeSubscriptionModal}
          isModal
        />
      </div>
    </div>
  );
}

export function SubscriptionPlansView() {
  const { remainingCredits, credits } = useAuth();
  const reason = credits?.plan !== 'premium' && remainingCredits <= 0 ? 'exhausted' : 'upgrade';
  return <SubscriptionPlanContent reason={reason} />;
}

export function CreditsExhaustedBanner() {
  const { remainingCredits, credits, appLanguage, openSubscriptionModal } = useAuth();
  if (remainingCredits > 0 || credits?.plan === 'premium') return null;

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-50 via-purple-50 to-pink-50 dark:from-amber-950/30 dark:via-[#1B1730] dark:to-[#24162B] border border-amber-300/80 dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
          <Crown className="w-4 h-4" />
        </div>
        <div>
          <div className="text-sm font-bold text-[#24213A] dark:text-white">
            {appLanguage === 'Hindi'
              ? '10 मुफ़्त उपयोग पूरे हो गए — आगे इस्तेमाल के लिए सब्सक्रिप्शन लें'
              : appLanguage === 'English'
              ? '10 Free Uses Complete — Upgrade to Continue'
              : '10 Free Recharge Khatam — Subscription Plan Chunein'}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {appLanguage === 'Hindi'
              ? 'रोज़ 150+ AI रिप्लाई के लिए प्रो प्लान लें या दोस्त को इनवाइट करके +5 मुफ़्त क्रेडिट पाएं।'
              : '10/10 free uses poore ho chuke hain. Pro Plan chunein ya 1 dost ko invite karke +5 Free Credits paayein.'}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => openSubscriptionModal('exhausted')}
        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Crown className="w-3.5 h-3.5" />
        {appLanguage === 'Hindi' ? 'प्लान देखें' : 'View Subscription Plans'}
      </button>
    </div>
  );
}
