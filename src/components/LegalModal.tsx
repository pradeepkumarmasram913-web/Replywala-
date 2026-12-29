import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { submitContactApi } from '../lib/aiClient';

export type LegalSection =
  | 'privacy'
  | 'terms'
  | 'refund'
  | 'shipping'
  | 'disclaimer'
  | 'contact'
  | 'about';

export const LEGAL_HASH_MAP: Record<LegalSection, string> = {
  privacy: 'privacy-policy',
  terms: 'terms-and-conditions',
  refund: 'refund-policy',
  shipping: 'shipping-policy',
  disclaimer: 'disclaimer',
  contact: 'contact-us',
  about: 'about-us',
};

export function parseLegalSectionFromLocation(): LegalSection | null {
  if (typeof window === 'undefined') return null;
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  const rawPath = window.location.pathname.replace(/^\/+|\/+$/g, '').trim().toLowerCase();
  const key = rawHash || rawPath;

  switch (key) {
    case 'privacy':
    case 'privacy-policy':
      return 'privacy';
    case 'terms':
    case 'terms-of-service':
    case 'terms-and-conditions':
    case 'tos':
      return 'terms';
    case 'refund':
    case 'refund-policy':
    case 'return':
    case 'return-policy':
    case 'cancellation':
    case 'cancellation-policy':
    case 'refund-and-cancellation':
      return 'refund';
    case 'shipping':
    case 'shipping-policy':
    case 'delivery':
    case 'delivery-policy':
      return 'shipping';
    case 'disclaimer':
      return 'disclaimer';
    case 'contact':
    case 'contact-us':
      return 'contact';
    case 'about':
    case 'about-us':
      return 'about';
    default:
      return null;
  }
}

const SUPPORT_EMAIL = 'support@replywala.in';
const EFFECTIVE_DATE = 'December 2026';

const LEGAL_TABS: Array<{ id: LegalSection; label: string }> = [
  { id: 'privacy', label: 'Privacy' },
  { id: 'terms', label: 'Terms' },
  { id: 'refund', label: 'Refund & Return' },
  { id: 'shipping', label: 'Delivery' },
  { id: 'disclaimer', label: 'Disclaimer' },
  { id: 'contact', label: 'Contact' },
  { id: 'about', label: 'About' },
];

interface PolicyBlock {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

const POLICY_CONTENT: Record<
  Exclude<LegalSection, 'contact'>,
  { title: string; subtitle: string; blocks: PolicyBlock[] }
> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: `Effective Date: ${EFFECTIVE_DATE} · Applies to ReplyWala web app and digital services`,
    blocks: [
      {
        heading: '1. Information We Collect',
        paragraphs: [
          'ReplyWala collects only the information needed to provide your account, AI replies, and customer support.',
        ],
        bullets: [
          'Account details: Full name, email address, authentication ID (via Google Sign-In or email/password), and preferred language.',
          'App usage data: Saved replies, conversation history you choose to save, daily AI credit balance, and subscription status.',
          'Support inquiries: Name, email, subject, and message submitted through our Contact Us form.',
        ],
      },
      {
        heading: '2. Screenshots, Voice & Chat Content',
        paragraphs: [
          'Chat screenshots uploaded to the Screenshot Analyzer and voice clips recorded for transcription are processed in memory solely to return your requested output. We do not permanently store uploaded screenshots or raw voice files on our servers, nor do we sell or share your personal chats with other users.',
          'Please avoid uploading OTPs, passwords, bank details, Aadhaar/PAN numbers, or other sensitive personal identifiers.',
        ],
      },
      {
        heading: '3. Payment & Financial Information',
        paragraphs: [
          'When you subscribe to a ReplyWala Pro plan, online payments are processed securely by authorized payment gateways (such as Razorpay) or your chosen UPI app (GPay, PhonePe, Paytm, etc.).',
          'ReplyWala never collects, views, or stores your debit/credit card number, CVV, netbanking password, or UPI PIN. We only receive limited transaction metadata (such as payment ID/UTR, plan tier, amount in INR, and verification status) to activate your subscription and resolve billing queries.',
        ],
      },
      {
        heading: '4. Cookies & Local Storage',
        paragraphs: [
          'We use essential browser storage to keep you signed in, remember your selected language and theme (Light/Dark), and support installable PWA functionality. We do not sell personal data to third-party advertisers.',
        ],
      },
      {
        heading: '5. Data Control, Deletion & Grievance Contact',
        paragraphs: [
          'You can delete saved items, conversation history, or permanently delete your entire account at any time from My Profile.',
          `For privacy questions, data removal requests, or grievances under applicable Indian IT rules, please email ${SUPPORT_EMAIL} or use the Contact tab. We acknowledge requests within 48 business hours and aim to resolve them within 15–30 days.`,
        ],
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: `Effective Date: ${EFFECTIVE_DATE} · Please read carefully before using ReplyWala`,
    blocks: [
      {
        heading: '1. Eligibility & Account Responsibility',
        paragraphs: [
          'ReplyWala is intended for users aged 17 years and above. By creating an account or accessing our website, you confirm that you meet this age requirement and agree to provide accurate account information.',
          'You are responsible for maintaining the confidentiality of your login credentials and for all activity conducted under your account.',
        ],
      },
      {
        heading: '2. Nature of Service & Subscriptions',
        paragraphs: [
          'ReplyWala is a digital SaaS platform offering AI-assisted reply drafting, tone guidance, screenshot text extraction, voice-to-text input, and celebration/gift planning tools in multiple Indian languages.',
          'All paid plans (Monthly Pro and Yearly Pro) are priced transparently in Indian Rupees (INR / ₹) as displayed on the Subscription Plans page. ReplyWala may update features, daily credit limits, or pricing for future billing cycles with notice on the platform.',
        ],
      },
      {
        heading: '3. Acceptable Use',
        paragraphs: ['You agree NOT to use ReplyWala to:'],
        bullets: [
          'Generate harassment, threats, stalking, defamation, hate speech, sexual exploitation, or manipulative/abusive content.',
          'Impersonate another person or commit fraud, scams, or spam.',
          'Upload someone else’s private chats or images without lawful authorization.',
          'Attempt to bypass credit limits, authentication, rate limits, or reverse-engineer our backend services.',
        ],
      },
      {
        heading: '4. Intellectual Property',
        paragraphs: [
          'The ReplyWala name, interface, branding, code, and platform design belong to ReplyWala. You retain responsibility for how you edit, share, or send AI-generated suggestions outside the app.',
        ],
      },
      {
        heading: '5. Account Suspension & Termination',
        paragraphs: [
          'We reserve the right to suspend or terminate accounts that violate these Terms, abuse the platform, or engage in fraudulent payment disputes/chargebacks.',
        ],
      },
      {
        heading: '6. Limitation of Liability & Governing Law',
        paragraphs: [
          'ReplyWala is provided on an "as is" and "as available" basis. To the maximum extent permitted by law, ReplyWala shall not be liable for any indirect, incidental, emotional, or consequential damages arising from messages you send or rely upon.',
          'These Terms are governed by the laws of India. Any disputes shall be resolved amicably first through our support team before formal legal proceedings.',
        ],
      },
    ],
  },
  refund: {
    title: 'Refund, Return & Cancellation Policy',
    subtitle: `Effective Date: ${EFFECTIVE_DATE} · Clear billing rules for ReplyWala digital subscriptions`,
    blocks: [
      {
        heading: '1. Return Policy (Digital Services Only)',
        paragraphs: [
          'ReplyWala provides 100% digital software services (AI reply credits and Pro subscription access). No physical goods are sold or shipped, so physical returns do not apply.',
        ],
      },
      {
        heading: '2. Cancellation Policy',
        paragraphs: [
          `You may cancel your Pro subscription at any time before your next billing renewal by writing to ${SUPPORT_EMAIL} or submitting a request via the Contact tab using your registered email address.`,
          'Upon cancellation, your existing paid Pro access remains active until the end of your current paid billing period. No further renewal charges will be applied after cancellation takes effect.',
        ],
      },
      {
        heading: '3. Eligible Refund Cases',
        paragraphs: ['A full or pro-rated refund may be approved in the following situations:'],
        bullets: [
          'Duplicate / accidental double payment for the same subscription period.',
          'Amount was debited from your bank, card, or UPI app, but your Pro plan was not activated within 48 hours of submitting your payment ID/UTR.',
          'Verified technical billing error caused by our system or payment gateway.',
        ],
      },
      {
        heading: '4. Non-Refundable Cases',
        paragraphs: ['Refunds are generally not issued for:'],
        bullets: [
          'Change of mind after Pro subscription credits and digital AI features have been used.',
          'Refund requests raised more than 7 calendar days after the transaction date (except where required by applicable law).',
          'Accounts suspended due to violations of our Terms & Conditions (harassment, fraud, or abuse).',
          'Dissatisfaction with how another person reacted to a message you chose to send.',
        ],
      },
      {
        heading: '5. Refund Processing Timeline',
        paragraphs: [
          'Once a refund request is reviewed and approved, the refund will be initiated back to your original payment method (UPI / Bank Account / Card / Netbanking) within 5–7 business days. Depending on your bank or payment provider, it may take an additional 2–3 working days to reflect in your statement.',
        ],
      },
      {
        heading: '6. How to Request a Refund',
        paragraphs: [
          `Send an email to ${SUPPORT_EMAIL} or open the Contact tab (choose "Refund / Billing / Payment Issue") with: (a) your registered ReplyWala email, (b) Payment ID or 12-digit UPI UTR number, (c) payment date & amount, and (d) brief reason for the request.`,
        ],
      },
    ],
  },
  shipping: {
    title: 'Shipping & Digital Delivery Policy',
    subtitle: `Effective Date: ${EFFECTIVE_DATE} · 100% online digital activation — zero shipping fees`,
    blocks: [
      {
        heading: '1. No Physical Shipping',
        paragraphs: [
          'ReplyWala is a digital AI communication web application (SaaS). We do not sell, pack, or courier any physical merchandise. Therefore, no physical delivery address or shipping charges apply.',
        ],
      },
      {
        heading: '2. Digital Service Delivery Method',
        paragraphs: [
          'All Free and Pro subscription benefits (daily AI reply credits, Screenshot Analyzer, Voice input, Story & Gift Planner, and saved history) are delivered electronically inside your authenticated ReplyWala account.',
        ],
      },
      {
        heading: '3. Activation Timeline',
        bullets: [
          'Online Gateway Payments (Razorpay / UPI / Cards / Netbanking): After successful payment verification, your subscription request is recorded immediately and activated digitally — typically within a few minutes and no later than 24 hours.',
          'Direct UPI + UTR Submission: Once you submit a valid UTR/transaction reference, our team verifies the payment and activates Pro access usually within 1–24 business hours.',
        ],
      },
      {
        heading: '4. Delivery Confirmation & Missing Access',
        paragraphs: [
          `You can track your activation status anytime inside the Subscription Plans page under "Your Subscription Requests". If your payment succeeded and your Pro access is not visible after 24 hours, please contact ${SUPPORT_EMAIL} with your Payment ID or UTR so we can activate it promptly or process an eligible refund.`,
        ],
      },
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    subtitle: `Effective Date: ${EFFECTIVE_DATE} · Important limits of AI-generated guidance`,
    blocks: [
      {
        heading: '1. Communication Guidance — Not Mind-Reading',
        paragraphs: [
          'ReplyWala uses artificial intelligence to suggest reply drafts, tone insights, possible interpretations, and planning ideas. AI cannot actually read anyone’s mind, know private thoughts, or predict future outcomes with certainty.',
          'ReplyWala never guarantees that someone will reply, forgive you, agree with you, or reciprocate feelings after sending any suggested message.',
        ],
      },
      {
        heading: '2. Not Professional, Medical, Legal, or Counseling Advice',
        paragraphs: [
          'Content on ReplyWala is for informational and personal communication reflection only. It does not constitute licensed psychological therapy, psychiatric diagnosis, medical treatment, legal counsel, or financial advice.',
          'If you are facing severe emotional distress, abuse, domestic safety concerns, or thoughts of self-harm, please seek immediate help from qualified professionals or Indian emergency helplines (Emergency: 112 · Tele-MANAS mental health helpline: 14416 / 1-800-891-4416).',
        ],
      },
      {
        heading: '3. User Discretion & Responsibility',
        paragraphs: [
          'AI responses can occasionally be inaccurate, tone-deaf, or culturally unsuitable for a specific moment. Always review, edit, and use your own judgment before copying or sending any message.',
        ],
      },
      {
        heading: '4. Third-Party Platforms & Trademarks',
        paragraphs: [
          'Names such as WhatsApp, Instagram, Bumble, Hinge, Google, and Razorpay belong to their respective owners. ReplyWala is an independent service and is not officially affiliated with or endorsed by those messaging or dating platforms.',
        ],
      },
    ],
  },
  about: {
    title: 'About ReplyWala',
    subtitle: 'Har Conversation Ka Perfect Reply · Digital Communication Assistant for India',
    blocks: [
      {
        heading: 'Who We Are',
        paragraphs: [
          'ReplyWala is a digital AI communication platform built for Indian users aged 17–40 across Hinglish, Hindi, English, Marathi, Gujarati, Punjabi, Bengali, Tamil, Telugu, Kannada, and Malayalam.',
          'Whether you are stuck on a dry "hmm/ok" reply, drafting an Instagram Story opener, handling a misunderstanding calmly, or planning a thoughtful birthday wish or outing, ReplyWala helps you pause, understand context, and respond with respect and clarity.',
        ],
      },
      {
        heading: 'Transparent Digital Model',
        paragraphs: [
          'New users receive free starter credits to experience the tools before choosing an optional Pro Monthly or Yearly subscription billed in INR (₹). All services are delivered purely online through our web application.',
        ],
      },
      {
        heading: 'Support & Business Inquiries',
        paragraphs: [
          `Questions, feedback, or partnership inquiries? Reach us anytime at ${SUPPORT_EMAIL} or through the Contact tab.`,
        ],
      },
    ],
  },
};

interface LegalModalProps {
  section: LegalSection | null;
  onClose: () => void;
  onChangeSection?: (section: LegalSection) => void;
}

export function LegalModal({ section, onClose, onChangeSection }: LegalModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('General Support');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ticketId, setTicketId] = useState('');

  useEffect(() => {
    if (!section) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [section, onClose]);

  if (!section) return null;

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await submitContactApi({ name, email, subject, message });
      setTicketId(res.ticketId);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  const tabBar = onChangeSection ? (
    <div className="flex flex-wrap gap-1.5 px-5 sm:px-7 py-2.5 border-b border-slate-200/80 dark:border-[#26233A] bg-slate-50/70 dark:bg-[#12101E]">
      {LEGAL_TABS.map((tab) => {
        const active = section === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeSection(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              active
                ? 'bg-[#6C4CF1] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#1E1B30]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  ) : null;

  if (section === 'contact') {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Contact ReplyWala"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="max-w-2xl w-full max-h-[90vh] flex flex-col bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] rounded-2xl shadow-xl overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-200/80 dark:border-[#26233A] shrink-0">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#24213A] dark:text-white">
                Contact Us &amp; Grievance Support
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Billing, refund, account, privacy, or general inquiries
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#232036] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {tabBar}

          <div className="p-5 sm:p-7 overflow-y-auto space-y-5">
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#26233A] space-y-1">
                <div className="font-semibold text-[#24213A] dark:text-white flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#6C4CF1]" />
                  Support Email
                </div>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline break-all"
                >
                  {SUPPORT_EMAIL}
                </a>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#26233A] space-y-1">
                <div className="font-semibold text-[#24213A] dark:text-white flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#6C4CF1]" />
                  Response Hours
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  Mon–Sat, 10 AM – 7 PM IST (24–48 hrs)
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#26233A] space-y-1">
                <div className="font-semibold text-[#24213A] dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                  Service Type
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  Digital SaaS · Online Only (India)
                </p>
              </div>
            </div>

            {ticketId ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Inquiry received!</div>
                    <p className="text-xs mt-1">
                      Reference ID: <span className="font-mono font-semibold">{ticketId}</span>. Our support team will follow up via email within 24–48 business hours.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setTicketId('');
                      onClose();
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#6C4CF1] text-white text-sm font-medium cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Send a message directly to our support team. For payment or refund issues, please include your Payment ID / 12-digit UTR number in the message.
                </p>

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
                  />
                </div>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
                >
                  <option value="General Support">General Support</option>
                  <option value="Refund / Billing / Payment Issue">Refund / Billing / Payment Issue</option>
                  <option value="Subscription Cancellation">Subscription Cancellation</option>
                  <option value="Account & Credits">Account &amp; Credits</option>
                  <option value="Privacy / Grievance Officer">Privacy / Grievance Officer</option>
                  <option value="Partnerships">Partnerships</option>
                </select>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help? (For payment/refund requests, include Payment ID / UTR)"
                  required
                  className="w-full p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#26233A] text-sm font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Send Message
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const content = POLICY_CONTENT[section];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={content.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-w-2xl w-full max-h-[90vh] flex flex-col bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-200/80 dark:border-[#26233A] shrink-0">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#24213A] dark:text-white">
              {content.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {content.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#232036] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {tabBar}

        <div className="px-5 sm:px-7 py-5 overflow-y-auto space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {content.blocks.map((block) => (
            <section key={block.heading} className="space-y-2">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#24213A] dark:text-white">
                {block.heading}
              </h3>
              {block.paragraphs?.map((p, idx) => (
                <p key={idx} className="text-xs sm:text-sm leading-relaxed">
                  {p}
                </p>
              ))}
              {block.bullets && (
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
                  {block.bullets.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <div className="px-5 sm:px-7 py-3.5 border-t border-slate-200/80 dark:border-[#26233A] bg-slate-50/70 dark:bg-[#12101E] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Questions?{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="text-[#6C4CF1] dark:text-[#A78BFA] hover:underline font-medium"
            >
              {SUPPORT_EMAIL}
            </a>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#6C4CF1] text-white text-sm font-medium hover:bg-[#5B3CE0] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
