import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  Heart,
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  Smile,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  COMPLIMENT_CATEGORIES,
  COMPLIMENT_FOR_OPTIONS,
  COMPLIMENT_VIBE_OPTIONS,
  FUNNY_CATEGORIES,
  ROMANTIC_CATEGORIES,
} from '../lib/constants';
import { generateModeReplyApi } from '../lib/aiClient';
import { logAppError, recordGeneration, saveFavoriteReply } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { LanguageOption } from '../types';
import { VoiceMicButton } from './VoiceMicButton';
import { WhatsAppButton } from './WhatsAppButton';
import { CreditsExhaustedBanner } from './SubscriptionPlans';
import { LanguagePicker } from './LanguagePicker';

interface SpecializedModesProps {
  mode: 'romantic' | 'funny' | 'compliment';
}

export function SpecializedModes({ mode }: SpecializedModesProps) {
  const { firebaseUser, appLanguage, t, remainingCredits, requireCreditOrOpenPlans, refreshUserData } = useAuth();
  const isCompliment = mode === 'compliment';
  const categories = isCompliment
    ? COMPLIMENT_CATEGORIES
    : mode === 'romantic'
    ? ROMANTIC_CATEGORIES
    : FUNNY_CATEGORIES;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState(categories[0].id);
  const [recipient, setRecipient] = useState(COMPLIMENT_FOR_OPTIONS[0]);
  const [vibe, setVibe] = useState(COMPLIMENT_VIBE_OPTIONS[0]);
  const [context, setContext] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState('');
  const [imageMimeType, setImageMimeType] = useState('');
  const [imageObservation, setImageObservation] = useState('');
  const [language, setLanguage] = useState<LanguageOption>(appLanguage);
  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);
  useEffect(() => {
    setSelectedCategory(categories[0].id);
    setSuggestions([]);
    setSafetyNote('');
    setImageObservation('');
    setPreviewUrl(null);
    setImageBase64('');
    setImageMimeType('');
    setSavedIdxs({});
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [mode]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<
    Array<{ label: string; reply: string; tip: string }>
  >([]);
  const [safetyNote, setSafetyNote] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [savedIdxs, setSavedIdxs] = useState<Record<number, boolean>>({});

  const compressImageDataUrl = (
    dataUrl: string,
    fallbackMime: string
  ): Promise<{ dataUrl: string; base64: string; mimeType: string }> => {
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
  };

  const handleImageChange = (file: File | null) => {
    setError('');
    if (!file) return;
    const validMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const normalizedType = file.type.toLowerCase();
    if (!validMimes.includes(normalizedType)) {
      setError('Please upload a JPG, JPEG, PNG, or WEBP photo or screenshot.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Photo/screenshot must be smaller than 10MB.');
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
        setError('Image is too large after compression. Please crop it and try again.');
        return;
      }
      setPreviewUrl(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setImageMimeType(compressed.mimeType);
      setImageObservation('');
      setSuggestions([]);
    };
    reader.onerror = () => {
      setError('Could not read the selected image. Please try another photo or screenshot.');
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setPreviewUrl(null);
    setImageBase64('');
    setImageMimeType('');
    setImageObservation('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleGenerate = async () => {
    if (!firebaseUser) return;
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke 10 free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }

    setError('');
    setLoading(true);
    setSavedIdxs({});
    setImageObservation('');
    try {
      const res = await generateModeReplyApi({
        mode,
        category: selectedCategory,
        context,
        language,
        ...(isCompliment ? { recipient, vibe } : {}),
        ...(isCompliment && imageBase64 ? { imageBase64, mimeType: imageMimeType } : {}),
      });
      setSuggestions(res.suggestions || []);
      setSafetyNote(res.safetyNote || '');
      setImageObservation(res.imageObservation || '');
      setLoading(false);

      const s0 = res.suggestions?.[0]?.reply || '';
      const s1 = res.suggestions?.[1]?.reply || '';
      const s2 = res.suggestions?.[2]?.reply || '';
      const storageMode = isCompliment ? 'romantic' : mode;
      void recordGeneration({
        uid: firebaseUser.uid,
        mode: storageMode,
        situation: isCompliment
          ? `Tarif (${recipient}) · ${selectedCategory}${imageBase64 ? ' · Photo/SS' : ''}`
          : selectedCategory,
        language,
        inputText:
          context.trim() ||
          `${
            isCompliment
              ? `Tarif Mode (${recipient} · ${vibe}${imageBase64 ? ' · Photo/Screenshot' : ''})`
              : mode === 'romantic'
              ? 'Romantic Mode'
              : 'Funny Mode'
          }: ${selectedCategory}`,
        summary: res.safetyNote,
        replies: {
          romanticReply: mode === 'romantic' || isCompliment ? s0 : '',
          funnyReply: mode === 'funny' ? s0 : s1,
          emotionalReply: s1,
          smartReply: s2,
        },
      })
        .then(() => refreshUserData())
        .catch((err) => console.error('Background save failed:', err));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed.';
      setError(msg);
      void logAppError({ uid: firebaseUser.uid, source: `${mode}Mode`, message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (idx: number, replyText: string) => {
    if (!firebaseUser) return;
    setError('');
    try {
      const savedCategory =
        mode === 'funny'
          ? 'Funny'
          : isCompliment &&
            (recipient === 'Friend / Bestie' ||
              recipient === 'Family / Parents' ||
              recipient === 'Colleague / Senior')
          ? 'Smart'
          : 'Romantic';
      await saveFavoriteReply({
        uid: firebaseUser.uid,
        category: savedCategory,
        replyText,
        contextSnippet: isCompliment ? `Tarif · ${recipient} · ${selectedCategory}` : selectedCategory,
        language,
      });
      setSavedIdxs((prev) => ({ ...prev, [idx]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save reply right now.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
            isCompliment
              ? 'bg-pink-500/15 text-pink-600 dark:text-pink-400'
              : mode === 'romantic'
              ? 'bg-[#F472B6]/15 text-[#F472B6]'
              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
          }`}
        >
          {isCompliment ? (
            <Sparkles className="w-5 h-5" />
          ) : mode === 'romantic' ? (
            <Heart className="w-5 h-5" />
          ) : (
            <Smile className="w-5 h-5" />
          )}
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            {isCompliment
              ? 'Tarif & Compliment Studio'
              : mode === 'romantic'
              ? t.modes.romanticTitle
              : t.modes.funnyTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {isCompliment
              ? 'Kisi bhi insaan, ladki, dost ya family ki dil ko chhoone wali aur classy tarif likhein — genuine, natural aur respectful.'
              : mode === 'romantic'
              ? t.modes.romanticSubtitle
              : t.modes.funnySubtitle}
          </p>
        </div>
      </div>

      <CreditsExhaustedBanner />

      {isCompliment && (
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Kiske liye tarif likhni hai?
            </div>
            <div className="flex flex-wrap gap-2">
              {COMPLIMENT_FOR_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setRecipient(opt)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer border transition-colors ${
                    recipient === opt
                      ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                      : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-700 dark:text-slate-200 hover:border-[#6C4CF1]/60'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Tarif ka Andaaz (Vibe)
            </div>
            <div className="flex flex-wrap gap-2">
              {COMPLIMENT_VIBE_OPTIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVibe(v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer border transition-colors ${
                    vibe === v
                      ? 'bg-pink-600 text-white border-pink-600'
                      : 'bg-[#F8F7FF] dark:bg-[#100F1A] border-slate-200 dark:border-[#2B2742] text-slate-700 dark:text-slate-200 hover:border-pink-500/60'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Category Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {categories.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                  : 'bg-white dark:bg-[#171525] border-slate-200/80 dark:border-[#26233A] hover:border-[#6C4CF1]/50'
              }`}
            >
              <div className="font-display text-sm font-bold">{cat.label}</div>
              <div
                className={`text-xs mt-1 ${
                  active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {cat.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Input & Generate */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4">
        {isCompliment && (
          <div className="p-4 rounded-2xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-dashed border-pink-300/80 dark:border-pink-800/60 space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleImageChange(e.target.files?.[0] || null)}
              className="hidden"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#24213A] dark:text-white">
                <ImageIcon className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                <span>Photo / IG Story / Chat Screenshot se Tarif (Optional)</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" /> Private &amp; Not Stored
              </span>
            </div>

            {previewUrl ? (
              <div className="flex items-center gap-3 flex-wrap">
                <img
                  src={previewUrl}
                  alt="Uploaded photo or screenshot preview"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover border border-pink-200 dark:border-pink-900/60 shrink-0"
                />
                <div className="flex-1 min-w-[180px] space-y-2">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Screenshot ready hai! Ab <strong>Tarif Generate Karein</strong> dabayein — AI photo/story dekh kar 3 khaas aur respectful tarif likhega.
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2B2742] bg-white dark:bg-[#171525] text-xs font-medium inline-flex items-center gap-1.5 hover:border-[#6C4CF1] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" /> Change Photo
                    </button>
                    <button
                      type="button"
                      onClick={clearImage}
                      className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] hover:border-pink-500 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                <span>Photo / IG Story / Screenshot Upload Karein (JPG, PNG, WEBP)</span>
              </button>
            )}
          </div>
        )}
        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.modes.detailsLabel}
              </label>
              <VoiceMicButton
                language={language}
                compact
                onTranscript={(spoken) =>
                  setContext((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
            <input
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder={
                isCompliment
                  ? 'Optional: unke baare mein kuch khaas likhein (jaise: black saree mein smile, achhi cooking, helping nature...)'
                  : t.modes.detailsPlaceholder
              }
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              {t.modes.languageLabel}
            </label>
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              ariaLabel={t.modes.languageLabel}
            />
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t.modes.selectedLabel} <strong>{selectedCategory}</strong> · {remainingCredits} {t.common.creditsLeft}
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading
              ? isCompliment
                ? 'Tarif likh rahe hain...'
                : t.modes.generatingBtn
              : isCompliment
              ? 'Tarif Generate Karein'
              : t.modes.generateBtn}
          </button>
        </div>
      </div>

      {/* Results */}
      {suggestions.length > 0 && (
        <div className="space-y-4">
          {imageObservation && (
            <div className="p-3.5 rounded-xl bg-pink-50 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-900/50 text-xs text-pink-800 dark:text-pink-200 flex items-start gap-2">
              <ImageIcon className="w-4 h-4 shrink-0 mt-0.5 text-pink-600 dark:text-pink-400" />
              <span>
                <strong>Photo/Screenshot mein notice kiya:</strong> {imageObservation}
              </span>
            </div>
          )}
          {safetyNote && (
            <p className="text-xs text-slate-500 dark:text-slate-400">{safetyNote}</p>
          )}
          <div className="grid md:grid-cols-3 gap-4">
            {suggestions.map((s, idx) => (
              <div
                key={idx}
                className="rw-reply-surface rounded-2xl p-5 flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="text-xs font-semibold text-[#6C4CF1] dark:text-[#A78BFA] mb-2">
                    {s.label}
                  </div>
                  <p className="text-sm text-[#1E1B33] dark:text-slate-100 rw-script-prose mb-3">
                    {s.reply}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 rw-script-prose">{t.modes.tipPrefix} {s.tip}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#26233A] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(s.reply);
                        setCopiedIdx(idx);
                        setTimeout(() => setCopiedIdx(null), 1500);
                      }}
                      className="text-xs font-semibold inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-[#6C4CF1] cursor-pointer"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                        </>
                      )}
                    </button>
                    <WhatsAppButton text={s.reply} compact />
                  </div>
                  <button
                    type="button"
                    disabled={savedIdxs[idx]}
                    onClick={() => handleSave(idx, s.reply)}
                    className="text-xs font-medium inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#F472B6] cursor-pointer"
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${savedIdxs[idx] ? 'fill-[#F472B6] text-[#F472B6]' : ''}`} />
                    {savedIdxs[idx] ? t.common.saved : t.common.save}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
