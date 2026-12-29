import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { extractScreenshotApi } from '../lib/aiClient';
import { logAppError } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { CreditsExhaustedBanner } from './SubscriptionPlans';

interface ScreenshotAnalyzerProps {
  onSendToGenerator: (transcript: string) => void;
}

export function ScreenshotAnalyzer({ onSendToGenerator }: ScreenshotAnalyzerProps) {
  const { firebaseUser, appLanguage, requireCreditOrOpenPlans, t } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState('');
  const [detectedTone, setDetectedTone] = useState('');
  const [lastSenderGuess, setLastSenderGuess] = useState('');
  const [factsVsPossibilities, setFactsVsPossibilities] = useState('');
  const [possibleMisunderstandings, setPossibleMisunderstandings] = useState('');

  const compressImageDataUrl = (dataUrl: string, fallbackMime: string): Promise<{ dataUrl: string; base64: string; mimeType: string }> => {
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
        // Keep base64 payload comfortably below Netlify Functions' 6MB request limit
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

  const handleFileChange = (file: File | null) => {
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
      const compressed = await compressImageDataUrl(rawDataUrl, normalizedType === 'image/jpg' ? 'image/jpeg' : normalizedType);
      if (!compressed.base64 || compressed.base64.length > 5_000_000) {
        setError('Screenshot is too large after compression. Please crop the chat area and try again.');
        return;
      }
      setPreviewUrl(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setMimeType(compressed.mimeType);
      setTranscript('');
      setDetectedTone('');
      setLastSenderGuess('');
      setFactsVsPossibilities('');
      setPossibleMisunderstandings('');
    };
    reader.onerror = () => {
      setError('Could not read the selected image file. Please try another screenshot.');
    };
    reader.readAsDataURL(file);
  };

  const handleExtract = async () => {
    if (!firebaseUser || !imageBase64) return;
    if (!requireCreditOrOpenPlans()) {
      setError('Aapke 10 free credits poore ho gaye hain. Continue karne ke liye Subscription Plan chunein.');
      return;
    }
    setError('');
    setExtracting(true);
    try {
      const res = await extractScreenshotApi({
        imageBase64,
        mimeType,
        language: appLanguage,
      });
      setTranscript(res.formattedTranscript || '');
      setDetectedTone(res.detectedTone || '');
      setLastSenderGuess(res.lastSenderGuess || '');
      setFactsVsPossibilities(res.factsVsPossibilities || '');
      setPossibleMisunderstandings(res.possibleMisunderstandings || '');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to extract conversation.';
      setError(msg);
      await logAppError({ uid: firebaseUser.uid, source: 'ScreenshotAnalyzer', message: msg }).catch(() => {});
    } finally {
      setExtracting(false);
    }
  };

  const clearImage = () => {
    setPreviewUrl(null);
    setImageBase64('');
    setMimeType('');
    setError('');
    setTranscript('');
    setDetectedTone('');
    setLastSenderGuess('');
    setFactsVsPossibilities('');
    setPossibleMisunderstandings('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center shrink-0">
          <ImageIcon className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            {t.screenshot.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t.screenshot.subtitle}
          </p>
        </div>
      </div>

      <CreditsExhaustedBanner />

      {/* Privacy Notice */}
      <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
          <div className="font-semibold text-[#24213A] dark:text-white">
            {t.screenshot.privacyTitle}
          </div>
          <p>{t.screenshot.privacyDesc}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Upload Box */}
        <div className="lg:col-span-5 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            className="hidden"
          />

          {!previewUrl ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[260px] rounded-xl border-2 border-dashed border-slate-300 dark:border-[#2E2A45] hover:border-[#6C4CF1] flex flex-col items-center justify-center p-6 text-center transition-colors cursor-pointer"
            >
              <Upload className="w-8 h-8 text-[#6C4CF1] mb-3" />
              <div className="text-sm font-semibold text-[#24213A] dark:text-white">
                {t.screenshot.uploadTitle}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t.screenshot.uploadHint}
              </p>
            </button>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-[#26233A] bg-slate-100 dark:bg-[#100F1A] max-h-[360px] flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt="Uploaded chat screenshot preview"
                  className="max-h-[360px] object-contain"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={extracting}
                  onClick={handleExtract}
                  className="flex-1 min-h-[42px] rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {extracting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {extracting ? t.screenshot.extractingBtn : t.screenshot.extractBtn}
                </button>
                <button
                  type="button"
                  onClick={clearImage}
                  aria-label="Remove screenshot"
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-[#26233A] text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Editable Extracted Text */}
        <div className="lg:col-span-7 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#24213A] dark:text-white">
                {t.screenshot.extractedTitle}
              </h2>
              {detectedTone && (
                <span className="text-xs text-[#16A34A] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Tone: {detectedTone}
                </span>
              )}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.screenshot.extractedHint}
              {lastSenderGuess ? ` (${lastSenderGuess})` : ''}
            </p>

            <textarea
              rows={9}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={t.screenshot.extractedPlaceholder}
              className="w-full p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm focus:outline-none focus:border-[#6C4CF1]"
            />

            {(factsVsPossibilities || possibleMisunderstandings) && (
              <div className="p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#2B2742] space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {factsVsPossibilities && (
                  <p>
                    <strong className="text-[#24213A] dark:text-white">Facts vs possibilities: </strong>
                    {factsVsPossibilities}
                  </p>
                )}
                {possibleMisunderstandings && (
                  <p>
                    <strong className="text-[#24213A] dark:text-white">Possible misunderstanding: </strong>
                    {possibleMisunderstandings}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={clearImage}
              disabled={!previewUrl}
              className="text-xs font-medium text-slate-500 hover:text-red-600 disabled:opacity-40 cursor-pointer"
            >
              {t.screenshot.discardBtn}
            </button>
            <button
              type="button"
              disabled={!transcript.trim()}
              onClick={() => {
                clearImage();
                onSendToGenerator(transcript);
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {t.screenshot.sendToStudioBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
