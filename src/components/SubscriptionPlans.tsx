import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Copy,
  CreditCard,
  Crown,
  Flame,
  Landmark,
  Loader2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createRazorpayOrderApi,
  fetchOrderStatusApi,
  isUsingCloudFunctionsBilling,
  verifyRazorpayPaymentApi,
} from '../lib/aiClient';
import {
  adminSavePricingConfig,
  fetchUserPayments,
  fetchUserUpgradeRequests,
  formatExpiryDate,
  submitUpgradeRequest,
} from '../lib/db';
import { copyReplySafe } from '../lib/socialIntegration';
import { PaymentRecord, PlanTier, UpgradeRequestRecord } from '../types';
import { ReferAndEarnCard } from './ReferAndEarn';
import type { LegalSection } from './LegalModal';
import {
  classifyPaymentFailure,
  PaymentResultModal,
  type PaymentResultState,
} from './PaymentResultModal';

type PaymentMethodChoice = 'upi_id' | 'gpay' | 'phonepe' | 'paytm' | 'other';

const INVALID_UPI_MSG = 'Invalid UPI ID. Please enter a correct UPI ID and try again.';
const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

function isValidUpiIdClient(raw: string): boolean {
  const v = raw.trim();
  if (!v || v.length > 256 || /\s/.test(v)) return false;
  const parts = v.split('@');
  if (parts.length !== 2) return false;
  const [local, handle] = parts;
  if (!local || !handle) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (handle.startsWith('.') || handle.endsWith('.') || handle.includes('..')) return false;
  return UPI_ID_REGEX.test(v);
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (
        event: string,
        handler: (response: {
          error?: {
            code?: string;
            description?: string;
            reason?: string;
            metadata?: { payment_id?: string; order_id?: string };
          };
        }) => void
      ) => void;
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
  onOpenLegal?: (section: LegalSection) => void;
}

function SubscriptionPlanContent({
  reason = 'upgrade',
  onClose,
  isModal = false,
  onOpenLegal,
}: SubscriptionContentProps) {
  const {
    firebaseUser,
    account,
    profile,
    credits,
    subscription,
    remainingCredits,
    pricing,
    gatewayConfigured,
    gatewayMode,
    isAdmin,
    appLanguage,
    refreshUserData,
    refreshPricing,
  } = useAuth();

  const [selectedTier, setSelectedTier] = useState<PlanTier>('monthly');
  const [paymentMethodChoice, setPaymentMethodChoice] = useState<PaymentMethodChoice>('upi_id');
  const [customerUpiId, setCustomerUpiId] = useState('');
  const [upiError, setUpiError] = useState('');
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [checkingPendingStatus, setCheckingPendingStatus] = useState(false);
  const [firestorePayments, setFirestorePayments] = useState<PaymentRecord[]>([]);
  const [upiRef, setUpiRef] = useState('');
  const [quickUpiInput, setQuickUpiInput] = useState(pricing.upiId || '');
  const [savingQuickUpi, setSavingQuickUpi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rzpLoading, setRzpLoading] = useState(false);
  const [paymentStageText, setPaymentStageText] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [myRequests, setMyRequests] = useState<UpgradeRequestRecord[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(false);
  const [paymentResult, setPaymentResult] = useState<PaymentResultState | null>(null);
  const usesCloudFunctions = isUsingCloudFunctionsBilling();
  const canPayOnline = (usesCloudFunctions || gatewayConfigured) && pricing.paymentsEnabled;
  const [showManualFallback, setShowManualFallback] = useState(!canPayOnline);
  const checkoutSettledRef = useRef(false);
  const inFlightRef = useRef(false);
  const pollAttemptsRef = useRef(0);
  const upiSectionRef = useRef<HTMLDivElement | null>(null);
  const checkoutCardRef = useRef<HTMLDivElement | null>(null);
  const customerUpiInputRef = useRef<HTMLInputElement | null>(null);
  const quickUpiInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!canPayOnline) setShowManualFallback(true);
  }, [canPayOnline]);

  const starter10Price = pricing.starter10PriceInr ?? 10;
  const starter10Credits = pricing.starter10DailyCredits ?? 25;
  const mini49Price = pricing.mini49PriceInr ?? 49;
  const mini49Credits = pricing.mini49DailyCredits ?? 45;
  const weeklyPrice = pricing.weeklyCampusPriceInr ?? 79;
  const weeklyCredits = pricing.weeklyDailyCredits ?? 60;
  const sprint99Price = pricing.sprint99PriceInr ?? 99;
  const sprint99Credits = pricing.sprint99DailyCredits ?? 80;
  const monthlyPrice = pricing.premiumMonthlyPriceInr;
  const yearlyPrice = pricing.premiumYearlyPriceInr;
  const yearlyMonthlyEquiv = Math.round(yearlyPrice / 12);
  const yearlySavingsInr = Math.max(0, monthlyPrice * 12 - yearlyPrice);
  const yearlySavingsPct =
    monthlyPrice > 0 ? Math.max(0, Math.round((1 - yearlyPrice / (monthlyPrice * 12)) * 100)) : 37;

  const isPremium = credits?.plan === 'premium';
  const isExhaustedFree = !isPremium && (reason === 'exhausted' || remainingCredits <= 0);
  const totalAllowance = (credits?.dailyLimit ?? pricing.freeDailyCredits) + (credits?.bonusCredits ?? 0);
  const activeExpiryLabel = formatExpiryDate(subscription?.expiresAt);

  const getTierAmount = (tier: PlanTier): number => {
    switch (tier) {
      case 'starter10':
        return starter10Price;
      case 'mini49':
        return mini49Price;
      case 'weekly':
        return weeklyPrice;
      case 'sprint99':
        return sprint99Price;
      case 'yearly':
        return yearlyPrice;
      default:
        return monthlyPrice;
    }
  };

  const getTierLabel = (tier: PlanTier): string => {
    switch (tier) {
      case 'starter10':
        return 'Trial Pass (1 Day)';
      case 'mini49':
        return 'Weekend Pass (3 Days)';
      case 'weekly':
        return 'Campus Pass (7 Days)';
      case 'sprint99':
        return 'Power Pass (14 Days)';
      case 'yearly':
        return 'Pro Yearly Saver';
      default:
        return 'Pro Monthly';
    }
  };

  const selectedAmount = getTierAmount(selectedTier);
  const selectedPlanLabel = getTierLabel(selectedTier);

  const trimmedUpiId = (pricing.upiId || '').trim();
  const hasUpiConfigured = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(trimmedUpiId);
  const upiPayee = (pricing.upiPayeeName || 'ReplyWala Pro').trim();
  const upiQuery = hasUpiConfigured
    ? `pa=${encodeURIComponent(trimmedUpiId)}&pn=${encodeURIComponent(
        upiPayee
      )}&am=${selectedAmount}&cu=INR&tn=${encodeURIComponent(`ReplyWala ${selectedTier} Pro`)}`
    : '';
  const upiLink = upiQuery ? `upi://pay?${upiQuery}` : '';
  const phonePeLink = upiQuery ? `phonepe://pay?${upiQuery}` : '';
  const gpayLink = upiQuery ? `tez://upi/pay?${upiQuery}` : '';
  const paytmLink = upiQuery ? `paytmmp://pay?${upiQuery}` : '';

  const formatIstTimestamp = () => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(new Date());
    } catch {
      return new Date().toLocaleString();
    }
  };

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      if (!firebaseUser) return;
      setLoadingReqs(true);
      try {
        const [list, payments] = await Promise.all([
          fetchUserUpgradeRequests(firebaseUser.uid).catch(() => [] as UpgradeRequestRecord[]),
          fetchUserPayments(firebaseUser.uid).catch(() => [] as PaymentRecord[]),
        ]);
        if (active) {
          setMyRequests(list);
          setFirestorePayments(payments);
        }
      } catch {
        // Non-fatal
      } finally {
        if (active) setLoadingReqs(false);
      }
    }
    loadHistory();
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const checkPendingOrderStatus = async (orderId: string, silent = false) => {
    if (!firebaseUser || usesCloudFunctions) return;
    if (!silent) {
      setCheckingPendingStatus(true);
      setPaymentResult((prev) => (prev ? { ...prev, isCheckingStatus: true } : prev));
    }
    try {
      const statusRes = await fetchOrderStatusApi(orderId);
      const isConfirmed =
        statusRes.verified && (statusRes.status === 'captured' || statusRes.status === 'active');

      if (isConfirmed) {
        setPendingOrderId(null);
        pollAttemptsRef.current = 0;
        const resolvedTier = statusRes.planTier || selectedTier;
        const resolvedName = statusRes.planName || getTierLabel(resolvedTier);
        const resolvedAmt = statusRes.amountInr ?? getTierAmount(resolvedTier);
        const expiresLabel = formatExpiryDate(statusRes.expiresAt) || undefined;
        setError('');
        setSuccessMsg(
          `Payment Successful! (${statusRes.paymentId || orderId} · ₹${resolvedAmt}) ${
            statusRes.webhookConfirmed ? '— Webhook Confirmed.' : '— Server Verified.'
          }`
        );
        setPaymentResult({
          status: 'success',
          method: 'razorpay',
          planTier: resolvedTier,
          planName: resolvedName,
          amountInr: resolvedAmt,
          orderId,
          referenceId: statusRes.paymentId || orderId,
          timestamp: formatIstTimestamp(),
          expiresAtLabel: expiresLabel,
          activatedImmediately: usesCloudFunctions && statusRes.status === 'active',
          webhookConfirmed: statusRes.webhookConfirmed,
          isTestMode: gatewayMode === 'test',
        });
        const [updated, payments] = await Promise.all([
          fetchUserUpgradeRequests(firebaseUser.uid).catch(() => myRequests),
          fetchUserPayments(firebaseUser.uid).catch(() => firestorePayments),
          refreshUserData(),
        ]);
        setMyRequests(updated);
        setFirestorePayments(payments);
      } else if (statusRes.status === 'failed') {
        setPendingOrderId(null);
        pollAttemptsRef.current = 0;
        const failMsg = statusRes.reason || 'Payment Failed. Please try again.';
        setError(failMsg);
        setPaymentResult({
          status: 'failed',
          method: 'razorpay',
          planTier: statusRes.planTier || selectedTier,
          planName: statusRes.planName || getTierLabel(statusRes.planTier || selectedTier),
          amountInr: statusRes.amountInr ?? getTierAmount(statusRes.planTier || selectedTier),
          orderId,
          referenceId: statusRes.paymentId || orderId,
          failureCategory: 'bank_declined',
          rawReason: failMsg,
        });
      }
    } catch {
      // Keep polling gently if transient error occurs
    } finally {
      if (!silent) {
        setCheckingPendingStatus(false);
        setPaymentResult((prev) => (prev ? { ...prev, isCheckingStatus: false } : prev));
      }
    }
  };

  useEffect(() => {
    if (!pendingOrderId || usesCloudFunctions) return;
    pollAttemptsRef.current = 0;
    const timer = window.setInterval(() => {
      pollAttemptsRef.current += 1;
      if (pollAttemptsRef.current > 15) {
        window.clearInterval(timer);
        return;
      }
      void checkPendingOrderStatus(pendingOrderId, true);
    }, 4000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOrderId, usesCloudFunctions]);

  const labels = {
    exhaustedBadge:
      appLanguage === 'Hindi'
        ? '10 मुफ़्त उपयोग पूरे हो गए (0 बाकी)'
        : appLanguage === 'English'
        ? '10 Free Uses Completed (0 Left)'
        : '10 Free Recharge Khatam (0 Baaki)',
    exhaustedTitle:
      appLanguage === 'Hindi'
        ? 'आगे इस्तेमाल करने के लिए अपना प्लान चुनें'
        : appLanguage === 'English'
        ? 'Your 10 Free Credits Are Used — Pick Your Plan'
        : '10 Free Uses Poore — Ab Apna Best Plan Chunein',
    exhaustedDesc:
      appLanguage === 'Hindi'
        ? 'हर चैट में स्मार्ट जवाब, स्क्रीनशॉट स्कैन, वॉइस इनपुट और डेट प्लानर अनलॉक करें।'
        : appLanguage === 'English'
        ? 'Unlock high daily limits across Reply Studio, Screenshot OCR, Voice input, and Gift & Date Planner.'
        : 'Roz confident replies, Screenshot Scan, Voice Bolkar Likhein aur Date/Gift Planner turant unlock karein.',
    normalTitle:
      appLanguage === 'Hindi'
        ? 'ReplyWala सब्सक्रिप्शन प्लान्स'
        : appLanguage === 'English'
        ? 'ReplyWala Subscription Plans'
        : 'ReplyWala Plans — City & Campus Ready',
    normalSubtitle:
      appLanguage === 'Hindi'
        ? 'एक कॉफ़ी या स्नैक से भी कम कीमत में हर चैट में आत्मविश्वास से जवाब दें।'
        : appLanguage === 'English'
        ? 'Simple INR plans built for fast college chats, dating apps, and everyday Indian conversations.'
        : 'Ek cutting chai se bhi sasta daily cost — Delhi, Mumbai, Hyderabad, Bengaluru aur har city ke college & young pros ke liye.',
  };

  const handleCopyUpi = async () => {
    if (!pricing.upiId) return;
    const ok = await copyReplySafe(pricing.upiId.trim());
    if (ok) {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1600);
    }
  };

  const handleUnconfiguredUpiTap = (appName: string) => {
    setSuccessMsg('');
    if (isAdmin) {
      setError(`Pehle apna UPI ID save karein — uske baad ${appName} button seedha ₹${selectedAmount} pay karne ke liye khulega.`);
      setShowManualFallback(true);
      setTimeout(() => quickUpiInputRef.current?.focus(), 60);
    } else {
      setError(`${appName} direct payment abhi Admin setup kar rahe hain. Tab tak neeche Request Activation note bhej sakte hain.`);
    }
  };

  const handleSaveQuickUpi = async () => {
    const clean = quickUpiInput.trim();
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(clean)) {
      setError('Sahi UPI ID daalein (jaise: yourname@ybl, yourname@okaxis, ya yourname@paytm).');
      return;
    }
    setError('');
    setSuccessMsg('');
    setSavingQuickUpi(true);
    try {
      await adminSavePricingConfig({
        freeDailyCredits: pricing.freeDailyCredits,
        premiumDailyCredits: pricing.premiumDailyCredits,
        freePriceInr: pricing.freePriceInr,
        starter10PriceInr: starter10Price,
        starter10DailyCredits: starter10Credits,
        mini49PriceInr: mini49Price,
        mini49DailyCredits: mini49Credits,
        weeklyCampusPriceInr: weeklyPrice,
        weeklyDailyCredits: weeklyCredits,
        sprint99PriceInr: sprint99Price,
        sprint99DailyCredits: sprint99Credits,
        premiumMonthlyPriceInr: pricing.premiumMonthlyPriceInr,
        premiumYearlyPriceInr: pricing.premiumYearlyPriceInr,
        paymentsEnabled: pricing.paymentsEnabled,
        upiId: clean,
        upiPayeeName: pricing.upiPayeeName || 'ReplyWala Pro',
      });
      await refreshPricing();
      setSuccessMsg(`UPI ID (${clean}) save ho gaya! Ab PhonePe, Google Pay aur Paytm buttons live hain.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'UPI ID save nahi ho paya. Dobara try karein.');
    } finally {
      setSavingQuickUpi(false);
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
          ? 'आपका मैनुअल अनुरोध सबमिट हो गया है! वेरिफिकेशन के बाद आपका प्रो प्लान एक्टिव हो जाएगा।'
          : 'Manual activation request submit ho gaya hai! Payment verify hote hi aapka plan active ho jayega.'
      );
      setPaymentResult({
        status: 'success',
        method: 'upi',
        planTier: selectedTier,
        planName: selectedPlanLabel,
        amountInr: selectedAmount,
        referenceId: cleanRef,
        timestamp: formatIstTimestamp(),
      });
      const updated = await fetchUserUpgradeRequests(firebaseUser.uid);
      setMyRequests(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit upgrade request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRazorpayPay = async (tierToPay?: PlanTier) => {
    if (!firebaseUser || inFlightRef.current || rzpLoading) return;
    const tier = tierToPay ?? selectedTier;
    const amountForTier = getTierAmount(tier);
    const nameForTier = getTierLabel(tier);

    // Pre-flight UPI ID validation before starting Razorpay payment
    const cleanCustomerUpi = customerUpiId.trim();
    if (paymentMethodChoice === 'upi_id') {
      if (!cleanCustomerUpi || !isValidUpiIdClient(cleanCustomerUpi)) {
        setSelectedTier(tier);
        setUpiError(INVALID_UPI_MSG);
        setError(INVALID_UPI_MSG);
        checkoutCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.setTimeout(() => customerUpiInputRef.current?.focus(), 120);
        return;
      }
    } else if (cleanCustomerUpi && !isValidUpiIdClient(cleanCustomerUpi)) {
      setSelectedTier(tier);
      setUpiError(INVALID_UPI_MSG);
      setError(INVALID_UPI_MSG);
      checkoutCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => customerUpiInputRef.current?.focus(), 120);
      return;
    }

    inFlightRef.current = true;
    setUpiError('');
    setSelectedTier(tier);
    setError('');
    setSuccessMsg('');
    setPaymentResult(null);
    checkoutSettledRef.current = false;
    setRzpLoading(true);
    setPaymentStageText('Creating secure Razorpay order...');

    const preferredBlock =
      paymentMethodChoice === 'other'
        ? ['block.other_block', 'block.upi_block']
        : ['block.upi_block', 'block.other_block'];

    const upiBlockLabel =
      paymentMethodChoice === 'gpay'
        ? 'Google Pay (UPI)'
        : paymentMethodChoice === 'phonepe'
        ? 'PhonePe (UPI)'
        : paymentMethodChoice === 'paytm'
        ? 'Paytm (UPI)'
        : 'Pay via UPI ID / PhonePe / GPay / Paytm';

    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay checkout. Please check your internet connection.');
      }

      const order = await createRazorpayOrderApi({
        planTier: tier,
        ...(cleanCustomerUpi ? { upiId: cleanCustomerUpi } : {}),
      });

      setPaymentStageText('Opening Razorpay Checkout...');

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'ReplyWala Pro',
        description: order.planName || nameForTier,
        order_id: order.orderId,
        prefill: {
          name: profile?.fullName || account?.fullName || '',
          email: account?.email || firebaseUser.email || '',
          ...(cleanCustomerUpi ? { vpa: cleanCustomerUpi } : {}),
        },
        readonly: {
          email: Boolean(account?.email || firebaseUser.email),
        },
        method: {
          upi: true,
          card: true,
          netbanking: true,
          wallet: true,
        },
        config: {
          display: {
            blocks: {
              upi_block: {
                name: upiBlockLabel,
                instruments: [{ method: 'upi' }],
              },
              other_block: {
                name: 'Cards, Netbanking & Wallets',
                instruments: [
                  { method: 'card' },
                  { method: 'netbanking' },
                  { method: 'wallet' },
                ],
              },
            },
            sequence: preferredBlock,
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        theme: {
          color: '#6C4CF1',
        },
        modal: {
          ondismiss: () => {
            inFlightRef.current = false;
            setRzpLoading(false);
            setPaymentStageText(null);
            if (!checkoutSettledRef.current) {
              setPaymentResult({
                status: 'failed',
                method: 'razorpay',
                planTier: tier,
                planName: order.planName || nameForTier,
                amountInr: order.amountInr ?? amountForTier,
                orderId: order.orderId,
                referenceId: order.orderId,
                failureCategory: 'cancelled',
              });
            }
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          checkoutSettledRef.current = true;
          setPaymentStageText('Verifying payment securely on server...');
          try {
            const verified = await verifyRazorpayPaymentApi({
              ...response,
              planTier: tier,
            });
            const isCaptured =
              verified.verified &&
              (verified.status === 'captured' || verified.status === 'active');

            if (isCaptured) {
              setPendingOrderId(null);
              const activatedImmediately = usesCloudFunctions && verified.status === 'active';
              if (!usesCloudFunctions && !verified.alreadyProcessed) {
                try {
                  await submitUpgradeRequest({
                    uid: firebaseUser.uid,
                    userName: profile?.fullName || account?.fullName || 'ReplyWala User',
                    userEmail: account?.email || firebaseUser.email || 'user@replywala.app',
                    planTier: verified.planTier,
                    amountInr: verified.amountInr,
                    paymentMethod: 'razorpay',
                    paymentReference: verified.paymentId,
                  });
                } catch (queueErr) {
                  console.warn('Post-verification queue record skipped:', queueErr);
                }
              }

              const expiresLabel = formatExpiryDate(verified.expiresAt) || undefined;
              setSuccessMsg(
                activatedImmediately
                  ? `Payment Successful! (${verified.paymentId} · ₹${verified.amountInr}) ${verified.planName || nameForTier} is now ACTIVE.`
                  : `Payment Successful! (${verified.paymentId} · ₹${verified.amountInr}) ${
                      verified.webhookConfirmed ? 'Webhook confirmed.' : 'Server signature verified.'
                    }`
              );
              setPaymentResult({
                status: 'success',
                method: 'razorpay',
                planTier: verified.planTier,
                planName: verified.planName || nameForTier,
                amountInr: verified.amountInr,
                orderId: verified.orderId || response.razorpay_order_id,
                referenceId: verified.paymentId,
                timestamp: formatIstTimestamp(),
                expiresAtLabel: expiresLabel,
                activatedImmediately,
                webhookConfirmed: Boolean(verified.webhookConfirmed),
                isTestMode: order.gatewayMode === 'test' || gatewayMode === 'test',
              });

              const [updated, payments] = await Promise.all([
                fetchUserUpgradeRequests(firebaseUser.uid).catch(() => myRequests),
                fetchUserPayments(firebaseUser.uid).catch(() => firestorePayments),
                refreshUserData(),
              ]);
              setMyRequests(updated);
              setFirestorePayments(payments);
            } else {
              // Payment authorized or still awaiting final capture/webhook confirmation
              setPendingOrderId(response.razorpay_order_id || order.orderId);
              setSuccessMsg('');
              setPaymentResult({
                status: 'pending',
                method: 'razorpay',
                planTier: verified.planTier || tier,
                planName: verified.planName || nameForTier,
                amountInr: verified.amountInr ?? (order.amountInr ?? amountForTier),
                orderId: response.razorpay_order_id || order.orderId,
                referenceId: verified.paymentId || response.razorpay_payment_id,
                isTestMode: order.gatewayMode === 'test' || gatewayMode === 'test',
                isCheckingStatus: false,
              });
            }
          } catch (verifyErr) {
            const rawMsg =
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Payment Failed. Please try again.';
            setError(rawMsg);
            setPaymentResult({
              status: 'failed',
              method: 'razorpay',
              planTier: tier,
              planName: order.planName || nameForTier,
              amountInr: order.amountInr ?? amountForTier,
              orderId: response.razorpay_order_id || order.orderId,
              referenceId: response.razorpay_payment_id || response.razorpay_order_id,
              failureCategory: 'verify_error',
              rawReason: rawMsg,
            });
          } finally {
            inFlightRef.current = false;
            setRzpLoading(false);
            setPaymentStageText(null);
          }
        },
      });
      rzp.on('payment.failed', (failRes) => {
        checkoutSettledRef.current = true;
        inFlightRef.current = false;
        const rawDesc = failRes?.error?.description || '';
        const rawReason = failRes?.error?.reason || '';
        const rawCode = failRes?.error?.code || '';
        const displayMsg = rawDesc || 'Payment Failed. Please try again.';
        setError(displayMsg);
        setPaymentResult({
          status: 'failed',
          method: 'razorpay',
          planTier: tier,
          planName: order.planName || nameForTier,
          amountInr: order.amountInr ?? amountForTier,
          orderId: failRes?.error?.metadata?.order_id || order.orderId,
          referenceId:
            failRes?.error?.metadata?.payment_id ||
            failRes?.error?.metadata?.order_id ||
            order.orderId,
          failureCategory: classifyPaymentFailure(`${rawCode} ${rawReason}`, rawDesc),
          rawReason: displayMsg,
        });
        setRzpLoading(false);
        setPaymentStageText(null);
      });
      setPaymentStageText('Waiting for payment completion...');
      rzp.open();
    } catch (err) {
      inFlightRef.current = false;
      const msg = err instanceof Error ? err.message : 'Payment Failed. Please try again.';
      const isInvalidUpiErr = msg.toLowerCase().includes('invalid upi id');
      if (isInvalidUpiErr) {
        setUpiError(INVALID_UPI_MSG);
      }
      setError(isInvalidUpiErr ? INVALID_UPI_MSG : msg);
      if (!isInvalidUpiErr) {
        setPaymentResult({
          status: 'failed',
          method: 'razorpay',
          planTier: tier,
          planName: nameForTier,
          amountInr: amountForTier,
          failureCategory: classifyPaymentFailure('', msg),
          rawReason: msg,
        });
      }
      setRzpLoading(false);
      setPaymentStageText(null);
    }
  };

  return (
    <div className="space-y-6 relative">
      {/* Full Loading Overlay during Razorpay Order / Verification */}
      {rzpLoading && paymentStageText && (
        <div
          className="fixed inset-0 z-[65] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="status"
          aria-live="polite"
        >
          <div className="bg-white dark:bg-[#171525] border border-[#6C4CF1]/30 rounded-3xl px-7 py-6 shadow-2xl text-center max-w-xs w-full space-y-3">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[#6C4CF1]/10 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-[#6C4CF1] animate-spin" />
            </div>
            <div className="font-display text-base font-bold text-[#24213A] dark:text-white">
              Please Wait...
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {paymentStageText}
            </p>
            <div className="text-[11px] text-slate-400">
              Do not refresh or close this window.
            </div>
          </div>
        </div>
      )}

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
                {subscription?.planName || 'Pro Plan'} Active · {remainingCredits} / {totalAllowance} left
                {activeExpiryLabel ? ` · Valid till ${activeExpiryLabel}` : ''}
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

        {/* Urban / Metro College Value Anchor */}
        <div className="mt-4 pt-3.5 border-t border-slate-200/70 dark:border-[#26233A] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Coffee className="w-4 h-4 text-[#6C4CF1] shrink-0" />
            <span>
              <strong>1 Coffee Date = ₹350+</strong> · ReplyWala Pro ={' '}
              <strong className="text-[#6C4CF1] dark:text-[#A78BFA]">
                sirf ₹{Math.max(1, Math.round(monthlyPrice / 30))}/day
              </strong>
            </span>
          </div>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Delhi · Mumbai · Hyderabad · Bengaluru · Pune
          </span>
        </div>
      </div>

      {/* Quick Pocket Passes: ₹10 Trial · ₹49 Weekend · ₹79 Campus · ₹99 Power */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            Quick Pocket Passes (No Long Commitment)
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Instant UPI / PhonePe / GPay / Paytm
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Trial Pass ₹10 / 1 Day */}
          <div
            onClick={() => setSelectedTier('starter10')}
            className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col justify-between transition-all cursor-pointer ${
              selectedTier === 'starter10'
                ? 'bg-white dark:bg-[#19162B] border-sky-500 shadow-lg shadow-sky-500/10'
                : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] hover:border-sky-400/70'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300">
                  <Sparkles className="w-3 h-3" />
                  ₹10 TRY
                </span>
                <span className="text-[10px] font-semibold text-slate-500">1 Day</span>
              </div>
              <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                Trial Pass
              </h3>
              <div className="mt-2 mb-0.5 flex items-baseline gap-1">
                <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                  ₹{starter10Price}
                </span>
                <span className="text-[11px] text-slate-500">/ 1 day</span>
              </div>
              <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300 mb-3">
                Ek din try karke dekhein
              </div>
              <ul className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                  <span>
                    <strong>{starter10Credits} AI Credits</strong> (24 hours)
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                  <span>Screenshot AI + Tarif Mode</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                  <span>4-Reply Quick Coach</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={rzpLoading}
              onClick={(e) => {
                e.stopPropagation();
                if (canPayOnline) {
                  void handleRazorpayPay('starter10');
                } else {
                  setSelectedTier('starter10');
                  setShowManualFallback(true);
                  upiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className="mt-4 w-full min-h-[42px] px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pay ₹{starter10Price} Now
            </button>
          </div>

          {/* Weekend Pass ₹49 / 3 Days */}
          <div
            onClick={() => setSelectedTier('mini49')}
            className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col justify-between transition-all cursor-pointer ${
              selectedTier === 'mini49'
                ? 'bg-white dark:bg-[#19162B] border-pink-500 shadow-lg shadow-pink-500/10'
                : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] hover:border-pink-400/70'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-700 dark:text-pink-300">
                  <Zap className="w-3 h-3" />
                  WEEKEND
                </span>
                <span className="text-[10px] font-semibold text-slate-500">3 Days</span>
              </div>
              <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                Weekend Pass
              </h3>
              <div className="mt-2 mb-0.5 flex items-baseline gap-1">
                <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                  ₹{mini49Price}
                </span>
                <span className="text-[11px] text-slate-500">/ 3 days</span>
              </div>
              <div className="text-[11px] font-medium text-pink-700 dark:text-pink-300 mb-3">
                Date, party ya trip ke liye
              </div>
              <ul className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-pink-500 shrink-0 mt-0.5" />
                  <span>
                    <strong>{mini49Credits} AI Credits / Day</strong> (3 days)
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-pink-500 shrink-0 mt-0.5" />
                  <span>Photo Tarif + Chat Screenshot</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-pink-500 shrink-0 mt-0.5" />
                  <span>11 Indian Languages</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={rzpLoading}
              onClick={(e) => {
                e.stopPropagation();
                if (canPayOnline) {
                  void handleRazorpayPay('mini49');
                } else {
                  setSelectedTier('mini49');
                  setShowManualFallback(true);
                  upiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className="mt-4 w-full min-h-[42px] px-3 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pay ₹{mini49Price} Now
            </button>
          </div>

          {/* High-Margin Impulse Tripwire: Campus Pass ₹79 / 7 Days */}
          <div
            onClick={() => setSelectedTier('weekly')}
            className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col justify-between transition-all cursor-pointer ${
              selectedTier === 'weekly'
                ? 'bg-white dark:bg-[#19162B] border-amber-500 shadow-lg shadow-amber-500/10'
                : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] hover:border-amber-400/70'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <Flame className="w-3 h-3" />
                  CAMPUS TRY
                </span>
                <span className="text-[10px] font-semibold text-slate-500">7 Days</span>
              </div>
              <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                Campus Pass
              </h3>
              <div className="mt-2 mb-0.5 flex items-baseline gap-1">
                <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                  ₹{weeklyPrice}
                </span>
                <span className="text-[11px] text-slate-500">/ week</span>
              </div>
              <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300 mb-3">
                Fest, week ya first date sprint
              </div>
              <ul className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>
                    <strong>{weeklyCredits} AI Credits / Day</strong> (7 days)
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>IG Story &amp; Hinge/Bumble Openers</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>Screenshot OCR + Voice Input</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={rzpLoading}
              onClick={(e) => {
                e.stopPropagation();
                if (canPayOnline) {
                  void handleRazorpayPay('weekly');
                } else {
                  setSelectedTier('weekly');
                  setShowManualFallback(true);
                  upiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className="mt-4 w-full min-h-[42px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pay ₹{weeklyPrice} Now
            </button>
          </div>

          {/* Power Pass ₹99 / 14 Days */}
          <div
            onClick={() => setSelectedTier('sprint99')}
            className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col justify-between transition-all cursor-pointer ${
              selectedTier === 'sprint99'
                ? 'bg-white dark:bg-[#19162B] border-orange-500 shadow-lg shadow-orange-500/10'
                : 'bg-white dark:bg-[#171525] border-orange-300/60 dark:border-orange-700/50 hover:border-orange-500'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300">
                  <Flame className="w-3 h-3" />
                  HOT ₹99
                </span>
                <span className="text-[10px] font-semibold text-slate-500">14 Days</span>
              </div>
              <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                Power Pass
              </h3>
              <div className="mt-2 mb-0.5 flex items-baseline gap-1">
                <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                  ₹{sprint99Price}
                </span>
                <span className="text-[11px] text-slate-500">/ 14 days</span>
              </div>
              <div className="text-[11px] font-medium text-orange-700 dark:text-orange-300 mb-3">
                Sirf ₹{Math.max(1, Math.round(sprint99Price / 14))}/day · 2 week full power
              </div>
              <ul className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                  <span>
                    <strong>{sprint99Credits} AI Credits / Day</strong> (14 days)
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                  <span>All Screenshot &amp; Tarif Tools</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                  <span>Dry Chat &amp; Apology Coach</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={rzpLoading}
              onClick={(e) => {
                e.stopPropagation();
                if (canPayOnline) {
                  void handleRazorpayPay('sprint99');
                } else {
                  setSelectedTier('sprint99');
                  setShowManualFallback(true);
                  upiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className="mt-4 w-full min-h-[42px] px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pay ₹{sprint99Price} Now
            </button>
          </div>
        </div>
      </div>

      {/* Full Value Plans: Free + Monthly ₹199 + Yearly ₹1499 */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Free Starter Plan */}
        <div
          className={`rounded-2xl p-4 sm:p-5 border flex flex-col justify-between ${
            !isPremium
              ? 'bg-slate-50/90 dark:bg-[#131120] border-slate-300/80 dark:border-[#2B2742]'
              : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] opacity-85'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Starter Trial
              </span>
              {!isPremium && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    remainingCredits <= 0
                      ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-[#26233A] dark:text-slate-200'
                  }`}
                >
                  {remainingCredits <= 0 ? 'Limit Over' : 'Current'}
                </span>
              )}
            </div>
            <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
              Free Plan
            </h3>
            <div className="mt-2 mb-3 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                ₹{pricing.freePriceInr}
              </span>
              <span className="text-[11px] text-slate-500">/ {pricing.freeDailyCredits} uses</span>
            </div>
            <ul className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                <span>{pricing.freeDailyCredits} Free AI Replies</span>
              </li>
              <li className="flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                <span>5 Tones + 11 Languages</span>
              </li>
              <li className="flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                <span>Basic Text Replies</span>
              </li>
            </ul>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-[#26233A] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {remainingCredits <= 0 && !isPremium
              ? '0 credits left — Upgrade now'
              : `${remainingCredits} credits left`}
          </div>
        </div>

        {/* Most Popular: Pro Monthly ₹199 */}
        <div
          onClick={() => setSelectedTier('monthly')}
          className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col justify-between transition-all cursor-pointer relative ${
            selectedTier === 'monthly'
              ? 'bg-gradient-to-b from-[#F8F6FF] to-white dark:from-[#211A3B] dark:to-[#171525] border-[#6C4CF1] shadow-lg shadow-[#6C4CF1]/15'
              : 'bg-white dark:bg-[#171525] border-[#6C4CF1]/40 hover:border-[#6C4CF1]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6C4CF1] text-white">
                MOST POPULAR
              </span>
              <span className="text-[10px] font-semibold text-slate-500">30 Days</span>
            </div>
            <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
              Pro Monthly
            </h3>
            <div className="mt-2 mb-0.5 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                ₹{monthlyPrice}
              </span>
              <span className="text-[11px] text-slate-500">/ month</span>
            </div>
            <div className="text-[11px] font-medium text-[#6C4CF1] dark:text-[#A78BFA] mb-3">
              Sirf ₹{(monthlyPrice / 30).toFixed(1)}/day · Chai se sasta
            </div>
            <ul className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0 mt-0.5" />
                <span>
                  <strong>{pricing.premiumDailyCredits} AI Credits / Day</strong> (4,500+/mo)
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0 mt-0.5" />
                <span>Unlimited Screenshot OCR &amp; Voice</span>
              </li>
              <li className="flex items-start gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0 mt-0.5" />
                <span>Gift, Birthday &amp; Date Planner</span>
              </li>
              <li className="flex items-start gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0 mt-0.5" />
                <span>Dry &ldquo;Hmm&rdquo; &amp; Fight Solver</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={rzpLoading}
            onClick={(e) => {
              e.stopPropagation();
              if (canPayOnline) {
                void handleRazorpayPay('monthly');
              } else {
                setSelectedTier('monthly');
                setShowManualFallback(true);
                upiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }}
            className="mt-4 w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors shadow-sm shadow-[#6C4CF1]/25"
          >
            <CreditCard className="w-3.5 h-3.5" />
            Pay ₹{monthlyPrice} Now
          </button>
        </div>

        {/* Best Value: Pro Yearly ₹1499 */}
        <div
          onClick={() => setSelectedTier('yearly')}
          className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col justify-between transition-all cursor-pointer ${
            selectedTier === 'yearly'
              ? 'bg-gradient-to-b from-emerald-50/70 to-white dark:from-emerald-950/25 dark:to-[#171525] border-[#16A34A] shadow-lg shadow-emerald-500/15'
              : 'bg-white dark:bg-[#171525] border-emerald-400/50 hover:border-[#16A34A]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                SAVE {yearlySavingsPct}%
              </span>
              <span className="text-[10px] font-semibold text-slate-500">12 Months</span>
            </div>
            <h3 className="font-display text-base font-bold text-[#24213A] dark:text-white">
              Pro Yearly Saver
            </h3>
            <div className="mt-2 mb-0.5 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold tabular-nums text-[#24213A] dark:text-white">
                ₹{yearlyPrice}
              </span>
              <span className="text-[11px] text-slate-500">/ year</span>
            </div>
            <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mb-3">
              ~₹{yearlyMonthlyEquiv}/mo · Save ₹{yearlySavingsInr}!
            </div>
            <ul className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-1.5">
                <Crown className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Full Year Pro</strong> (sirf ₹{(yearlyPrice / 365).toFixed(1)}/day)
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <Crown className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>{pricing.premiumDailyCredits} AI Credits / Day All Year</span>
              </li>
              <li className="flex items-start gap-1.5">
                <Crown className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>All 11 Tools + Priority Speed</span>
              </li>
              <li className="flex items-start gap-1.5">
                <Crown className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Full Chat Export &amp; Playbooks</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={rzpLoading}
            onClick={(e) => {
              e.stopPropagation();
              if (canPayOnline) {
                void handleRazorpayPay('yearly');
              } else {
                setSelectedTier('yearly');
                setShowManualFallback(true);
                upiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }}
            className="mt-4 w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <Crown className="w-3.5 h-3.5" />
            Pay ₹{yearlyPrice} Now
          </button>
        </div>
      </div>

      {/* Secure Online Payment Checkout Panel */}
      <div
        ref={checkoutCardRef}
        className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-sm sm:text-base font-bold text-[#24213A] dark:text-white flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              100% Secure Razorpay Checkout
              {canPayOnline && gatewayMode === 'test' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  TEST MODE
                </span>
              )}
              {canPayOnline && gatewayMode === 'live' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                  LIVE MODE
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Selected: <strong className="text-[#24213A] dark:text-white">{selectedPlanLabel}</strong> ·{' '}
              <strong className="text-[#6C4CF1] dark:text-[#A78BFA]">₹{selectedAmount} INR</strong>
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 px-2.5 py-1 rounded-full">
            <BadgeCheck className="w-3.5 h-3.5" />
            Server-Verified Payments
          </div>
        </div>

        {canPayOnline && (
          <div className="space-y-3.5">
            {/* Payment Method Selector */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Choose Payment Method
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: 'upi_id', label: 'UPI ID', sub: 'Enter VPA', accent: 'border-[#6C4CF1] bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-[#A78BFA]', icon: 'upi' },
                    { id: 'gpay', label: 'Google Pay', sub: 'Instant UPI', accent: 'border-[#1A73E8] bg-[#1A73E8]/10 text-[#1A73E8] dark:text-sky-300', icon: 'app' },
                    { id: 'phonepe', label: 'PhonePe', sub: 'Instant UPI', accent: 'border-[#5F259F] bg-[#5F259F]/10 text-[#5F259F] dark:text-purple-300', icon: 'app' },
                    { id: 'paytm', label: 'Paytm', sub: 'UPI / Wallet', accent: 'border-[#00BAF2] bg-[#00BAF2]/10 text-[#0088B8] dark:text-cyan-300', icon: 'app' },
                    { id: 'other', label: 'Card / Bank', sub: 'Netbanking', accent: 'border-[#16A34A] bg-emerald-500/10 text-[#16A34A] dark:text-emerald-300', icon: 'bank' },
                  ] as const
                ).map((m) => {
                  const active = paymentMethodChoice === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setPaymentMethodChoice(m.id);
                        setUpiError('');
                        setError('');
                      }}
                      className={`min-h-[54px] px-2.5 py-2 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-2 ${
                        active
                          ? m.accent
                          : 'border-slate-200 dark:border-[#2B2742] bg-[#F8F7FF]/60 dark:bg-[#100F1A] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {m.icon === 'bank' ? (
                        <Landmark className="w-4 h-4 shrink-0" />
                      ) : m.icon === 'upi' ? (
                        <CreditCard className="w-4 h-4 shrink-0" />
                      ) : (
                        <Smartphone className="w-4 h-4 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-tight truncate">{m.label}</div>
                        <div className="text-[10px] opacity-75 leading-tight truncate">{m.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* UPI ID Input & Pre-Flight Validation */}
            {paymentMethodChoice === 'upi_id' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="customer-upi-id"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Enter Your UPI ID
                </label>
                <div className="relative">
                  <input
                    ref={customerUpiInputRef}
                    id="customer-upi-id"
                    type="text"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={customerUpiId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomerUpiId(val);
                      if (upiError) {
                        setUpiError(!val.trim() || isValidUpiIdClient(val) ? '' : INVALID_UPI_MSG);
                      }
                      if (error === INVALID_UPI_MSG) setError('');
                    }}
                    placeholder="e.g., yourname@okicici, 9876543210@ybl, name@paytm"
                    aria-invalid={Boolean(upiError)}
                    className={`w-full px-3.5 py-3 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border text-sm font-mono focus:outline-none transition-colors ${
                      upiError
                        ? 'border-red-500 focus:border-red-500'
                        : customerUpiId.trim() && isValidUpiIdClient(customerUpiId)
                        ? 'border-emerald-500 focus:border-emerald-500'
                        : 'border-slate-200 dark:border-[#2B2742] focus:border-[#6C4CF1]'
                    }`}
                  />
                  {customerUpiId.trim() && isValidUpiIdClient(customerUpiId) && (
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] absolute right-3 top-1/2 -translate-y-1/2" />
                  )}
                </div>
                {upiError ? (
                  <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{upiError}</span>
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Validated before payment starts — supports @okicici, @okaxis, @ybl, @ibl, @axl, @paytm and all UPI handles.
                  </p>
                )}
              </div>
            )}

            {/* Primary Checkout CTA */}
            <button
              type="button"
              disabled={rzpLoading || checkingPendingStatus}
              onClick={() => void handleRazorpayPay(selectedTier)}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-md shadow-[#6C4CF1]/20 transition-colors"
            >
              {rzpLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              Pay ₹{selectedAmount} Securely ({selectedPlanLabel})
            </button>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Check className="w-3 h-3 text-[#16A34A]" /> No fake success — verified server-side
              </span>
              <span className="inline-flex items-center gap-1">
                <Check className="w-3 h-3 text-[#16A34A]" /> Duplicate payment protection
              </span>
              <span className="inline-flex items-center gap-1">
                <Check className="w-3 h-3 text-[#16A34A]" /> Webhook-backed records
              </span>
            </div>
          </div>
        )}

        {isAdmin && canPayOnline && gatewayMode === 'live' && (
          <div className="p-3 rounded-xl bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Admin Notice:</strong> Server is currently using{' '}
              <code className="font-mono font-semibold">rzp_live_...</code> keys (real money). To test ₹10 / ₹49 / ₹99 safely without charging real money, switch your secrets to{' '}
              <code className="font-mono font-semibold">rzp_test_...</code> keys.
            </span>
          </div>
        )}

        {isAdmin && usesCloudFunctions && (
          <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Admin Notice:</strong>{' '}
              <code className="font-mono font-semibold">VITE_USE_FIREBASE_FUNCTIONS=true</code> is active. Make sure Firebase Cloud Functions (<code className="font-mono">createRazorpayOrder</code>, <code className="font-mono">verifyRazorpayPayment</code>, <code className="font-mono">razorpayWebhook</code>) are deployed — otherwise set it to <code className="font-mono">"false"</code> to use the built-in server API.
            </span>
          </div>
        )}

        {!canPayOnline && (
          <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Online Razorpay keys are not connected yet on this server. Add{' '}
              <code className="font-mono font-semibold">RAZORPAY_KEY_ID</code> &amp;{' '}
              <code className="font-mono font-semibold">RAZORPAY_KEY_SECRET</code> (or deploy Firebase Cloud Functions) to enable instant checkout. Fallback manual activation is available below.
            </span>
          </div>
        )}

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

        {/* Clearly Separated Fallback Manual Activation Section */}
        <div ref={upiSectionRef} className="pt-3 border-t border-slate-100 dark:border-[#26233A]">
          <button
            type="button"
            onClick={() => setShowManualFallback((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#6C4CF1] dark:hover:text-[#A78BFA] cursor-pointer py-1"
          >
            <span className="inline-flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              {canPayOnline
                ? 'Fallback Option: Direct UPI (PhonePe / GPay / Paytm)'
                : 'Direct UPI Payment: PhonePe / Google Pay / Paytm'}
            </span>
            {showManualFallback ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showManualFallback && (
            <form onSubmit={handleSubmitUpiRequest} className="mt-3 space-y-4">
              <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {hasUpiConfigured
                        ? `Step 1: Pay ₹${selectedAmount} to ${upiPayee}`
                        : `Pay ₹${selectedAmount} via PhonePe, Google Pay, or Paytm`}
                    </div>
                    {hasUpiConfigured && (
                      <div className="font-mono text-sm sm:text-base font-bold text-[#24213A] dark:text-white mt-0.5 break-all">
                        {pricing.upiId}
                      </div>
                    )}
                  </div>
                  {hasUpiConfigured && (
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
                  )}
                </div>

                {/* Always-visible PhonePe / Google Pay / Paytm / Any UPI buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { name: 'PhonePe', href: phonePeLink, cls: 'bg-[#5F259F] hover:bg-[#4E1D85]' },
                    { name: 'Google Pay', href: gpayLink, cls: 'bg-[#1A73E8] hover:bg-[#1558B0]' },
                    { name: 'Paytm', href: paytmLink, cls: 'bg-[#00BAF2] hover:bg-[#0099C7]' },
                    { name: 'Any UPI App', href: upiLink, cls: 'bg-[#16A34A] hover:bg-[#15803D]' },
                  ].map((app) =>
                    hasUpiConfigured ? (
                      <a
                        key={app.name}
                        href={app.href}
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${app.cls}`}
                      >
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                        <span>{app.name}</span>
                      </a>
                    ) : (
                      <button
                        key={app.name}
                        type="button"
                        onClick={() => handleUnconfiguredUpiTap(app.name)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${app.cls}`}
                      >
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                        <span>{app.name}</span>
                      </button>
                    )
                  )}
                </div>

                {hasUpiConfigured ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Desktop par ho ya button open na ho? UPI ID copy karke PhonePe / GPay / Paytm se ₹{selectedAmount} pay karein aur neeche 12-digit UTR number dalein.
                  </p>
                ) : isAdmin ? (
                  <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2">
                    <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                      Admin Quick Setup: In buttons ko live karne ke liye apna UPI ID save karein
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        ref={quickUpiInputRef}
                        type="text"
                        value={quickUpiInput}
                        onChange={(e) => setQuickUpiInput(e.target.value)}
                        placeholder="e.g., yourname@ybl or yourname@okaxis"
                        className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#171525] border border-amber-300 dark:border-amber-700/60 text-xs focus:outline-none focus:border-[#6C4CF1]"
                      />
                      <button
                        type="button"
                        disabled={savingQuickUpi}
                        onClick={handleSaveQuickUpi}
                        className="min-h-[38px] px-4 py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
                      >
                        {savingQuickUpi && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {savingQuickUpi ? 'Saving...' : 'Save UPI ID'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-amber-800 dark:text-amber-200">
                    Direct UPI buttons activate karne ke liye Admin ka UPI ID setup pending hai. Neeche Request Activation note bhej sakte hain.
                  </p>
                )}
              </div>

              <div className="grid sm:grid-cols-3 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    {hasUpiConfigured
                      ? `Step 2: 12-Digit UTR / Transaction ID for ${selectedPlanLabel} (₹${selectedAmount})`
                      : `Activation Note for ${selectedPlanLabel} (₹${selectedAmount})`}
                  </label>
                  <input
                    type="text"
                    value={upiRef}
                    onChange={(e) => setUpiRef(e.target.value)}
                    placeholder={
                      hasUpiConfigured
                        ? 'e.g., 434912345678 (12-digit UTR from app)'
                        : 'e.g., Need activation via PhonePe / GPay'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-4 py-2.5 rounded-xl border border-[#6C4CF1] text-[#6C4CF1] dark:text-[#A78BFA] hover:bg-[#6C4CF1]/10 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting
                    ? 'Submitting...'
                    : hasUpiConfigured
                    ? 'Verify UPI Payment'
                    : 'Request Activation'}
                </button>
              </div>
            </form>
          )}
        </div>

        {onOpenLegal && (
          <div className="pt-3 border-t border-slate-100 dark:border-[#26233A] text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>By subscribing, you agree to our</span>
            <button type="button" onClick={() => onOpenLegal('terms')} className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer">
              Terms
            </button>
            <span>·</span>
            <button type="button" onClick={() => onOpenLegal('privacy')} className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer">
              Privacy Policy
            </button>
            <span>·</span>
            <button type="button" onClick={() => onOpenLegal('refund')} className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer">
              Refund &amp; Return Policy
            </button>
            <span>·</span>
            <button type="button" onClick={() => onOpenLegal('shipping')} className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer">
              Digital Delivery
            </button>
            <span>·</span>
            <button type="button" onClick={() => onOpenLegal('disclaimer')} className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer">
              Disclaimer
            </button>
            <span>·</span>
            <button type="button" onClick={() => onOpenLegal('contact')} className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer">
              Contact Us
            </button>
          </div>
        )}
      </div>

      {/* Free Alternative: Refer & Earn (+5 Free Credits) */}
      {!isPremium && <ReferAndEarnCard compact />}

      {/* Verified Razorpay Payment History (Firestore) */}
      {firestorePayments.length > 0 && (
        <div className="bg-white dark:bg-[#171525] border border-emerald-200/70 dark:border-emerald-900/50 rounded-2xl p-5 space-y-3">
          <div className="font-display text-sm font-bold text-[#24213A] dark:text-white flex items-center gap-2">
            <BadgeCheck className="w-4 h-4 text-[#16A34A]" />
            Verified Payment History
          </div>
          <div className="divide-y divide-slate-100 dark:divide-[#26233A]">
            {firestorePayments.map((pay) => (
              <div key={pay.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#24213A] dark:text-white">
                    {pay.planName || getTierLabel(pay.planTier)} (₹{pay.amountInr})
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    {pay.paymentId ? `Pay: ${pay.paymentId}` : `Order: ${pay.orderId}`}
                    {pay.webhookConfirmed ? ' · Webhook Confirmed' : ''}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-bold capitalize ${
                    pay.status === 'captured'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : pay.status === 'failed'
                      ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {pay.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* User's Recent Upgrade Requests */}
      {(loadingReqs || myRequests.length > 0) && (
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-3">
          <div className="font-display text-sm font-bold text-[#24213A] dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#6C4CF1]" />
            Your Subscription Requests &amp; Records
          </div>
          {loadingReqs ? (
            <div className="text-xs text-slate-500">Loading requests...</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#26233A]">
              {myRequests.map((req) => (
                <div key={req.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#24213A] dark:text-white">
                      {getTierLabel(req.planTier)} (₹{req.amountInr})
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

      <PaymentResultModal
        result={paymentResult}
        userName={profile?.fullName || account?.fullName}
        appLanguage={appLanguage}
        premiumDailyCredits={pricing.premiumDailyCredits}
        hasUpiFallback={hasUpiConfigured}
        onClose={() => setPaymentResult(null)}
        onDoneSuccess={() => {
          setPaymentResult(null);
          if (isModal && onClose) onClose();
        }}
        onCheckStatus={
          pendingOrderId
            ? () => void checkPendingOrderStatus(pendingOrderId, false)
            : paymentResult?.orderId
            ? () => void checkPendingOrderStatus(paymentResult.orderId!, false)
            : undefined
        }
        onRetryRazorpay={() => {
          void handleRazorpayPay(paymentResult?.planTier || selectedTier);
        }}
        onSwitchToUpi={() => {
          setShowManualFallback(true);
          setTimeout(() => {
            upiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            const input = upiSectionRef.current?.querySelector('input');
            if (input) input.focus();
          }, 80);
        }}
        onOpenLegal={onOpenLegal}
      />
    </div>
  );
}

export function SubscriptionModal({ onOpenLegal }: { onOpenLegal?: (section: LegalSection) => void }) {
  const { subscriptionModalOpen, subscriptionModalReason, closeSubscriptionModal } = useAuth();
  if (!subscriptionModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Subscription Plans"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#F8F7FF] dark:bg-[#0E0D16] border border-slate-200 dark:border-[#26233A] p-4 sm:p-6 shadow-2xl my-auto">
        <SubscriptionPlanContent
          reason={subscriptionModalReason}
          onClose={closeSubscriptionModal}
          onOpenLegal={onOpenLegal}
          isModal
        />
      </div>
    </div>
  );
}

export function SubscriptionPlansView({ onOpenLegal }: { onOpenLegal?: (section: LegalSection) => void }) {
  const { remainingCredits, credits } = useAuth();
  const reason = credits?.plan !== 'premium' && remainingCredits <= 0 ? 'exhausted' : 'upgrade';
  return <SubscriptionPlanContent reason={reason} onOpenLegal={onOpenLegal} />;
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
              ? '10 मुफ़्त उपयोग पूरे हो गए — आगे इस्तेमाल के लिए प्लान चुनें'
              : appLanguage === 'English'
              ? '10 Free Uses Complete — Upgrade to Continue'
              : '10 Free Recharge Khatam — Ab Best Plan Chunein'}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {appLanguage === 'Hindi'
              ? '₹79 कैंपस पास, ₹199 मंथली या ₹1499 ईयरली से तुरंत अनलॉक करें या दोस्त को इनवाइट करें (+5 फ्री)।'
              : '₹79 Campus Pass, ₹199 Pro Monthly ya ₹1499 Yearly chunein — ya dost invite karke +5 Free Credits paayein.'}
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
