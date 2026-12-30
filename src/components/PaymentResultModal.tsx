import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HeadphonesIcon,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import type { LegalSection } from './LegalModal';
import type { PlanTier } from '../types';
import { copyReplySafe } from '../lib/socialIntegration';

export type PaymentFailureCategory =
  | 'cancelled'
  | 'network'
  | 'bank_declined'
  | 'verify_error'
  | 'gateway_unavailable'
  | 'generic';

export interface PaymentResultState {
  status: 'success' | 'pending' | 'failed';
  method: 'razorpay' | 'upi';
  planTier: PlanTier;
  planName?: string;
  amountInr: number;
  orderId?: string;
  referenceId?: string;
  timestamp?: string;
  expiresAtLabel?: string;
  activatedImmediately?: boolean;
  webhookConfirmed?: boolean;
  isCheckingStatus?: boolean;
  failureCategory?: PaymentFailureCategory;
  rawReason?: string;
  isTestMode?: boolean;
}

export function classifyPaymentFailure(
  reasonCode?: string,
  description?: string
): PaymentFailureCategory {
  const hay = `${reasonCode || ''} ${description || ''}`.toLowerCase();
  if (!hay.trim()) return 'generic';
  if (
    hay.includes('cancel') ||
    hay.includes('dismiss') ||
    hay.includes('closed') ||
    hay.includes('abort') ||
    hay.includes('user_dropped')
  ) {
    return 'cancelled';
  }
  if (
    hay.includes('not configured') ||
    hay.includes('unavailable') ||
    hay.includes('disabled') ||
    hay.includes('503')
  ) {
    return 'gateway_unavailable';
  }
  if (
    hay.includes('verify') ||
    hay.includes('signature') ||
    hay.includes('capture') ||
    hay.includes('mismatch')
  ) {
    return 'verify_error';
  }
  if (
    hay.includes('network') ||
    hay.includes('timeout') ||
    hay.includes('load razorpay') ||
    hay.includes('offline') ||
    hay.includes('failed to fetch') ||
    hay.includes('connection')
  ) {
    return 'network';
  }
  if (
    hay.includes('declin') ||
    hay.includes('insufficient') ||
    hay.includes('balance') ||
    hay.includes('limit') ||
    hay.includes('pin') ||
    hay.includes('otp') ||
    hay.includes('bank') ||
    hay.includes('upi') ||
    hay.includes('card') ||
    hay.includes('expired') ||
    hay.includes('invalid')
  ) {
    return 'bank_declined';
  }
  return 'generic';
}

interface FailureCopy {
  title: string;
  subtitle: string;
  tips: string[];
  moneyNote: string;
  retryLabel: string;
}

function getFailureCopy(
  category: PaymentFailureCategory,
  lang: string,
  rawReason?: string
): FailureCopy {
  const cleanDetail = rawReason?.trim();

  if (lang === 'Hindi') {
    switch (category) {
      case 'cancelled':
        return {
          title: 'कोई बात नहीं! पेमेंट रद्द हो गया',
          subtitle: 'आपने पेमेंट पूरा किए बिना विंडो बंद कर दी है। आपके खाते से कोई पैसा नहीं कटा है।',
          tips: [
            'जब भी तैयार हों, नीचे से सुरक्षित रूप से दोबारा कोशिश करें।',
            'आप UPI ऐप (GPay / PhonePe / Paytm) से भी प्लान चुन सकते हैं।',
          ],
          moneyNote: 'आपकी सुरक्षा प्राथमिकता है — ₹0 कटे हैं।',
          retryLabel: 'दोबारा पेमेंट करें',
        };
      case 'network':
        return {
          title: 'इंटरनेट कनेक्शन कमजोर लग रहा है',
          subtitle: 'नेटवर्क रुकावट की वजह से पेमेंट पूरा नहीं हो सका। कृपया अपना इंटरनेट जांचकर फिर प्रयास करें।',
          tips: [
            'Wi-Fi या 4G/5G सिग्नल चेक करें।',
            'अगर पैसे कटने का मैसेज आया है, तो दोबारा पेमेंट न करें — 2 मिनट इंतज़ार करें।',
          ],
          moneyNote: 'यदि राशि कटी है तो 5–7 कार्यदिवस में बैंक से अपने-आप रिफंड हो जाएगी।',
          retryLabel: 'कनेक्शन चेक करके फिर कोशिश करें',
        };
      case 'bank_declined':
        return {
          title: 'बैंक या UPI ऐप ने पेमेंट रोक दिया',
          subtitle:
            cleanDetail ||
            'बैंक सुरक्षा, गलत UPI PIN/OTP, लिमिट या कम बैलेंस के कारण ट्रांज़ैक्शन पूरा नहीं हो पाया।',
          tips: [
            'सही UPI PIN / कार्ड डिटेल और अकाउंट बैलेंस जांचें।',
            'दूसरा UPI ऐप (GPay / PhonePe / Paytm) या डेबिट कार्ड इस्तेमाल करके देखें।',
          ],
          moneyNote: 'कोई राशि कट गई हो तो आमतौर पर 5–7 कार्यदिवस में स्वतः वापस आ जाती है।',
          retryLabel: 'दूसरे तरीके से फिर कोशिश करें',
        };
      case 'verify_error':
        return {
          title: 'पेमेंट वेरिफिकेशन में थोड़ी दिक्कत आई',
          subtitle:
            'आपका ट्रांज़ैक्शन शुरू हुआ था लेकिन सर्वर पुष्टि पूरी नहीं हो पाई। कृपया घबराएं नहीं और दोबारा पेमेंट न करें।',
          tips: [
            'नीचे दिए गए रेफरेंस ID को कॉपी करके सपोर्ट टीम को भेजें।',
            'हम आपकी पेमेंट की जांच करके प्लान तुरंत एक्टिव या रिफंड कर देंगे।',
          ],
          moneyNote: 'कृपया एक ही प्लान के लिए दो बार भुगतान न करें।',
          retryLabel: 'स्टेटस जांचें / फिर देखें',
        };
      case 'gateway_unavailable':
        return {
          title: 'ऑनलाइन पेमेंट अभी उपलब्ध नहीं है',
          subtitle: 'फिलहाल ऑनलाइन गेटवे तैयार नहीं है। आप नीचे दिए गए UPI विकल्प या सपोर्ट के माध्यम से प्लान शुरू कर सकते हैं।',
          tips: [
            'UPI विकल्प उपलब्ध होने पर उससे तुरंत भुगतान कर सकते हैं।',
            'सहायता के लिए हमसे संपर्क करें।',
          ],
          moneyNote: 'आपके खाते से कोई पैसा नहीं कटा है।',
          retryLabel: 'वापस जाएं',
        };
      default:
        return {
          title: 'पेमेंट पूरा नहीं हो सका',
          subtitle:
            cleanDetail ||
            'किसी तकनीकी कारण से यह भुगतान सफल नहीं हुआ। आप नीचे से तुरंत दोबारा प्रयास कर सकते हैं।',
          tips: [
            'दूसरे UPI ऐप या कार्ड से कोशिश करके देखें।',
            'दिक्कत बनी रहे तो हमारी सपोर्ट टीम आपकी मदद करेगी।',
          ],
          moneyNote: 'अगर राशि कटी है तो 5–7 कार्यदिवस में आपके खाते में रिफंड हो जाएगी।',
          retryLabel: 'दोबारा कोशिश करें',
        };
    }
  }

  if (lang === 'English') {
    switch (category) {
      case 'cancelled':
        return {
          title: 'No worries — payment was cancelled',
          subtitle: 'You closed the checkout before completing payment. Nothing was charged to your account.',
          tips: [
            'Retry anytime using UPI, Card, or Netbanking.',
            'You can also keep using your existing plan or invite a friend for +5 free credits.',
          ],
          moneyNote: 'Zero amount deducted — your account is completely safe.',
          retryLabel: 'Try Payment Again',
        };
      case 'network':
        return {
          title: 'Connection dropped during payment',
          subtitle: 'A network interruption stopped checkout from finishing. Please check your internet connection.',
          tips: [
            'Switch to a stable Wi-Fi or 4G/5G connection.',
            'If you received a debit SMS, do not pay again — wait 2 minutes or contact support.',
          ],
          moneyNote: 'Any debited amount from a failed transaction auto-refunds in 5–7 working days.',
          retryLabel: 'Retry Payment',
        };
      case 'bank_declined':
        return {
          title: 'Payment declined by bank or UPI app',
          subtitle:
            cleanDetail ||
            'Your bank or payment app could not approve this transaction (PIN, OTP, limit, or balance check).',
          tips: [
            'Double-check your UPI PIN, OTP, card limit, or account balance.',
            'Try another method like PhonePe, Google Pay, Paytm, or a different card.',
          ],
          moneyNote: 'If any amount was debited, it typically auto-refunds within 5–7 working days.',
          retryLabel: 'Try Another Method',
        };
      case 'verify_error':
        return {
          title: 'We could not finish verifying your payment',
          subtitle:
            'Please do not pay a second time. Copy your payment reference below and reach out to support so we can confirm and activate your plan quickly.',
          tips: [
            'Save your Payment / Reference ID using the Copy button.',
            'Our support team checks every payment mismatch on priority.',
          ],
          moneyNote: 'Please avoid making a duplicate payment.',
          retryLabel: 'Close & Check Requests',
        };
      case 'gateway_unavailable':
        return {
          title: 'Online checkout is temporarily unavailable',
          subtitle: 'Please use the UPI option below or contact support to activate your Pro subscription.',
          tips: [
            'Submit your UPI UTR / reference below if UPI is enabled.',
            'Reach out via Contact Support for quick activation help.',
          ],
          moneyNote: 'No money has been deducted from your account.',
          retryLabel: 'Back to Plans',
        };
      default:
        return {
          title: 'Payment Failed. Please try again.',
          subtitle:
            cleanDetail ||
            'Something interrupted this payment. You can safely try again or switch payment methods.',
          tips: [
            'Try again with GPay, PhonePe, Paytm, or a card.',
            'If the issue continues, contact support with the details below.',
          ],
          moneyNote: 'Any failed debit automatically reverses in 5–7 working days.',
          retryLabel: 'Try Again',
        };
    }
  }

  // Default: Warm, reassuring Hinglish
  switch (category) {
    case 'cancelled':
      return {
        title: 'Koi baat nahi! Payment cancel ho gaya',
        subtitle:
          'Aapne payment poora karne se pehle checkout band kar diya. Aapke account se ek bhi rupaya nahi kata hai.',
        tips: [
          'Jab bhi mann ho, neeche se easily dobara payment kar sakte hain.',
          'Chahein toh UPI app (GPay / PhonePe / Paytm) option bhi use kar sakte hain.',
        ],
        moneyNote: '100% safe — ₹0 deduct hue hain.',
        retryLabel: 'Dobara Payment Karein',
      };
    case 'network':
      return {
        title: 'Internet connection slow ya drop ho gaya',
        subtitle:
          'Network problem ki wajah se payment poora nahi ho saka. Ek baar signal check karke phir se try karein.',
        tips: [
          'Stable Wi-Fi ya 4G/5G network par try karein.',
          'Agar bank se paise katne ka SMS aa gaya ho toh dubara pay NA karein — 2 min wait karein.',
        ],
        moneyNote: 'Agar paise kate hon, toh failed payment ka auto-refund 5–7 working days me ho jata hai.',
        retryLabel: 'Dobara Try Karein',
      };
    case 'bank_declined':
      return {
        title: 'Bank ya UPI app ne payment rok diya',
        subtitle:
          cleanDetail ||
          'Wrong UPI PIN, OTP timeout, card limit ya low balance ki wajah se bank ne transaction approve nahi kiya.',
        tips: [
          'Apna UPI PIN, balance ya daily limit ek baar check karein.',
          'Kisi dusre app (GPay / PhonePe / Paytm) ya card se try karke dekhein.',
        ],
        moneyNote: 'Agar account se paise kat gaye hon, toh 5–7 working days me auto-refund mil jata hai.',
        retryLabel: 'Dusre Option Se Pay Karein',
      };
    case 'verify_error':
      return {
        title: 'Payment verify hone me thodi dikkat aayi',
        subtitle:
          'Tension bilkul mat lo — please dubara payment NA karein. Neeche diya Reference ID copy karke support ko bhej dein, hum turant check kar denge.',
        tips: [
          'Reference / Payment ID ko copy button se save kar lein.',
          'Hamari team jaldi verify karke aapka Pro Plan activate ya refund karegi.',
        ],
        moneyNote: 'Double payment se bachne ke liye dobara pay mat karein.',
        retryLabel: 'Close & Status Dekhein',
      };
    case 'gateway_unavailable':
      return {
        title: 'Online payment abhi available nahi hai',
        subtitle:
          'Abhi online checkout ready nahi hai. Aap neeche UPI option ya support ke through apna Pro Plan activate karwa sakte hain.',
        tips: [
          'UPI option dikh raha ho toh UTR daal kar request bhej dein.',
          'Kisi bhi help ke liye Support se seedha contact karein.',
        ],
        moneyNote: 'Aapke account se koi paisa nahi kata hai.',
        retryLabel: 'Plans Par Wapas Jayein',
      };
    default:
      return {
        title: 'Payment poora nahi ho saka',
        subtitle:
          cleanDetail ||
          'Kisi technical reason ki wajah se ye payment complete nahi ho paya. Aap dobara try kar sakte hain.',
        tips: [
          'GPay, PhonePe, Paytm ya card se dobara koshish karein.',
          'Agar phir bhi issue aaye toh neeche Support button dabaiye.',
        ],
        moneyNote: 'Failed payment ka paisa agar kat gaya ho toh 5–7 working days me auto-refund ho jata hai.',
        retryLabel: 'Dobara Try Karein',
      };
  }
}

interface PaymentResultModalProps {
  result: PaymentResultState | null;
  userName?: string;
  appLanguage: string;
  premiumDailyCredits: number;
  hasUpiFallback: boolean;
  onClose: () => void;
  onRetryRazorpay: () => void;
  onSwitchToUpi: () => void;
  onDoneSuccess: () => void;
  onCheckStatus?: () => void;
  onOpenLegal?: (section: LegalSection) => void;
}

export function PaymentResultModal({
  result,
  userName,
  appLanguage,
  premiumDailyCredits,
  hasUpiFallback,
  onClose,
  onRetryRazorpay,
  onSwitchToUpi,
  onDoneSuccess,
  onCheckStatus,
  onOpenLegal,
}: PaymentResultModalProps) {
  const [copiedRef, setCopiedRef] = useState(false);

  if (!result) return null;

  const firstName = (userName || '').trim().split(/\s+/)[0];
  const planName =
    result.planName ||
    (result.planTier === 'starter10'
      ? appLanguage === 'Hindi'
        ? 'ट्रायल पास (1 दिन)'
        : 'Trial Pass (1 Day)'
      : result.planTier === 'mini49'
      ? appLanguage === 'Hindi'
        ? 'वीकेंड पास (3 दिन)'
        : 'Weekend Pass (3 Days)'
      : result.planTier === 'weekly'
      ? appLanguage === 'Hindi'
        ? 'कैंपस पास (7 दिन)'
        : 'Campus Pass (7 Days)'
      : result.planTier === 'sprint99'
      ? appLanguage === 'Hindi'
        ? 'पावर पास (14 दिन)'
        : 'Power Pass (14 Days)'
      : result.planTier === 'yearly'
      ? appLanguage === 'Hindi'
        ? 'प्रो ईयरली सेवर (12 महीने)'
        : 'Pro Yearly Saver (12 Months)'
      : appLanguage === 'Hindi'
      ? 'प्रो मंथली प्लान (1 महीना)'
      : 'Pro Monthly Plan (1 Month)');

  const handleCopyRef = async () => {
    if (!result.referenceId) return;
    const ok = await copyReplySafe(result.referenceId);
    if (ok) {
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    }
  };

  if (result.status === 'pending') {
    return (
      <div
        className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Payment is Processing"
      >
        <div className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#171525] border border-amber-200/80 dark:border-amber-800/60 shadow-2xl overflow-hidden my-auto">
          <div className="bg-gradient-to-br from-amber-500 via-orange-500 to-[#6C4CF1] px-6 pt-7 pb-6 text-center text-white relative">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mx-auto w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center ring-4 ring-white/25 mb-3">
              <Loader2 className="w-8 h-8 text-white animate-spin" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-semibold mb-2">
              <Clock className="w-3.5 h-3.5" />
              {result.isTestMode ? 'Test Mode · Awaiting Capture' : 'Awaiting Confirmation'}
            </div>

            <h3 className="font-display text-xl font-bold leading-snug">
              Payment is Processing. Please wait.
            </h3>
            <p className="text-xs text-white/95 mt-1.5 leading-relaxed">
              We are verifying your transaction with Razorpay and waiting for final confirmation. Your subscription will activate automatically once confirmed.
            </p>
          </div>

          <div className="p-5 space-y-4">
            <div className="rounded-2xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#26233A] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Plan</span>
                <span className="font-bold text-[#24213A] dark:text-white text-right">{planName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Amount</span>
                <span className="font-display font-bold text-sm tabular-nums text-[#24213A] dark:text-white">
                  ₹{result.amountInr} INR
                </span>
              </div>
              {result.orderId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Order ID</span>
                  <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200 truncate">
                    {result.orderId}
                  </span>
                </div>
              )}
              {result.referenceId && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-[#26233A] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Reference / Payment ID
                    </div>
                    <div className="font-mono font-bold text-[#24213A] dark:text-white truncate">
                      {result.referenceId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyRef}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedRef ? (
                      <>
                        <Check className="w-3 h-3 text-[#16A34A]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 p-3 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200">
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <span>
                Please do not pay again while we confirm your payment. If your bank debited money and the payment does not complete, it auto-refunds in 5–7 working days.
              </span>
            </div>

            <div className="space-y-2 pt-1">
              {onCheckStatus && (
                <button
                  type="button"
                  disabled={result.isCheckingStatus}
                  onClick={onCheckStatus}
                  className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 transition-colors"
                >
                  {result.isCheckingStatus ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  {result.isCheckingStatus ? 'Checking Status...' : 'Check Payment Status'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#2B2742] bg-[#F8F7FF] dark:bg-[#100F1A] text-[#24213A] dark:text-white text-xs font-semibold cursor-pointer"
              >
                Close &amp; Continue Checking in Background
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (result.status === 'success') {
    const isRazorpay = result.method === 'razorpay';
    const title = isRazorpay
      ? 'Payment Successful!'
      : appLanguage === 'Hindi'
      ? `बहुत बढ़िया${firstName ? `, ${firstName}` : ''}! अनुरोध मिल गया`
      : appLanguage === 'English'
      ? `Request Submitted${firstName ? `, ${firstName}` : ''}`
      : `Request Mil Gayi${firstName ? `, ${firstName}` : ''} — Verification Pending`;

    const isInstant = isRazorpay && Boolean(result.activatedImmediately);
    const subtitle = isRazorpay
      ? isInstant
        ? 'Your payment is verified and your ReplyWala Pro subscription is now active!'
        : 'Your payment signature has been verified by our server. Your Pro plan is recorded and will unlock as soon as activation completes.'
      : appLanguage === 'Hindi'
      ? 'आपका UPI ट्रांज़ैक्शन नंबर सबमिट हो गया है। वेरिफिकेशन पूरा होते ही आपका प्रो प्लान एक्टिव कर दिया जाएगा।'
      : 'Your UPI / UTR reference has been submitted for manual verification. It is NOT marked paid yet — your plan will activate after verification.';

    const unlockPoints =
      appLanguage === 'Hindi'
        ? [
            `रोज़ ${premiumDailyCredits}+ स्मार्ट AI रिप्लाई`,
            'अनलिमिटेड स्क्रीनशॉट स्कैन और वॉइस इनपुट',
            'गिफ्ट, बर्थडे और डेट प्लानर अनलॉक',
          ]
        : appLanguage === 'English'
        ? [
            `${premiumDailyCredits}+ Daily AI Replies in 11 Indian languages`,
            'Unlimited Screenshot OCR & Voice input',
            'Gift, Birthday & Date Planner + Playbooks',
          ]
        : [
            `Roz ${premiumDailyCredits}+ confident AI replies`,
            'Screenshot Scan + Bolkar Likhein Voice Input',
            'Gift, Birthday & Date Planner + Smart Playbooks',
          ];

    return (
      <div
        className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={isRazorpay ? 'Payment Successful!' : 'Request Submitted'}
      >
        <div className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#171525] border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xl overflow-hidden my-auto">
          {/* Top celebratory strip */}
          <div className="bg-gradient-to-br from-emerald-500 via-[#16A34A] to-[#6C4CF1] px-6 pt-7 pb-6 text-center text-white relative">
            <button
              type="button"
              onClick={onDoneSuccess}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mx-auto w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center ring-4 ring-white/25 mb-3">
              <CheckCircle2 className="w-9 h-9 text-white" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              {isRazorpay
                ? result.webhookConfirmed
                  ? result.isTestMode
                    ? 'Test Payment · Webhook Confirmed'
                    : 'Webhook Confirmed'
                  : result.isTestMode
                  ? 'Test Payment · Signature Verified'
                  : 'Signature Verified · Webhook Pending'
                : 'Request Submitted · Pending Verification'}
            </div>

            <h3 className="font-display text-xl font-bold leading-snug">{title}</h3>
            <p className="text-xs text-white/90 mt-1.5 leading-relaxed">{subtitle}</p>
          </div>

          {/* Receipt details */}
          <div className="p-5 space-y-4">
            <div className="rounded-2xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#26233A] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Plan</span>
                <span className="font-bold text-[#24213A] dark:text-white text-right">{planName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Amount</span>
                <span className="font-display font-bold text-sm tabular-nums text-[#16A34A]">
                  ₹{result.amountInr} INR
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Payment Mode</span>
                <span className="font-semibold text-[#24213A] dark:text-white">
                  {isRazorpay ? 'Razorpay Online' : 'UPI / Manual Ref'}
                </span>
              </div>
              {result.timestamp && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Date &amp; Time</span>
                  <span className="text-slate-700 dark:text-slate-200">{result.timestamp}</span>
                </div>
              )}
              {result.expiresAtLabel && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Valid Until</span>
                  <span className="font-semibold text-[#6C4CF1] dark:text-[#A78BFA]">
                    {result.expiresAtLabel}
                  </span>
                </div>
              )}
              {result.referenceId && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-[#26233A] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isRazorpay ? 'Payment ID' : 'Reference / UTR'}
                    </div>
                    <div className="font-mono font-bold text-[#24213A] dark:text-white truncate">
                      {result.referenceId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyRef}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedRef ? (
                      <>
                        <Check className="w-3 h-3 text-[#16A34A]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* What you're getting */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {appLanguage === 'Hindi'
                  ? 'जल्द अनलॉक होने वाले फायदे'
                  : appLanguage === 'English'
                  ? 'What unlocks with Pro'
                  : 'Pro me kya mil raha hai'}
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                {unlockPoints.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 p-3 flex items-center gap-2 text-[11px] text-emerald-800 dark:text-emerald-200">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[#16A34A]" />
              <span>
                {appLanguage === 'Hindi'
                  ? 'इस रसीद का Payment ID सुरक्षित रखें — आप कभी भी "Your Subscription Requests" में स्टेटस देख सकते हैं।'
                  : appLanguage === 'English'
                  ? 'Keep your Payment ID handy — you can track live status under Your Subscription Requests anytime.'
                  : 'Ye Payment ID safe rakhein — neeche "Your Subscription Requests" me kabhi bhi status dekh sakte hain.'}
              </span>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={onDoneSuccess}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {appLanguage === 'Hindi'
                  ? 'ReplyWala पर जाएं'
                  : appLanguage === 'English'
                  ? 'Continue to ReplyWala'
                  : 'Awesome! Continue Karein'}
                <ArrowRight className="w-4 h-4" />
              </button>

              {onOpenLegal && (
                <div className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                  Koi sawaal?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      onDoneSuccess();
                      onOpenLegal('contact');
                    }}
                    className="text-[#6C4CF1] dark:text-[#A78BFA] font-semibold hover:underline cursor-pointer"
                  >
                    Contact Support
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Unsuccessful / Cancelled / Verification-Issue State
  const category = result.failureCategory || 'generic';
  const copy = getFailureCopy(category, appLanguage, result.rawReason);
  const isCancelled = category === 'cancelled';
  const isVerifyIssue = category === 'verify_error';
  const isNetwork = category === 'network';

  const headerClasses = isCancelled
    ? 'bg-gradient-to-br from-amber-500 to-orange-500'
    : isVerifyIssue
    ? 'bg-gradient-to-br from-amber-600 to-rose-500'
    : 'bg-gradient-to-br from-rose-500 to-red-600';

  const Icon = isCancelled
    ? AlertTriangle
    : isNetwork
    ? WifiOff
    : isVerifyIssue
    ? AlertTriangle
    : XCircle;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Payment Status"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] shadow-2xl overflow-hidden my-auto">
        <div className={`${headerClasses} px-6 pt-7 pb-6 text-center text-white relative`}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="mx-auto w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center ring-4 ring-white/25 mb-3">
            <Icon className="w-8 h-8 text-white" />
          </div>

          <h3 className="font-display text-xl font-bold leading-snug">
            {isCancelled ? copy.title : 'Payment Failed. Please try again.'}
          </h3>
          <p className="text-xs text-white/95 mt-1.5 leading-relaxed">{copy.subtitle}</p>
        </div>

        <div className="p-5 space-y-4">
          {/* Plan summary */}
          <div className="rounded-xl bg-slate-50 dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#26233A] px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">{planName}</span>
            <span className="font-display font-bold tabular-nums text-[#24213A] dark:text-white">
              ₹{result.amountInr}
            </span>
          </div>

          {/* Reference ID (if available, especially for verify issues) */}
          {result.referenceId && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  Reference / Payment ID (Support ke liye save karein)
                </div>
                <div className="font-mono font-bold text-[#24213A] dark:text-white truncate mt-0.5">
                  {result.referenceId}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyRef}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#171525] border border-amber-200 dark:border-amber-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedRef ? (
                  <>
                    <Check className="w-3 h-3 text-[#16A34A]" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Copy
                  </>
                )}
              </button>
            </div>
          )}

          {isVerifyIssue && result.rawReason && (
            <div className="rounded-xl bg-slate-50 dark:bg-[#100F1A] border border-slate-200 dark:border-[#26233A] px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300 break-words">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Reason: </span>
              {result.rawReason}
            </div>
          )}

          {/* Friendly tips */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {appLanguage === 'Hindi'
                ? 'आगे क्या करें'
                : appLanguage === 'English'
                ? 'What you can do next'
                : 'Ab kya karein'}
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
              {copy.tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6C4CF1] shrink-0 mt-1.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Money safety reassurance */}
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 p-3 flex items-start gap-2 text-[11px] text-emerald-800 dark:text-emerald-200">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#16A34A] mt-0.5" />
            <span>{copy.moneyNote}</span>
          </div>

          {/* Action buttons */}
          <div className="space-y-2 pt-1">
            {isVerifyIssue || category === 'gateway_unavailable' ? (
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {copy.retryLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRetryRazorpay();
                }}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                {copy.retryLabel}
              </button>
            )}

            {hasUpiFallback && !isVerifyIssue && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToUpi();
                }}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#2B2742] bg-[#F8F7FF] dark:bg-[#100F1A] hover:border-[#6C4CF1]/50 text-[#24213A] dark:text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#16A34A]" />
                {appLanguage === 'Hindi'
                  ? 'UPI ऐप (GPay / PhonePe / Paytm) से पेमेंट करें'
                  : appLanguage === 'English'
                  ? 'Pay via UPI App Instead'
                  : 'UPI App (GPay / PhonePe / Paytm) Se Try Karein'}
              </button>
            )}

            {onOpenLegal && (
              <div className="pt-1 flex items-center justify-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegal('contact');
                  }}
                  className="inline-flex items-center gap-1 text-[#6C4CF1] dark:text-[#A78BFA] font-semibold hover:underline cursor-pointer"
                >
                  <HeadphonesIcon className="w-3 h-3" />
                  Contact Support
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegal('refund');
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Refund Policy
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
