import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Camera,
  Check,
  ClipboardPaste,
  Copy,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  extractScreenshotApi,
  generateModeReplyApi,
  quickCoachReplyApi,
} from '../lib/aiClient';
import { logAppError, recordGeneration, saveFavoriteReply } from '../lib/db';
import { AppView } from '../types';
import { WhatsAppButton } from './WhatsAppButton';

type WorkbenchTab = 'paste' | 'chat' | 'screenshot';
type ScreenshotGoal = 'reply' | 'compliment';

interface QuickReplyItem {
  key: string;
  title: string;
  category: 'Romantic' | 'Funny' | 'Emotional' | 'Smart';
  text: string;
  tip?: string;
}

interface HeroReplyWorkbenchProps {
  compactHeading?: boolean;
  onNavigate?: (view: AppView) => void;
  onImportToGenerator?: (text: string) => void;
}

function compressImageDataUrl(
  dataUrl: string,
  fallbackMime: string
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const renderJpeg = (maxDim: number, quality: number) => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', quality);
        return {
          dataUrl: compressedUrl,
          base64: compressedUrl.split(',')[1] || '',
          mimeType: 'image/jpeg',
        };
      };

      const firstPass = renderJpeg(1440, 0.82);
      if (!firstPass) {
        resolve({ dataUrl, base64: dataUrl.split(',')[1] || '', mimeType: fallbackMime });
        return;
      }
      if (firstPass.base64.length > 3_200_000) {
        const smaller = renderJpeg(1080, 0.7);
        if (smaller) {
          resolve(smaller);
          return;
        }
      }
      resolve(firstPass);
    };
    img.onerror = () => {
      resolve({ dataUrl, base64: dataUrl.split(',')[1] || '', mimeType: fallbackMime });
    };
    img.src = dataUrl;
  });
}

export function HeroReplyWorkbench({
  compactHeading = false,
  onNavigate,
  onImportToGenerator,
}: HeroReplyWorkbenchProps) {
  const {
    isAuthenticated,
    firebaseUser,
    appLanguage,
    requireCreditOrOpenPlans,
    refreshUserData,
    t,
  } = useAuth();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('screenshot');
  const [screenshotGoal, setScreenshotGoal] = useState<ScreenshotGoal>('reply');
  const [isDragging, setIsDragging] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState('');
  const [imageMimeType, setImageMimeType] = useState('');

  const [pasteText, setPasteText] = useState('');
  const [themMessage, setThemMessage] = useState('');
  const [meMessage, setMeMessage] = useState('');

  const [loading, setLoading] = useState(false);
  const [statusLabel, setStatusLabel] = useState('');
  const [error, setError] = useState('');
  const [extractedTranscript, setExtractedTranscript] = useState('');
  const [insightLine, setInsightLine] = useState('');
  const [replies, setReplies] = useState<QuickReplyItem[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});

  const processFile = useCallback((file: File | null) => {
    setError('');
    if (!file) return;
    const validMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const normalizedType = file.type.toLowerCase();
    if (!validMimes.includes(normalizedType)) {
      setError('Please upload a JPG, JPEG, PNG, or WEBP screenshot.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Screenshot must be smaller than 10MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = String(reader.result || '');
      const compressed = await compressImageDataUrl(
        rawDataUrl,
        normalizedType === 'image/jpg' ? 'image/jpeg' : normalizedType
      );
      if (!compressed.base64 || compressed.base64.length > 5_000_000) {
        setError('Screenshot is too large after compression. Please crop it and try again.');
        return;
      }
      setActiveTab('screenshot');
      setPreviewUrl(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setImageMimeType(compressed.mimeType);
      setReplies([]);
      setInsightLine('');
      setExtractedTranscript('');
      setSavedKeys({});
    };
    reader.onerror = () => {
      setError('Could not read this image. Please try another screenshot.');
    };
    reader.readAsDataURL(file);
  }, []);

  // Support Ctrl+V / Cmd+V screenshot paste anywhere on the page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            processFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [processFile]);

  const clearImage = () => {
    setPreviewUrl(null);
    setImageBase64('');
    setImageMimeType('');
    setExtractedTranscript('');
    setInsightLine('');
    setReplies([]);
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleGenerate = async () => {
    if (!isAuthenticated || !firebaseUser) {
      onNavigate?.('signup');
      return;
    }
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }

    setError('');
    setReplies([]);
    setInsightLine('');
    setSavedKeys({});

    if (activeTab === 'screenshot') {
      if (!imageBase64) {
        fileInputRef.current?.click();
        return;
      }
      setLoading(true);
      try {
        if (screenshotGoal === 'compliment') {
          setStatusLabel('Photo / story dekh kar tarif likh rahe hain...');
          const res = await generateModeReplyApi({
            mode: 'compliment',
            category: 'Photo / IG Story',
            recipient: 'Crush / Girl',
            vibe: 'Sweet & Genuine',
            language: appLanguage,
            imageBase64,
            mimeType: imageMimeType,
          });
          const items: QuickReplyItem[] = (res.suggestions || []).slice(0, 4).map((s, idx) => ({
            key: `comp_${idx}`,
            title: s.label || `Option ${idx + 1}`,
            category: 'Romantic' as const,
            text: s.reply || '',
            tip: s.tip,
          })).filter((item) => item.text.trim().length > 0);
          setReplies(items);
          setInsightLine(res.imageObservation || res.safetyNote || '');
          setLoading(false);

          void recordGeneration({
            uid: firebaseUser.uid,
            mode: 'romantic',
            situation: 'Home Screenshot Tarif',
            language: appLanguage,
            inputText: 'Uploaded photo / IG story screenshot for genuine compliment.',
            summary: res.imageObservation || res.safetyNote || 'Screenshot Tarif',
            replies: {
              romanticReply: items[0]?.text || '',
              funnyReply: items[1]?.text || '',
              emotionalReply: items[2]?.text || '',
              smartReply: '',
            },
          })
            .then(() => refreshUserData())
            .catch(() => {});
        } else {
          setStatusLabel('Screenshot padh rahe hain...');
          const extracted = await extractScreenshotApi({
            imageBase64,
            mimeType: imageMimeType,
            language: appLanguage,
          });
          const transcript = (extracted.formattedTranscript || '').trim();
          setExtractedTranscript(transcript);
          if (!transcript) {
            setError('Screenshot mein readable text nahi mila. Clear screenshot upload karein ya "Tarif / Compliment" mode chunein.');
            return;
          }
          setStatusLabel('4 natural replies bana rahe hain...');
          const coach = await quickCoachReplyApi({
            conversationText: transcript,
            relationshipType: 'Crush',
            selectedMood: 'Smart & Natural',
            language: appLanguage,
          });
          const items: QuickReplyItem[] = (
            [
              { key: 'sweet', title: '1. Sweet & Caring', category: 'Emotional' as const, text: coach.sweetCaring || '' },
              { key: 'funny', title: '2. Playful & Funny', category: 'Funny' as const, text: coach.playfulFunny || '' },
              { key: 'smooth', title: '3. Smooth & Confident', category: 'Romantic' as const, text: coach.smoothFlirty || '' },
              { key: 'short', title: '4. Short & Direct', category: 'Smart' as const, text: coach.shortDirect || '' },
            ] as QuickReplyItem[]
          ).filter((item) => item.text.trim().length > 0);
          setReplies(items);
          setInsightLine(coach.hiddenEmotion || extracted.detectedTone || '');
          setLoading(false);

          void recordGeneration({
            uid: firebaseUser.uid,
            mode: 'screenshot',
            situation: 'Home Screenshot Reply',
            language: appLanguage,
            inputText: transcript.slice(0, 1200),
            summary: coach.hiddenEmotion || extracted.detectedTone || 'Screenshot Reply',
            replies: {
              romanticReply: coach.sweetCaring || '',
              funnyReply: coach.playfulFunny || '',
              emotionalReply: coach.shortDirect || '',
              smartReply: coach.smoothFlirty || '',
            },
          })
            .then(() => refreshUserData())
            .catch(() => {});
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not analyze screenshot right now.';
        setError(msg);
        void logAppError({ uid: firebaseUser.uid, source: 'HeroReplyWorkbench', message: msg });
      } finally {
        setLoading(false);
        setStatusLabel('');
      }
      return;
    }

    const composed =
      activeTab === 'paste'
        ? pasteText.trim()
        : [
            meMessage.trim() ? `You: ${meMessage.trim()}` : '',
            themMessage.trim() ? `Them: ${themMessage.trim()}` : '',
          ]
            .filter(Boolean)
            .join('\n');

    if (composed.length < 2) {
      setError('Pehle unka message ya chat text likhein.');
      return;
    }

    setLoading(true);
    setStatusLabel('4 natural replies bana rahe hain...');
    try {
      const coach = await quickCoachReplyApi({
        conversationText: composed,
        relationshipType: 'Crush',
        selectedMood: 'Balanced',
        language: appLanguage,
      });
      const items: QuickReplyItem[] = (
        [
          { key: 'sweet', title: '1. Sweet & Caring', category: 'Emotional' as const, text: coach.sweetCaring || '' },
          { key: 'funny', title: '2. Playful & Funny', category: 'Funny' as const, text: coach.playfulFunny || '' },
          { key: 'smooth', title: '3. Smooth & Confident', category: 'Romantic' as const, text: coach.smoothFlirty || '' },
          { key: 'short', title: '4. Short & Direct', category: 'Smart' as const, text: coach.shortDirect || '' },
        ] as QuickReplyItem[]
      ).filter((item) => item.text.trim().length > 0);
      setReplies(items);
      setInsightLine(coach.hiddenEmotion || '');
      setLoading(false);

      void recordGeneration({
        uid: firebaseUser.uid,
        mode: 'generator',
        situation: activeTab === 'chat' ? 'Home Me/Them Chat' : 'Home Paste Text',
        language: appLanguage,
        inputText: composed.slice(0, 1200),
        summary: coach.hiddenEmotion || 'Quick Reply',
        replies: {
          romanticReply: coach.sweetCaring || '',
          funnyReply: coach.playfulFunny || '',
          emotionalReply: coach.shortDirect || '',
          smartReply: coach.smoothFlirty || '',
        },
      })
        .then(() => refreshUserData())
        .catch(() => {});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Replies generate nahi ho paye.';
      setError(msg);
      void logAppError({ uid: firebaseUser.uid, source: 'HeroReplyWorkbench', message: msg });
    } finally {
      setLoading(false);
      setStatusLabel('');
    }
  };

  const handleSave = async (item: QuickReplyItem) => {
    if (!firebaseUser) return;
    try {
      await saveFavoriteReply({
        uid: firebaseUser.uid,
        category: item.category,
        replyText: item.text,
        contextSnippet: activeTab === 'screenshot' ? 'Screenshot AI' : 'Home Quick Reply',
        language: appLanguage,
      });
      setSavedKeys((prev) => ({ ...prev, [item.key]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save reply right now.');
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-5">
      {/* Centered Display Headline */}
      {!compactHeading ? (
        <div className="text-center max-w-2xl mx-auto px-2">
          <div className="inline-flex items-center justify-center gap-3 flex-wrap mb-3">
            <span className="w-11 h-11 rounded-2xl bg-pink-500/10 text-pink-600 dark:text-pink-400 inline-flex items-center justify-center">
              <Camera className="w-6 h-6" />
            </span>
            <h1
              className="font-display font-bold tracking-tight text-pink-600 dark:text-pink-400 leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4.6vw, 3.6rem)', textWrap: 'balance' }}
            >
              Screenshot AI
            </h1>
          </div>
          <div
            className="font-display font-bold tracking-tight text-[#1E1F2E] dark:text-white leading-[1.12]"
            style={{ fontSize: 'clamp(2rem, 4.1vw, 3.2rem)', textWrap: 'balance' }}
          >
            for Chats &amp; Dating Apps
          </div>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed mt-3 max-w-xl mx-auto">
            WhatsApp chat, Instagram story, ya Bumble / Hinge / Tinder screenshot upload karein. ReplyWala photo aur text samajh kar turant natural replies aur tarif likh deta hai.
          </p>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1F2E] dark:text-white inline-flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 inline-flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4" />
              </span>
              Screenshot AI Reply Studio
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Chat, IG story, ya profile screenshot drop/upload karein aur turant reply ya tarif banayein.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Zero-Storage · Private
          </span>
        </div>
      )}

      {/* 3-Tab Segmented Switcher */}
      <div className="bg-slate-200/70 dark:bg-[#1B1D2E] p-1 rounded-2xl grid grid-cols-3 gap-1">
        {[
          { id: 'paste' as WorkbenchTab, label: 'Paste Text', icon: ClipboardPaste },
          { id: 'chat' as WorkbenchTab, label: 'Me / Them', icon: MessageSquare },
          { id: 'screenshot' as WorkbenchTab, label: 'Screenshot', icon: Camera },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setError('');
              }}
              className={`min-h-[42px] px-2 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#12131F] text-[#1E1F2E] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#1E1F2E] dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Big Hero Card */}
      <div className="bg-white dark:bg-[#151725] border border-slate-200/90 dark:border-[#262940] rounded-3xl p-4 sm:p-6 shadow-sm">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => processFile(e.target.files?.[0] || null)}
          className="hidden"
        />

        {activeTab === 'screenshot' && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              processFile(e.dataTransfer.files?.[0] || null);
            }}
            className={`rounded-2xl border-2 border-dashed transition-colors p-6 sm:p-10 min-h-[270px] sm:min-h-[320px] flex flex-col items-center justify-center text-center ${
              isDragging
                ? 'border-pink-500 bg-pink-50/60 dark:bg-pink-950/25'
                : 'border-slate-300/90 dark:border-[#323552] bg-[#FAF9FF] dark:bg-[#10111C]'
            }`}
          >
            {previewUrl ? (
              <div className="w-full max-w-xl flex flex-col items-center gap-5">
                <div className="relative">
                  <img
                    src={previewUrl}
                    alt="Uploaded screenshot preview"
                    className="max-h-60 w-auto rounded-2xl object-contain border border-slate-200 dark:border-[#2B2E48] bg-white dark:bg-[#0D0E16]"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    aria-label="Remove screenshot"
                    className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full bg-[#1E1F2E] text-white inline-flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Goal switch for screenshot */}
                <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-[#1B1D2E] gap-1">
                  <button
                    type="button"
                    onClick={() => setScreenshotGoal('reply')}
                    className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      screenshotGoal === 'reply'
                        ? 'bg-white dark:bg-[#12131F] text-[#1E1F2E] dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Reply to Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreenshotGoal('compliment')}
                    className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      screenshotGoal === 'compliment'
                        ? 'bg-white dark:bg-[#12131F] text-pink-600 dark:text-pink-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Tarif / Compliment
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGenerate}
                    className="min-h-[48px] px-7 py-3 rounded-2xl bg-[#1E1F2E] hover:bg-[#11121D] dark:bg-pink-600 dark:hover:bg-pink-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {loading
                      ? statusLabel || 'Generating...'
                      : isAuthenticated
                      ? screenshotGoal === 'compliment'
                        ? 'Generate Tarif'
                        : 'Get Perfect Replies'
                      : 'Sign Up Free & Get Replies'}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[48px] px-5 py-3 rounded-2xl border border-slate-300 dark:border-[#323552] bg-white dark:bg-[#17192A] text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-[#6C4CF1] cursor-pointer whitespace-nowrap"
                  >
                    Change Image
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-md flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#17192A] border border-slate-200/90 dark:border-[#2C2F4A] flex items-center justify-center text-[#1E1F2E] dark:text-white mb-5 shadow-xs">
                  <Camera className="w-7 h-7" />
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1E1F2E] dark:text-white mb-2">
                  Get Your Perfect Reply
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                  Upload any WhatsApp chat, Instagram story, or dating profile screenshot — we decode the vibe and generate natural replies instantly.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[50px] px-8 py-3.5 rounded-2xl bg-[#1E1F2E] hover:bg-[#11121D] dark:bg-pink-600 dark:hover:bg-pink-500 text-white text-sm font-semibold inline-flex items-center gap-2.5 cursor-pointer transition-colors shadow-sm"
                >
                  <Upload className="w-4 h-4" />
                  Upload &amp; Get Replies
                </button>
                <div className="mt-5 inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Zero-Storage: Images are processed privately and never saved.</span>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'paste' && (
          <div className="space-y-4 p-2 sm:p-4">
            <label className="block text-sm font-semibold text-[#1E1F2E] dark:text-white">
              Unka message ya situation paste karein
            </label>
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='Example: "Hmm", "Gussa hoon tumse", "Aaj bahut busy thi yaar", ya Instagram story caption...'
              className="w-full px-4 py-3.5 rounded-2xl bg-[#FAF9FF] dark:bg-[#10111C] border border-slate-200 dark:border-[#2C2F4A] text-sm sm:text-base focus:outline-none focus:border-[#6C4CF1]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Natural Hinglish &amp; casual Indian English auto-matched.
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerate}
                className="min-h-[48px] px-7 py-3 rounded-2xl bg-[#1E1F2E] hover:bg-[#11121D] dark:bg-[#6C4CF1] dark:hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {loading ? 'Generating...' : isAuthenticated ? 'Get 4 Replies' : 'Sign Up Free & Get Replies'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="space-y-4 p-2 sm:p-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  You said (optional)
                </label>
                <textarea
                  rows={4}
                  value={meMessage}
                  onChange={(e) => setMeMessage(e.target.value)}
                  placeholder='Example: "Hey, weekend pe kya plan hai?"'
                  className="w-full px-4 py-3 rounded-2xl bg-[#FAF9FF] dark:bg-[#10111C] border border-slate-200 dark:border-[#2C2F4A] text-sm focus:outline-none focus:border-[#6C4CF1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  They replied
                </label>
                <textarea
                  rows={4}
                  value={themMessage}
                  onChange={(e) => setThemMessage(e.target.value)}
                  placeholder='Example: "Dekhte hain, abhi sure nahi hoon"'
                  className="w-full px-4 py-3 rounded-2xl bg-[#FAF9FF] dark:bg-[#10111C] border border-slate-200 dark:border-[#2C2F4A] text-sm focus:outline-none focus:border-[#6C4CF1]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerate}
                className="min-h-[48px] px-7 py-3 rounded-2xl bg-[#1E1F2E] hover:bg-[#11121D] dark:bg-[#6C4CF1] dark:hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {loading ? 'Generating...' : isAuthenticated ? 'Get 4 Replies' : 'Sign Up Free & Get Replies'}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Instant Generated Replies */}
        {replies.length > 0 && (
          <div className="mt-6 pt-6 border-t border-slate-200/80 dark:border-[#262940] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {insightLine ? (
                <div className="text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span>{insightLine}</span>
                </div>
              ) : (
                <span />
              )}
              {extractedTranscript && onImportToGenerator && (
                <button
                  type="button"
                  onClick={() => onImportToGenerator(extractedTranscript)}
                  className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA] hover:underline cursor-pointer"
                >
                  Open full A–F breakdown →
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {replies.map((item) => (
                <div
                  key={item.key}
                  className="p-4 rounded-2xl bg-[#FAF9FF] dark:bg-[#10111C] border border-slate-200/90 dark:border-[#262940] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#6C4CF1] dark:text-[#A78BFA] mb-1.5">
                      {item.title}
                    </div>
                    <p className="text-sm text-[#1E1F2E] dark:text-slate-100 leading-relaxed">
                      {item.text}
                    </p>
                    {item.tip && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        {item.tip}
                      </p>
                    )}
                  </div>
                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-[#262940] flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(item.text);
                          setCopiedKey(item.key);
                          setTimeout(() => setCopiedKey(null), 1500);
                        }}
                        className="text-xs font-semibold inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-[#6C4CF1] cursor-pointer"
                      >
                        {copiedKey === item.key ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" /> {t.common.copied}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                          </>
                        )}
                      </button>
                      <WhatsAppButton text={item.text} compact />
                    </div>
                    <button
                      type="button"
                      disabled={savedKeys[item.key]}
                      onClick={() => handleSave(item)}
                      className="text-xs font-medium inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-pink-600 cursor-pointer"
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${
                          savedKeys[item.key] ? 'fill-pink-600 text-pink-600' : ''
                        }`}
                      />
                      {savedKeys[item.key] ? t.common.saved : t.common.save}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
