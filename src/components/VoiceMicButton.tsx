import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, Mic, Square, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { transcribeAudioApi } from '../lib/aiClient';
import { LanguageOption } from '../types';

interface VoiceMicButtonProps {
  language?: LanguageOption;
  onTranscript: (spokenText: string) => void;
  compact?: boolean;
}

const MAX_RECORDING_SECONDS = 55;

function pickBestMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore check errors
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read audio data.'));
    reader.readAsDataURL(blob);
  });
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function VoiceMicButton({ language, onTranscript, compact = false }: VoiceMicButtonProps) {
  const { appLanguage, firebaseUser } = useAuth();
  const activeLang = language || appLanguage;

  const [panelOpen, setPanelOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupStream = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore cleanup errors
      }
      cleanupStream();
    };
  }, []);

  const sendAudioForTranscription = async (blob: Blob, fallbackMime: string) => {
    setTranscribing(true);
    setErrorMsg('');
    try {
      const base64 = await blobToBase64(blob);
      const mimeType = blob.type || fallbackMime || 'audio/webm';
      const res = await transcribeAudioApi({
        audioBase64: base64,
        mimeType,
        language: activeLang,
      });
      const text = (res.transcript || '').trim();
      if (!text) {
        setErrorMsg(
          appLanguage === 'Hindi'
            ? 'आवाज़ साफ़ नहीं मिली। कृपया माइक के पास से दोबारा बोलें।'
            : appLanguage === 'English'
            ? 'Could not hear clear speech. Please try speaking again.'
            : 'Awaaz clear nahi mili. Thoda paas se dobara bolein.'
        );
        return;
      }
      onTranscript(text);
      setPanelOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Voice transcription failed. Please try again.'
      );
    } finally {
      setTranscribing(false);
    }
  };

  const stopRecording = (cancel = false) => {
    cancelledRef.current = cancel;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupStream();
        setRecording(false);
      }
    } else {
      cleanupStream();
      setRecording(false);
      if (cancel) {
        setPanelOpen(false);
      }
    }
  };

  const startRecording = async () => {
    setErrorMsg('');
    setPanelOpen(true);

    if (!firebaseUser) {
      setErrorMsg(
        appLanguage === 'Hindi'
          ? 'वॉइस इनपुट के लिए कृपया पहले साइन इन करें।'
          : appLanguage === 'English'
          ? 'Please sign in first to use AI voice input.'
          : 'Voice input ke liye pehle sign in karein.'
      );
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        appLanguage === 'Hindi'
          ? 'इस ब्राउज़र में लाइव माइक समर्थित नहीं है। नीचे से ऑडियो क्लिप चुनें।'
          : appLanguage === 'English'
          ? 'Live microphone recording is unavailable here. Use the voice clip button below.'
          : 'Is browser mein live mic support nahi hai. Neeche se voice clip record/select karein.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickBestMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      cancelledRef.current = false;

      recorder.ondataavailable = (e: BlobEvent) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: recordedMime });
        chunksRef.current = [];
        cleanupStream();
        setRecording(false);

        if (cancelledRef.current) {
          setPanelOpen(false);
          return;
        }
        if (audioBlob.size < 400) {
          setErrorMsg(
            appLanguage === 'Hindi'
              ? 'रिकॉर्डिंग बहुत छोटी थी। कृपया कम से कम 1-2 सेकंड बोलें।'
              : appLanguage === 'English'
              ? 'Recording was too short. Please speak for at least 1-2 seconds.'
              : 'Recording bahut chhoti thi. Kam se kam 1-2 second bolein.'
          );
          return;
        }
        void sendAudioForTranscription(audioBlob, recordedMime);
      };

      mediaRecorderRef.current = recorder;
      setElapsedSec(0);
      setRecording(true);
      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORDING_SECONDS) {
            stopRecording(false);
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      cleanupStream();
      setRecording(false);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorMsg(
          appLanguage === 'Hindi'
            ? 'माइक की अनुमति ब्लॉक है। ब्राउज़र सेटिंग्स में Microphone Allow करें या नीचे से ऑडियो रिकॉर्ड/अपलोड करें।'
            : appLanguage === 'English'
            ? 'Microphone permission was blocked. Allow Mic in your browser settings, or upload/record a voice note below.'
            : 'Mic permission block hai. Browser settings mein Mic Allow karein, ya neeche "Audio Clip" se apni awaaz bhejein.'
        );
      } else if (errName === 'NotFoundError') {
        setErrorMsg(
          appLanguage === 'Hindi'
            ? 'कोई माइक्रोफ़ोन नहीं मिला। नीचे से ऑडियो फ़ाइल अपलोड करें।'
            : appLanguage === 'English'
            ? 'No microphone detected on this device. You can select an audio file below.'
            : 'Device par mic nahi mila. Neeche se audio file select karein.'
        );
      } else {
        setErrorMsg(
          appLanguage === 'Hindi'
            ? 'माइक शुरू नहीं हो सका। कृपया दोबारा कोशिश करें या ऑडियो क्लिप चुनें।'
            : appLanguage === 'English'
            ? 'Could not start microphone. Try again or upload a voice note below.'
            : 'Mic start nahi ho paaya. Dobara try karein ya neeche se audio clip bhejein.'
        );
      }
    }
  };

  const handleAudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Audio file 6MB se kam honi chahiye.');
      return;
    }
    setPanelOpen(true);
    await sendAudioForTranscription(file, file.type || 'audio/mp3');
  };

  const handleButtonClick = () => {
    if (transcribing) return;
    if (recording) {
      stopRecording(false);
      return;
    }
    if (panelOpen) {
      setPanelOpen(false);
      setErrorMsg('');
      return;
    }
    void startRecording();
  };

  const idleLabel =
    appLanguage === 'Hindi'
      ? compact
        ? 'बोलकर लिखें'
        : 'बोलकर बताएं'
      : appLanguage === 'English'
      ? compact
        ? 'Voice'
        : 'Speak Input'
      : compact
      ? 'Bolkar Likhein'
      : 'Bolkar Batayein';

  const activeLabel = transcribing
    ? appLanguage === 'Hindi'
      ? 'लिखा जा रहा है...'
      : appLanguage === 'English'
      ? 'Writing...'
      : 'Likha ja raha hai...'
    : recording
    ? appLanguage === 'Hindi'
      ? `रोकें (${formatDuration(elapsedSec)})`
      : appLanguage === 'English'
      ? `Stop (${formatDuration(elapsedSec)})`
      : `Stop (${formatDuration(elapsedSec)})`
    : idleLabel;

  return (
    <div className="relative inline-flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={handleButtonClick}
        disabled={transcribing}
        className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-60 ${
          recording
            ? 'bg-red-600 text-white'
            : panelOpen
            ? 'bg-[#6C4CF1] text-white'
            : 'bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-[#24213A] dark:text-slate-200 hover:border-[#6C4CF1]'
        }`}
      >
        {transcribing ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : recording ? (
          <Square className="w-3 h-3 fill-white" />
        ) : (
          <Mic className={`w-3.5 h-3.5 ${panelOpen ? 'text-white' : 'text-[#6C4CF1]'}`} />
        )}
        <span>{activeLabel}</span>
      </button>

      {panelOpen && (
        <div className="absolute right-0 top-full mt-2 w-[min(86vw,320px)] sm:w-[340px] p-3.5 rounded-2xl bg-white dark:bg-[#1C192E] border border-[#6C4CF1]/35 shadow-xl space-y-2.5 text-left z-30">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#24213A] dark:text-white">
              {recording ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                  <span>
                    {appLanguage === 'Hindi'
                      ? `बोलिए... (${formatDuration(elapsedSec)})`
                      : appLanguage === 'English'
                      ? `Listening... (${formatDuration(elapsedSec)})`
                      : `Boliye... (${formatDuration(elapsedSec)})`}
                  </span>
                </>
              ) : transcribing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6C4CF1]" />
                  <span>
                    {appLanguage === 'Hindi'
                      ? 'AI आपकी आवाज़ लिख रहा है...'
                      : appLanguage === 'English'
                      ? 'Transcribing with AI...'
                      : 'AI aapki awaaz likh raha hai...'}
                  </span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-[#6C4CF1]" />
                  <span>
                    {appLanguage === 'Hindi'
                      ? 'वॉइस इनपुट'
                      : appLanguage === 'English'
                      ? 'Voice Input'
                      : 'Voice Input (Bolkar Likhein)'}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => stopRecording(true)}
              aria-label="Close voice recorder"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {recording && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stopRecording(false)}
                className="flex-1 min-h-[36px] px-3 py-1.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-white" />
                {appLanguage === 'Hindi'
                  ? 'रुकें और लिखें'
                  : appLanguage === 'English'
                  ? 'Stop & Transcribe'
                  : 'Stop & Text Banao'}
              </button>
              <button
                type="button"
                onClick={() => stopRecording(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#2B2742] text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {appLanguage === 'Hindi' ? 'रद्द करें' : appLanguage === 'English' ? 'Cancel' : 'Cancel'}
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!recording && !transcribing && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => void startRecording()}
                className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#6C4CF1] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                {appLanguage === 'Hindi'
                  ? 'फिर से बोलें'
                  : appLanguage === 'English'
                  ? 'Try Mic Again'
                  : 'Mic Se Bolein'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#2B2742] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#6C4CF1] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#6C4CF1]" />
                {appLanguage === 'Hindi'
                  ? 'ऑडियो क्लिप चुनें'
                  : appLanguage === 'English'
                  ? 'Audio Clip'
                  : 'Audio Clip / Record'}
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            capture="user"
            onChange={handleAudioFileChange}
            className="hidden"
          />
        </div>
      )}
    </div>
  );
}
