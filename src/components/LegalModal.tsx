import React, { useState } from 'react';
import { CheckCircle2, Loader2, X, AlertCircle } from 'lucide-react';
import { submitContactApi } from '../lib/aiClient';

interface LegalModalProps {
  section: 'privacy' | 'terms' | 'contact' | 'about' | null;
  onClose: () => void;
}

export function LegalModal({ section, onClose }: LegalModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('General Support');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ticketId, setTicketId] = useState('');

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

  if (section === 'contact') {
    return (
      <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] rounded-2xl p-6 sm:p-7 shadow-xl">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-xl font-bold text-[#24213A] dark:text-white">
              Contact ReplyWala
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#232036] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {ticketId ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Inquiry received!</div>
                  <p className="text-xs mt-1">
                    Reference ID: <span className="font-mono font-semibold">{ticketId}</span>. Our team will follow up via email.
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
                Send a message directly to our backend support queue, or write to support@replywala.in.
              </p>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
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
                <option value="Account & Credits">Account &amp; Credits</option>
                <option value="Partnerships">Partnerships</option>
                <option value="Privacy Inquiry">Privacy Inquiry</option>
              </select>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we help?"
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
                  className="px-5 py-2.5 rounded-xl bg-[#6C4CF1] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Send Message
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const content = {
    privacy: {
      title: 'Privacy Policy',
      body: [
        'ReplyWala treats your personal conversations with strict confidentiality. Your saved replies, conversation history, and profile preferences are isolated to your authenticated account.',
        'Chat screenshots uploaded to the Screenshot Analyzer are processed in memory solely to extract text in chronological order and are never stored on disk or shared with other users.',
        'We encourage you to avoid sharing sensitive details like phone numbers, OTPs, or home addresses. You can delete individual conversations or permanently delete your entire account at any time from My Profile.',
      ],
    },
    terms: {
      title: 'Terms of Service',
      body: [
        'ReplyWala is intended for users aged 17 and above as a personal communication and relationship reflection tool.',
        'AI suggestions are generated to support healthy, respectful communication. ReplyWala never guarantees how another person will respond and never replaces licensed counseling or emergency support.',
        'Users agree not to use ReplyWala to generate harassment, threats, stalking, or manipulative content.',
      ],
    },
    about: {
      title: 'About ReplyWala',
      body: [
        'ReplyWala — Har Conversation Ka Perfect Reply — is built for young Indian adults (17–35) who want to express care, humor, and healthy boundaries without overthinking every text.',
        'From casual Hinglish banter to sensitive relationship conversations, ReplyWala helps you pause, understand context, and respond like your most thoughtful self.',
      ],
    },
  }[section];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] rounded-2xl p-6 sm:p-7 shadow-xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="font-display text-xl font-bold text-[#24213A] dark:text-white">
            {content.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#232036] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {content.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#6C4CF1] text-white text-sm font-medium hover:bg-[#5B3CE0] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
