import { httpsCallable } from 'firebase/functions';
import { auth, functions } from './firebase';
import type { PlanTier } from '../types';

async function postAi<T>(endpoint: string, payload: Record<string, unknown>, timeoutMs = 35000): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to use AI features.');
  }

  const sendRequest = async (forceRefresh: boolean) => {
    const token = await user.getIdToken(forceRefresh);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Firebase-Auth': token,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } finally {
      window.clearTimeout(timer);
    }
  };

  let res: Response;
  try {
    res = await sendRequest(false);
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    if (isAbort) {
      throw new Error('Network slow tha — request timeout ho gaya. Fast Mode try karein.');
    }
    // Single quick retry on flaky mobile connection blip
    await new Promise((r) => window.setTimeout(r, 450));
    try {
      res = await sendRequest(false);
    } catch (retryErr) {
      const retryAbort = retryErr instanceof DOMException && retryErr.name === 'AbortError';
      throw new Error(
        retryAbort
          ? 'Network slow tha — request timeout ho gaya. Fast Mode try karein.'
          : 'Internet connection weak hai. Please signal check karke dubara try karein.'
      );
    }
  }
  if (res.status === 401) {
    res = await sendRequest(true);
  }

  let rawBody = await res.text().catch(() => '');
  let data: { configured?: boolean; error?: string } = {};
  try {
    data = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    data = {};
  }

  if (res.status === 403 && data?.error?.toLowerCase().includes('verify')) {
    res = await sendRequest(true);
    rawBody = await res.text().catch(() => '');
    try {
      data = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    if (res.status === 503 && data?.configured === false) {
      throw new Error('AI connection not configured');
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    if (res.status === 403) {
      throw new Error('Access blocked by preview gateway (403). Please refresh the page and try again.');
    }
    if (res.status === 413) {
      throw new Error('Screenshot is too large for upload. Please crop or choose a smaller image.');
    }
    if (res.status === 502 || res.status === 504) {
      throw new Error('AI server took too long to respond. Please try again.');
    }
    throw new Error(`AI request failed (status ${res.status}). Please try again.`);
  }
  return data as T;
}

async function getAuthed<T>(endpoint: string): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to continue.');
  }
  const sendGet = async (forceRefresh: boolean) => {
    const token = await user.getIdToken(forceRefresh);
    return fetch(endpoint, {
      credentials: 'same-origin',
      headers: {
        'X-Firebase-Auth': token,
      },
    });
  };
  let res = await sendGet(false);
  if (res.status === 401) {
    res = await sendGet(true);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (status ${res.status}).`);
  }
  return data as T;
}

export interface SupportedLanguageMeta {
  code: string;
  shortLabel: string;
  nativeLabel: string;
  script: string;
  region: string;
}

export type GatewayMode = 'live' | 'test' | 'invalid' | 'none';

export async function checkAiHealth(): Promise<{
  ok: boolean;
  aiConfigured: boolean;
  firebaseConfigured?: boolean;
  serverReachable: boolean;
  gatewayConfigured?: boolean;
  gatewayMode?: GatewayMode;
  webhookConfigured?: boolean;
  supportedLanguages?: string[];
}> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return { ok: false, aiConfigured: false, serverReachable: false };
    }
    const data = await res.json();
    return {
      ok: Boolean(data?.ok),
      aiConfigured: Boolean(data?.aiConfigured),
      firebaseConfigured: Boolean(data?.firebaseConfigured),
      serverReachable: true,
      gatewayConfigured: Boolean(data?.gatewayConfigured),
      gatewayMode: data?.gatewayMode as GatewayMode | undefined,
      webhookConfigured: Boolean(data?.webhookConfigured),
      supportedLanguages: Array.isArray(data?.supportedLanguages) ? data.supportedLanguages : undefined,
    };
  } catch {
    return { ok: false, aiConfigured: false, serverReachable: false };
  }
}

export async function fetchSupportedLanguagesApi(): Promise<SupportedLanguageMeta[]> {
  try {
    const res = await fetch('/api/languages');
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.languages) ? data.languages : [];
  } catch {
    return [];
  }
}

export function syncLanguagePreferenceApi(language: string) {
  return postAi<{
    ok: boolean;
    language: string;
    metadata: SupportedLanguageMeta;
    syncedAt: string;
  }>('/api/user/language-sync', { language });
}

export function generateRepliesApi(payload: {
  conversationText: string;
  lastSender: string;
  situation: string;
  toneFocus: string;
  language: string;
  platformVibe?: string;
  replyLength?: 'Crisp' | 'Natural' | 'Expressive';
  emojiStyle?: 'None' | 'Light' | 'Expressive';
  voiceStyle?: string;
  personProfile?: {
    name: string;
    bond: string;
    textingStyle: string;
    goal: string;
    notes?: string;
  };
  refineInstruction?: string;
  existingReplies?: Record<string, string>;
  speedMode?: 'fast' | 'full';
}) {
  return postAi<{
    speedMode?: 'fast' | 'full';
    generationMs?: number;
    psychologyRead?: {
      emotionalState: string;
      confidenceLevel?: string;
      hiddenSubtext: string;
      replyStrategy: string;
    };
    timingAdvice?: {
      waitTime: string;
      reason: string;
    };
    avoidSaying?: string;
    whenToUse?: {
      romantic: string;
      funny: string;
      emotional: string;
      mature?: string;
      smart: string;
    };
    emojiRecommendation?: {
      emojis: string;
      reason: string;
    };
    nextMoveIf?: Array<{
      scenario: string;
      reactionHint: string;
      readyFollowUp: string;
    }>;
    whatIsHappening?: string;
    whatItMightMean?: string;
    whatToDo?: string;
    bestReplyKey?: 'romantic' | 'funny' | 'emotional' | 'mature' | 'smart';
    bestReplyReason?: string;
    clarificationQuestion?: string;
    supportNote?: string;
    romanticReply: string;
    funnyReply: string;
    emotionalReply: string;
    matureReply?: string;
    smartReply: string;
    contextSummary: string;
  }>('/api/ai/generate-replies', payload, payload.speedMode === 'fast' ? 22000 : 35000);
}

export function quickCoachReplyApi(payload: {
  conversationText: string;
  relationshipType: string;
  selectedMood: string;
  language: string;
}) {
  return postAi<{
    coachMode: true;
    generationMs?: number;
    hiddenEmotion: string;
    sweetCaring: string;
    playfulFunny: string;
    smoothFlirty: string;
    shortDirect: string;
  }>(
    '/api/ai/generate-replies',
    {
      ...payload,
      coachMode: true,
    },
    22000
  );
}

export function practiceReplyApi(payload: {
  conversationText: string;
  draftReply: string;
  language: string;
}) {
  return postAi<{
    toneImpression: string;
    clarityScore: string;
    coachingFeedback: string;
    polishedVersion: string;
    possibleReactions: Array<{ scenario: string; sampleResponse: string }>;
  }>('/api/ai/practice-reply', payload);
}

export function generateModeReplyApi(payload: {
  mode: 'romantic' | 'funny' | 'compliment';
  category: string;
  context?: string;
  language: string;
  recipient?: string;
  vibe?: string;
  imageBase64?: string;
  mimeType?: string;
}) {
  return postAi<{
    suggestions: Array<{ label: string; reply: string; tip: string }>;
    safetyNote: string;
    imageObservation?: string;
  }>('/api/ai/mode-reply', payload, payload.imageBase64 ? 40000 : 35000);
}

export function solveRelationshipProblemApi(payload: {
  situation: string;
  details?: string;
  language: string;
}) {
  return postAi<{
    contextUnderstanding: string;
    possibleExplanations: string[];
    whatToAvoid: string[];
    recommendedApproach: string;
    messageSuggestions: string[];
    healthyNextStep: string;
    disclaimer: string;
  }>('/api/ai/problem-solver', payload);
}

export function analyzePsychologyApi(payload: {
  conversationText: string;
  language: string;
  followUpQuestion?: string;
  previousSummary?: string;
}) {
  return postAi<{
    directGuidance: string;
    messageTone: string;
    overallVibe: string;
    conversationContext: string;
    emotionalLanguage: string;
    communicationPatterns: string[];
    possibleMisunderstandings: string[];
    interpretationsDisclaimer: string;
    suggestedNextSteps: string[];
    readyToSendReplies: Array<{ label: string; message: string }>;
  }>('/api/ai/psychology', payload);
}

export function extractScreenshotApi(payload: {
  imageBase64: string;
  mimeType: string;
  language: string;
}) {
  return postAi<{
    extractedLines: Array<{ speaker: string; message: string }>;
    formattedTranscript: string;
    detectedTone: string;
    lastSenderGuess: string;
    factsVsPossibilities?: string;
    possibleMisunderstandings?: string;
  }>('/api/ai/screenshot-extract', payload);
}

export function transcribeAudioApi(payload: {
  audioBase64: string;
  mimeType: string;
  language: string;
}) {
  return postAi<{
    transcript: string;
  }>('/api/ai/transcribe', payload);
}

export function occasionPlannerApi(payload: {
  plannerMode: 'gift' | 'occasion' | 'date';
  recipient?: string;
  occasion?: string;
  interests?: string;
  budget?: string;
  duration?: string;
  location?: string;
  availableTime?: string;
  details?: string;
  language: string;
}) {
  return postAi<Record<string, unknown>>('/api/ai/occasion-planner', payload);
}

export interface StoryConceptItem {
  styleLabel: string;
  storyHeadline: string;
  storyBody: string;
  footerTag: string;
  captionWithHashtags: string;
  musicAndStickerTip: string;
  colorId: string;
}

export interface StoryCreatorResponse {
  mindPsychology: {
    emotionalTone: string;
    audienceImpact: string;
    colorPsychology: string;
    recommendedColorId: string;
  };
  storyConcepts: StoryConceptItem[];
  whatToAvoid: string;
}

export function storyCreatorApi(payload: {
  occasion: string;
  recipientRelation: string;
  recipientName?: string;
  mindsetMood: string;
  platform: string;
  colorPreference: string;
  details?: string;
  language: string;
}) {
  return postAi<StoryCreatorResponse>('/api/ai/story-creator', payload);
}

export async function submitContactApi(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ ok: boolean; ticketId: string }> {
  const res = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not submit inquiry.');
  }
  return data;
}

export async function exportHistoryMarkdownApi(payload: {
  conversations: Array<Record<string, unknown>>;
  savedReplies: Array<Record<string, unknown>>;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to export your data.');
  const token = await user.getIdToken();
  const res = await fetch('/api/export/history', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Firebase-Auth': token,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || `Export failed (status ${res.status}).`);
  }
  return await res.text();
}

export function fetchBillingStatusApi() {
  return getAuthed<{
    provider: string;
    gatewayConfigured: boolean;
    gatewayMode?: GatewayMode;
    webhookConfigured?: boolean;
    message: string;
  }>('/api/billing/status');
}

const USE_FIREBASE_FUNCTIONS = import.meta.env.VITE_USE_FIREBASE_FUNCTIONS === 'true';

export interface CreateOrderResponse {
  orderId: string;
  amount: number;
  amountInr: number;
  currency: string;
  planTier: PlanTier;
  planName?: string;
  gatewayMode?: GatewayMode;
  keyId: string;
}

export interface VerifyPaymentResponse {
  verified: boolean;
  alreadyProcessed?: boolean;
  orderId: string;
  paymentId: string;
  planTier: PlanTier;
  planName?: string;
  amountInr: number;
  expiresAt?: string;
  status: string;
  webhookConfirmed?: boolean;
  gatewayMode?: GatewayMode;
}

export interface OrderStatusResponse {
  orderId: string;
  paymentId?: string;
  status: string;
  verified: boolean;
  webhookConfirmed: boolean;
  planTier?: PlanTier;
  planName?: string;
  amountInr?: number;
  expiresAt?: string;
  reason?: string;
}

function formatCloudFunctionError(err: unknown, fnName: string): Error {
  const rawCode = String((err as { code?: string })?.code || '');
  const rawMsg = err instanceof Error ? err.message : String(err);
  if (
    rawCode.includes('not-found') ||
    rawCode.includes('unavailable') ||
    rawMsg.toLowerCase().includes('internal') ||
    rawMsg.toLowerCase().includes('cors') ||
    rawMsg.toLowerCase().includes('failed to fetch')
  ) {
    return new Error(
      `Firebase Cloud Function "${fnName}" is not deployed or unreachable. Deploy functions/ first, or set VITE_USE_FIREBASE_FUNCTIONS="false" to use the built-in server API.`
    );
  }
  return err instanceof Error ? err : new Error(rawMsg);
}

export async function createRazorpayOrderApi(payload: {
  planTier: PlanTier;
  upiId?: string;
}): Promise<CreateOrderResponse> {
  if (USE_FIREBASE_FUNCTIONS) {
    try {
      const fn = httpsCallable<{ planTier: PlanTier; upiId?: string }, CreateOrderResponse>(
        functions,
        'createRazorpayOrder'
      );
      const result = await fn(payload);
      return result.data;
    } catch (err) {
      throw formatCloudFunctionError(err, 'createRazorpayOrder');
    }
  }
  return postAi<CreateOrderResponse>('/api/billing/create-order', payload);
}

export async function verifyRazorpayPaymentApi(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  planTier: PlanTier;
}): Promise<VerifyPaymentResponse> {
  if (USE_FIREBASE_FUNCTIONS) {
    try {
      const fn = httpsCallable<typeof payload, VerifyPaymentResponse>(
        functions,
        'verifyRazorpayPayment'
      );
      const result = await fn(payload);
      return result.data;
    } catch (err) {
      throw formatCloudFunctionError(err, 'verifyRazorpayPayment');
    }
  }
  return postAi<VerifyPaymentResponse>('/api/billing/verify-payment', payload);
}

export function fetchOrderStatusApi(orderId: string): Promise<OrderStatusResponse> {
  return getAuthed<OrderStatusResponse>(`/api/billing/order-status/${encodeURIComponent(orderId)}`);
}

export function isUsingCloudFunctionsBilling(): boolean {
  return USE_FIREBASE_FUNCTIONS;
}

export function fetchServerTelemetryApi() {
  return getAuthed<{
    startedAt: string;
    aiConfigured: boolean;
    gatewayConfigured: boolean;
    gatewayMode?: GatewayMode;
    endpointStats: Array<{
      endpoint: string;
      calls: number;
      errors: number;
      avgLatencyMs: number;
    }>;
    recentContacts: Array<{
      id: string;
      name: string;
      email: string;
      subject: string;
      message: string;
      createdAt: string;
    }>;
  }>('/api/admin/server-telemetry');
}
