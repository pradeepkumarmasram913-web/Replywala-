import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseAppletConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'pradeepkumarmasram913@gmail.com';
interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

const app = express();
app.set('trust proxy', 1);
app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      (req as RawBodyRequest).rawBody = buf;
    },
  })
);

// Security headers for all responses
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Read Firebase project config safely (bundled JSON works in both local Node & Netlify Functions)
const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || '';
const configProjectId =
  typeof firebaseAppletConfig?.projectId === 'string' &&
  firebaseAppletConfig.projectId !== 'remixed-project-id'
    ? firebaseAppletConfig.projectId.trim()
    : '';
const firebaseProjectId = envProjectId || configProjectId;

const adminApp = firebaseProjectId
  ? (getApps().length ? getApp() : initializeApp({ projectId: firebaseProjectId }))
  : null;
const adminAuth = adminApp ? getAuth(adminApp) : null;

const REPLYWALA_SYSTEM_INSTRUCTION = `You are ReplyWala — an expert Indian dating, relationship, and friendship communication coach for urban and city Indians aged 17–40 across India in Hinglish, Hindi, English, Marathi, Gujarati, Punjabi, Bengali, Tamil, Telugu, Kannada, and Malayalam.

MASTER AI INTELLIGENCE PRINCIPLES:
1. Understand Before Answering: Read the full context, identify the actual communication problem, tone, language, and emotional context (anger, dry texting, flirting, sadness, or friendly banter). Never assume you know another person's hidden feelings or intentions. When essential information is missing, ask one short clarification question.
2. Smart Chat Analysis: When analyzing chats or screenshots, highlight communication patterns without making psychological diagnoses, surface possible misunderstandings, and clearly distinguish observable facts from possibilities.
3. Language, Realism & No Cringe (STRICT): Match the user's input/selected language naturally. For Hindi/Hinglish chats, use everyday Roman Hinglish (e.g., "Yaar", "Acha suno", "Gussa mat ho", "Kya scene hai") unless Devanagari Hindi or a regional script is explicitly selected. For English chats, use casual Indian English. NEVER use textbook Hindi, cheesy Bollywood dialogues, robotic words like "delve" or "apologize sincerely", or overly long paragraphs. Keep texts short, crisp, and realistic (1–3 sentences max) with minimal natural emojis (like 🥺, 😂, ❤️, 🙈, 👀) — never spam emojis.
4. Natural Human Replies: Generate natural, human, copy-ready messages across all requested tones. Avoid manipulation, pressure, jealousy games, or fake promises.
5. Relationship & Communication Coaching: Help practically with partner communication, late/no replies, first messages/openers, misunderstandings/fights, ego-free apologies, rebuilding trust, breakups, friendships, and family boundaries. Give practical, self-respecting solutions — never fake guarantees.
6. Emotional Intelligence: If the user seems sad, hurt, confused, or emotionally stressed, listen without judging, acknowledge their feelings, offer supportive grounded advice, and gently suggest talking to a trusted loved one or mental health professional for serious distress.
7. Consent-Based Personalization: Adapt to preferred language, age-appropriate tone, style, and relationship context. Only use saved personal preferences when explicitly provided by the user.
8. Safety & Privacy: Protect private conversations. Never encourage stalking, harassment, guilt-tripping, or manipulation. Never ask for passwords or private account credentials. Never claim certainty about someone else's emotions or future outcomes.`;

const FAST_AI_MODEL = 'gemini-3.5-flash-lite';

function getFastConfig(responseSchema: Record<string, unknown>) {
  return {
    systemInstruction: REPLYWALA_SYSTEM_INSTRUCTION,
    thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
    responseMimeType: 'application/json',
    responseSchema,
  };
}

function readGeminiApiKey(): string | null {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  ];
  for (const raw of candidates) {
    const apiKey = raw?.trim().replace(/^["']|["']$/g, '');
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      return apiKey;
    }
  }
  return null;
}

const initialGeminiKey = readGeminiApiKey();

let cachedAiKey: string | null = initialGeminiKey;
let cachedAiClient: GoogleGenAI | null = initialGeminiKey
  ? new GoogleGenAI({
      apiKey: initialGeminiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Audio transcription requires v1beta (@google/genai >= 3.0.0 defaults to v1).
let cachedAudioKey: string | null = initialGeminiKey;
let cachedAudioClient: GoogleGenAI | null = initialGeminiKey
  ? new GoogleGenAI({
      apiKey: initialGeminiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = readGeminiApiKey();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function getAudioGeminiClient(): GoogleGenAI | null {
  const apiKey = readGeminiApiKey();
  if (!apiKey) return null;
  if (!cachedAudioClient || cachedAudioKey !== apiKey) {
    cachedAudioKey = apiKey;
    cachedAudioClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAudioClient;
}

type GatewayMode = 'live' | 'test' | 'invalid' | 'none';

function cleanEnvValue(raw?: string): string {
  return (raw ?? '').trim().replace(/^["']|["']$/g, '').trim();
}

function getRazorpayConfig(): {
  keyId: string | null;
  keySecret: string | null;
  webhookSecret: string | null;
  configured: boolean;
  webhookConfigured: boolean;
  mode: GatewayMode;
} {
  const keyId = cleanEnvValue(process.env.RAZORPAY_KEY_ID);
  const keySecret = cleanEnvValue(process.env.RAZORPAY_KEY_SECRET);
  const webhookSecret = cleanEnvValue(process.env.RAZORPAY_WEBHOOK_SECRET) || null;
  const webhookConfigured = Boolean(webhookSecret && webhookSecret.length >= 6);
  if (!keyId && !keySecret) {
    return { keyId: null, keySecret: null, webhookSecret, configured: false, webhookConfigured, mode: 'none' };
  }
  if (!keyId || !keySecret) {
    return {
      keyId: keyId || null,
      keySecret: keySecret || null,
      webhookSecret,
      configured: false,
      webhookConfigured,
      mode: 'invalid',
    };
  }
  if (keyId.startsWith('rzp_live_') && keyId.length >= 14) {
    return { keyId, keySecret, webhookSecret, configured: true, webhookConfigured, mode: 'live' };
  }
  if (keyId.startsWith('rzp_test_') && keyId.length >= 14) {
    return { keyId, keySecret, webhookSecret, configured: true, webhookConfigured, mode: 'test' };
  }
  return { keyId, keySecret, webhookSecret, configured: false, webhookConfigured, mode: 'invalid' };
}

function isPaymentGatewayConfigured(): boolean {
  return getRazorpayConfig().configured;
}

type PlanTier = 'starter10' | 'mini49' | 'weekly' | 'sprint99' | 'monthly' | 'yearly';

const PLAN_META: Record<
  PlanTier,
  { name: string; defaultPriceInr: number; durationDays: number; pricingField: string }
> = {
  starter10: {
    name: 'Trial Pass (1 Day)',
    defaultPriceInr: 10,
    durationDays: 1,
    pricingField: 'starter10PriceInr',
  },
  mini49: {
    name: 'Weekend Pass (3 Days)',
    defaultPriceInr: 49,
    durationDays: 3,
    pricingField: 'mini49PriceInr',
  },
  weekly: {
    name: 'Campus Pass (7 Days)',
    defaultPriceInr: 79,
    durationDays: 7,
    pricingField: 'weeklyCampusPriceInr',
  },
  sprint99: {
    name: 'Power Pass (14 Days)',
    defaultPriceInr: 99,
    durationDays: 14,
    pricingField: 'sprint99PriceInr',
  },
  monthly: {
    name: 'Pro Monthly',
    defaultPriceInr: 199,
    durationDays: 30,
    pricingField: 'premiumMonthlyPriceInr',
  },
  yearly: {
    name: 'Pro Yearly Saver',
    defaultPriceInr: 1499,
    durationDays: 365,
    pricingField: 'premiumYearlyPriceInr',
  },
};

function isPlanTier(value: unknown): value is PlanTier {
  return (
    value === 'starter10' ||
    value === 'mini49' ||
    value === 'weekly' ||
    value === 'sprint99' ||
    value === 'monthly' ||
    value === 'yearly'
  );
}

const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

function isValidUpiId(value: string): boolean {
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > 100) return false;
  if (cleaned.includes(' ') || (cleaned.match(/@/g) || []).length !== 1) return false;
  const [local, handle] = cleaned.split('@');
  if (!local || !handle || local.startsWith('.') || local.endsWith('.')) return false;
  if (handle.startsWith('.') || handle.endsWith('.') || handle.includes('..')) return false;
  return UPI_ID_REGEX.test(cleaned);
}

const createdOrders = new Map<
  string,
  { uid: string; planTier: PlanTier; planName: string; amountInr: number; durationDays: number; createdAt: number }
>();

const processedPaymentIds = new Map<
  string,
  {
    orderId: string;
    planTier: PlanTier;
    planName: string;
    amountInr: number;
    expiresAt: string;
    uid: string;
    status: string;
    webhookConfirmed: boolean;
  }
>();

const orderIdToPaymentId = new Map<string, string>();
const failedOrderReasons = new Map<string, { uid?: string; reason: string; updatedAt: number }>();

async function fetchAuthoritativePlanPricing(planTier: PlanTier): Promise<{
  amountInr: number;
  planName: string;
  durationDays: number;
  paymentsEnabled: boolean;
}> {
  const meta = PLAN_META[planTier];
  const fallbackAmount = meta.defaultPriceInr;
  const dbId =
    typeof firebaseAppletConfig?.firestoreDatabaseId === 'string' &&
    firebaseAppletConfig.firestoreDatabaseId.trim()
      ? firebaseAppletConfig.firestoreDatabaseId.trim()
      : '';
  if (!firebaseProjectId || !dbId) {
    return {
      amountInr: fallbackAmount,
      planName: meta.name,
      durationDays: meta.durationDays,
      paymentsEnabled: true,
    };
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}/databases/${encodeURIComponent(dbId)}/documents/app_settings/pricing`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) {
      return {
        amountInr: fallbackAmount,
        planName: meta.name,
        durationDays: meta.durationDays,
        paymentsEnabled: true,
      };
    }
    const docData = (await resp.json()) as {
      fields?: Record<string, { integerValue?: string; doubleValue?: number; booleanValue?: boolean }>;
    };
    const fields = docData.fields || {};
    const paymentsEnabled =
      typeof fields.paymentsEnabled?.booleanValue === 'boolean'
        ? fields.paymentsEnabled.booleanValue
        : true;
    const priceField = fields[meta.pricingField];
    const rawNum =
      priceField?.integerValue !== undefined
        ? Number(priceField.integerValue)
        : typeof priceField?.doubleValue === 'number'
        ? priceField.doubleValue
        : NaN;
    const amountInr =
      Number.isFinite(rawNum) && rawNum >= 1 && rawNum <= 1000000
        ? Math.round(rawNum)
        : fallbackAmount;
    return {
      amountInr,
      planName: meta.name,
      durationDays: meta.durationDays,
      paymentsEnabled,
    };
  } catch {
    return {
      amountInr: fallbackAmount,
      planName: meta.name,
      durationDays: meta.durationDays,
      paymentsEnabled: true,
    };
  }
}

// Server-side telemetry, language sync & contact store
interface EndpointStat {
  calls: number;
  errors: number;
  totalLatencyMs: number;
}

const serverTelemetry = {
  startedAt: new Date().toISOString(),
  endpoints: new Map<string, EndpointStat>(),
};

const userLanguageStore = new Map<string, string>();

interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

const CONTACTS_CACHE_PATH = path.join('/tmp', 'replywala-contacts.json');

function loadCachedContacts(): ContactSubmission[] {
  try {
    if (!fs.existsSync(CONTACTS_CACHE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(CONTACTS_CACHE_PATH, 'utf-8'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is ContactSubmission => Boolean(item) && typeof item === 'object' && typeof item.id === 'string')
      .slice(0, 50);
  } catch {
    return [];
  }
}

function saveCachedContacts(list: ContactSubmission[]) {
  try {
    fs.writeFileSync(CONTACTS_CACHE_PATH, JSON.stringify(list.slice(0, 50)), 'utf-8');
  } catch {
    // Non-fatal if temp disk write is unavailable
  }
}

const contactSubmissions: ContactSubmission[] = loadCachedContacts();

function recordEndpointMetric(name: string, latencyMs: number, failed: boolean) {
  const prev = serverTelemetry.endpoints.get(name) || { calls: 0, errors: 0, totalLatencyMs: 0 };
  prev.calls += 1;
  if (failed) prev.errors += 1;
  prev.totalLatencyMs += latencyMs;
  serverTelemetry.endpoints.set(name, prev);
}

// Per-user sliding window rate limiter (25 AI requests / 60s)
const rateBuckets = new Map<string, number[]>();
function checkRateLimit(uid: string, maxReqs = 25, windowMs = 60_000): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(uid) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxReqs) {
    rateBuckets.set(uid, timestamps);
    return { allowed: false, remaining: 0 };
  }
  timestamps.push(now);
  rateBuckets.set(uid, timestamps);
  return { allowed: true, remaining: Math.max(0, maxReqs - timestamps.length) };
}

// IP rate limiter for public contact endpoint (5 submissions / 10 mins)
const contactIpBuckets = new Map<string, number[]>();
function checkContactRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60_000;
  const timestamps = (contactIpBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= 5) {
    contactIpBuckets.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  contactIpBuckets.set(ip, timestamps);
  return true;
}

// Exponential backoff retry for transient Gemini errors
async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt >= maxRetries) {
        throw err;
      }
      const delayMs = 350 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
      await new Promise((r) => setTimeout(r, delayMs));
      attempt += 1;
    }
  }
}

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const customHeader = req.headers['x-firebase-auth'];
  const authHeader = req.headers.authorization;
  const token =
    typeof customHeader === 'string' && customHeader.trim()
      ? customHeader.trim()
      : authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  if (!adminAuth) {
    res.status(503).json({ error: 'Authentication service is not configured.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Please verify your email address before using AI features.' });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

function requireAiRateLimit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const uid = req.user?.uid;
  if (!uid) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const rate = checkRateLimit(uid, 25, 60_000);
  if (!rate.allowed) {
    res.status(429).json({ error: 'Too many AI requests right now. Please wait a few seconds and try again.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const email = req.user?.email?.toLowerCase();
  if (!req.user?.email_verified || email !== ADMIN_EMAIL.toLowerCase()) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusHint =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  const upper = raw.toUpperCase();
  console.error('Gemini API error:', statusHint || '', raw.slice(0, 600));

  const isAuthOrKeyError =
    statusHint === 401 ||
    statusHint === 403 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY NOT VALID') ||
    upper.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
    upper.includes('UNAUTHENTICATED') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('INVALID_API_KEY') ||
    /\b(401|403)\b/.test(raw);

  if (isAuthOrKeyError) {
    const isNetlify = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
    return {
      status: 503,
      message: isNetlify
        ? 'AI API key is invalid or not supported. Please update GEMINI_API_KEY in Netlify Environment Variables with a valid Google AI Studio key (starting with AIza) and redeploy.'
        : 'AI connection not configured or API key invalid. Check Settings > Secrets with a valid Google AI Studio key (starting with AIza).',
    };
  }
  if (statusHint === 429 || upper.includes('RESOURCE_EXHAUSTED') || /\b429\b/.test(raw)) {
    return { status: 429, message: 'AI rate limit reached. Please wait a moment and try again.' };
  }
  if (statusHint === 404 || upper.includes('NOT_FOUND') || /\b404\b/.test(raw)) {
    return { status: 502, message: 'Requested AI model is currently unavailable. Please retry shortly.' };
  }
  if (
    upper.includes('SAFETY_BLOCKED') ||
    upper.includes('SAFETY') ||
    upper.includes('PROHIBITED_CONTENT') ||
    upper.includes('BLOCKLIST')
  ) {
    return {
      status: 422,
      message: 'This content could not be processed due to safety filters. Please crop only the chat messages and try again.',
    };
  }
  if (
    statusHint === 400 ||
    upper.includes('INVALID_ARGUMENT') ||
    upper.includes('UNSUPPORTED')
  ) {
    return {
      status: 400,
      message: 'Could not read this input or image format. Please try a clearer JPG/PNG screenshot.',
    };
  }
  if (
    err instanceof SyntaxError ||
    upper.includes('UNEXPECTED TOKEN') ||
    upper.includes('JSON')
  ) {
    return {
      status: 502,
      message: 'AI returned an unreadable response. Please retry with a clearer, cropped screenshot.',
    };
  }
  if (
    upper.includes('ETIMEDOUT') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('ABORTED') ||
    upper.includes('ECONNRESET') ||
    upper.includes('FETCH FAILED')
  ) {
    return {
      status: 504,
      message: 'AI server took too long to respond. Please check your connection and try again.',
    };
  }
  return { status: 500, message: 'Failed to generate AI response. Please try again.' };
}

function parseGeminiJson<T>(rawText?: string): T {
  const cleaned = (rawText ?? '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  if (!cleaned) {
    return {} as T;
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new SyntaxError('Malformed JSON response from AI model.');
  }
}

function getLanguageRule(language: string): string {
  switch (language) {
    case 'Hindi':
      return 'Write all replies in natural, warm, conversational Hindi using Devanagari script (सरल और स्वाभाविक हिंदी में लिखें). Avoid stiff textbook Sanskritized Hindi.';
    case 'English':
      return 'Write all replies in natural, warm, modern Indian-youth-friendly English. Keep it effortless, respectful, and realistic.';
    case 'Marathi':
      return 'Write all replies in natural, warm, everyday conversational Marathi (मराठीमध्ये सहज, आपुलकीच्या आणि नैसर्गिक भाषेत लिहा, e.g., "अरे यार", "खरं सांगायचं तर"). You may naturally mix light everyday English texting words if natural, but keep the main reply in clean Marathi Devanagari script. Avoid stiff formal textbook Marathi.';
    case 'Gujarati':
      return 'Write all replies in natural, warm, everyday conversational Gujarati using Gujarati script (ગુજરાતીમાં સહજ અને પ્રેમાળ રીતે લખો). Keep it authentic to modern Indian texting, never stiff textbook Gujarati.';
    case 'Punjabi':
      return 'Write all replies in natural, warm, everyday conversational Punjabi using Gurmukhi script (ਪੰਜਾਬੀ ਵਿੱਚ ਸਹਿਜ ਤੇ ਪਿਆਰ ਨਾਲ ਲਿਖੋ). Keep the tone friendly, confident, and authentic for modern Indian youth.';
    case 'Bengali':
      return 'Write all replies in natural, warm, everyday conversational Bengali using Bengali script (সহজ ও আন্তরিক বাংলায় লিখুন). Keep it effortless, relatable, and authentic rather than formal literary Bengali.';
    case 'Tamil':
      return 'Write all replies in natural, warm, everyday conversational Tamil using Tamil script (எளிமையான, இயல்பான பேச்சுத் தமிழில் எழுதவும்). Avoid overly formal classical/Sangam Tamil; match modern respectful texting cadence.';
    case 'Telugu':
      return 'Write all replies in natural, warm, everyday conversational Telugu using Telugu script (సహజమైన, ఆత్మీయమైన వాడుక భాషలో రాయండి). Avoid stiff formal textbook Telugu.';
    case 'Kannada':
      return 'Write all replies in natural, warm, everyday conversational Kannada using Kannada script (ಸಹಜವಾದ, ಆತ್ಮೀಯವಾದ ಕನ್ನಡದಲ್ಲಿ ಬರೆಯಿರಿ). Keep it natural for modern WhatsApp/Instagram texting.';
    case 'Malayalam':
      return 'Write all replies in natural, warm, everyday conversational Malayalam using Malayalam script (സ്വാഭാവികവും ഹൃദ്യവുമായ മലയാളത്തിൽ എഴുതുക). Avoid stiff formal bookish Malayalam.';
    default:
      return 'Write all replies in natural, relatable Hinglish (Hindi written in English script mixed with everyday English words, e.g., "Arre yaar", "Sach bolu toh", "Let me know"). Keep it authentic for Indian 17-35 users.';
  }
}

const SUPPORTED_LANGUAGES = [
  { code: 'Hinglish', shortLabel: 'Hinglish', nativeLabel: 'Hinglish (हिं + Eng)', script: 'Latin + Hindi', region: 'Pan-India' },
  { code: 'Hindi', shortLabel: 'हिंदी', nativeLabel: 'Hindi (हिन्दी)', script: 'Devanagari', region: 'North & Central India' },
  { code: 'English', shortLabel: 'English', nativeLabel: 'English', script: 'Latin', region: 'Pan-India' },
  { code: 'Marathi', shortLabel: 'मराठी', nativeLabel: 'Marathi (मराठी)', script: 'Devanagari', region: 'Maharashtra & Goa' },
  { code: 'Gujarati', shortLabel: 'ગુજરાતી', nativeLabel: 'Gujarati (ગુજરાતી)', script: 'Gujarati', region: 'Gujarat' },
  { code: 'Punjabi', shortLabel: 'ਪੰਜਾਬੀ', nativeLabel: 'Punjabi (ਪੰਜਾਬੀ)', script: 'Gurmukhi', region: 'Punjab & Delhi' },
  { code: 'Bengali', shortLabel: 'বাংলা', nativeLabel: 'Bengali (বাংলা)', script: 'Bengali', region: 'West Bengal & East India' },
  { code: 'Tamil', shortLabel: 'தமிழ்', nativeLabel: 'Tamil (தமிழ்)', script: 'Tamil', region: 'Tamil Nadu' },
  { code: 'Telugu', shortLabel: 'తెలుగు', nativeLabel: 'Telugu (తెలుగు)', script: 'Telugu', region: 'Andhra & Telangana' },
  { code: 'Kannada', shortLabel: 'ಕನ್ನಡ', nativeLabel: 'Kannada (ಕನ್ನಡ)', script: 'Kannada', region: 'Karnataka' },
  { code: 'Malayalam', shortLabel: 'മലയാളം', nativeLabel: 'Malayalam (മലയാളം)', script: 'Malayalam', region: 'Kerala' },
] as const;

app.get('/api/health', (_req, res) => {
  const ai = getGeminiClient();
  const gw = getRazorpayConfig();
  res.json({
    ok: true,
    aiConfigured: Boolean(ai),
    firebaseConfigured: Boolean(adminAuth),
    gatewayConfigured: gw.configured,
    gatewayMode: gw.mode,
    webhookConfigured: gw.webhookConfigured,
    supportedLanguages: SUPPORTED_LANGUAGES.map((l) => l.code),
  });
});

app.get('/api/languages', (_req, res) => {
  res.json({
    ok: true,
    languages: SUPPORTED_LANGUAGES,
  });
});

function resolveUserLanguage(uid: string | undefined, requestedLanguage: unknown): string {
  if (typeof requestedLanguage === 'string') {
    const matched = SUPPORTED_LANGUAGES.find((item) => item.code === requestedLanguage.trim());
    if (matched) return matched.code;
  }
  if (uid && userLanguageStore.has(uid)) {
    return userLanguageStore.get(uid) || 'Hinglish';
  }
  return 'Hinglish';
}

app.get('/api/user/language-sync', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.user?.uid;
  const current = resolveUserLanguage(uid, undefined);
  const matched = SUPPORTED_LANGUAGES.find((item) => item.code === current) || SUPPORTED_LANGUAGES[0];
  res.json({
    ok: true,
    language: matched.code,
    metadata: matched,
    synced: Boolean(uid && userLanguageStore.has(uid)),
  });
});

app.post('/api/user/language-sync', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { language } = req.body ?? {};
  const matched = SUPPORTED_LANGUAGES.find((item) => item.code === language);
  if (!matched) {
    res.status(400).json({ error: 'Unsupported language selection.' });
    return;
  }
  if (req.user?.uid) {
    userLanguageStore.set(req.user.uid, matched.code);
  }
  res.json({
    ok: true,
    language: matched.code,
    metadata: matched,
    syncedAt: new Date().toISOString(),
  });
});

app.get('/api/billing/status', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
  const gw = getRazorpayConfig();
  const message =
    gw.mode === 'live'
      ? 'Razorpay Live payment gateway is configured and ready.'
      : gw.mode === 'test'
      ? 'Razorpay Test mode is configured and ready for test payments.'
      : gw.mode === 'invalid'
      ? 'Razorpay keys look incomplete or invalid (Key ID must start with rzp_test_ or rzp_live_).'
      : 'Online card/UPI gateway credentials are not configured yet. Direct UPI request activation is active.';
  res.json({
    provider: 'razorpay',
    gatewayConfigured: gw.configured,
    gatewayMode: gw.mode,
    webhookConfigured: gw.webhookConfigured,
    message,
  });
});

app.post('/api/billing/create-order', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const gw = getRazorpayConfig();
  if (!gw.configured || !gw.keyId || !gw.keySecret) {
    res.status(503).json({
      error:
        gw.mode === 'invalid'
          ? 'Razorpay credentials are invalid or incomplete. Check RAZORPAY_KEY_ID (must start with rzp_test_ or rzp_live_) and RAZORPAY_KEY_SECRET.'
          : 'Razorpay payment gateway is not configured on the server yet.',
    });
    return;
  }

  const { planTier, upiId } = req.body ?? {};
  if (!isPlanTier(planTier)) {
    res.status(400).json({ error: 'Invalid subscription plan tier.' });
    return;
  }

  if (typeof upiId === 'string' && upiId.trim() !== '') {
    if (!isValidUpiId(upiId)) {
      res.status(400).json({ error: 'Invalid UPI ID. Please enter a correct UPI ID and try again.' });
      return;
    }
  }

  // Always compute order amount server-side from authoritative pricing config
  const pricing = await fetchAuthoritativePlanPricing(planTier);
  if (!pricing.paymentsEnabled) {
    res.status(403).json({ error: 'Online checkout is temporarily paused by the administrator.' });
    return;
  }

  const amountInr = pricing.amountInr;
  const amountPaise = Math.round(amountInr) * 100;
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    res.status(400).json({ error: 'Selected plan amount must be at least ₹1.' });
    return;
  }
  try {
    const basicAuth = Buffer.from(`${gw.keyId}:${gw.keySecret}`).toString('base64');
    const safeUid = (req.user?.uid || 'user').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'user';
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `rw_${safeUid}_${Date.now()}`,
        notes: {
          uid: req.user?.uid || '',
          planTier,
          planName: pricing.planName,
          amountInr: String(amountInr),
          gatewayMode: gw.mode,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });
    const orderData = (await rzpRes.json().catch(() => ({}))) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string; code?: string };
    };
    if (!rzpRes.ok || !orderData.id) {
      const hint =
        rzpRes.status === 401
          ? 'Razorpay authentication failed. Please verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET match the same Test/Live mode.'
          : orderData.error?.description || 'Failed to create Razorpay order. Please check gateway keys.';
      res.status(rzpRes.status === 401 ? 503 : 502).json({ error: hint });
      return;
    }

    if (createdOrders.size > 2000) {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      for (const [k, v] of createdOrders) {
        if (v.createdAt < cutoff) createdOrders.delete(k);
      }
      if (createdOrders.size > 2000) {
        const oldestKey = createdOrders.keys().next().value;
        if (oldestKey) createdOrders.delete(oldestKey);
      }
    }
    createdOrders.set(orderData.id, {
      uid: req.user?.uid || '',
      planTier,
      planName: pricing.planName,
      amountInr: Math.round((orderData.amount || amountPaise) / 100),
      durationDays: pricing.durationDays,
      createdAt: Date.now(),
    });

    res.json({
      orderId: orderData.id,
      amount: orderData.amount || amountPaise,
      amountInr,
      currency: orderData.currency || 'INR',
      planTier,
      planName: pricing.planName,
      gatewayMode: gw.mode,
      keyId: gw.keyId,
    });
  } catch (err) {
    console.error('Razorpay create-order error:', err instanceof Error ? err.message : String(err));
    res.status(502).json({ error: 'Unable to reach Razorpay servers right now. Please try again.' });
  }
});

app.post('/api/billing/verify-payment', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const gw = getRazorpayConfig();
  if (!gw.configured || !gw.keyId || !gw.keySecret) {
    res.status(503).json({ error: 'Razorpay payment gateway is not configured on the server.' });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planTier } = req.body ?? {};
  if (
    typeof razorpay_order_id !== 'string' ||
    !razorpay_order_id.trim() ||
    typeof razorpay_payment_id !== 'string' ||
    !razorpay_payment_id.trim() ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_signature.trim() ||
    !isPlanTier(planTier)
  ) {
    res.status(400).json({ error: 'Missing payment verification details.' });
    return;
  }

  const orderId = razorpay_order_id.trim();
  const paymentId = razorpay_payment_id.trim();
  if (!/^order_[a-zA-Z0-9]+$/.test(orderId) || !/^pay_[a-zA-Z0-9]+$/.test(paymentId)) {
    res.status(400).json({ error: 'Invalid Razorpay order or payment ID format.' });
    return;
  }

  const expected = crypto
    .createHmac('sha256', gw.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(razorpay_signature.trim(), 'utf8');
  const valid =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!valid) {
    res.status(400).json({ error: 'Payment signature verification failed.' });
    return;
  }

  // Prevent duplicate verification of the same payment ID
  const existingProcessed = processedPaymentIds.get(paymentId);
  if (existingProcessed) {
    if (existingProcessed.uid !== req.user?.uid) {
      res.status(403).json({ error: 'This payment has already been claimed by another account.' });
      return;
    }
    res.json({
      verified: true,
      alreadyProcessed: true,
      orderId: existingProcessed.orderId,
      paymentId,
      planTier: existingProcessed.planTier,
      planName: existingProcessed.planName,
      amountInr: existingProcessed.amountInr,
      expiresAt: existingProcessed.expiresAt,
      status: existingProcessed.status,
      webhookConfirmed: existingProcessed.webhookConfirmed,
      gatewayMode: gw.mode,
    });
    return;
  }

  // Confirm order ownership, planTier, and payment capture/auth status directly with Razorpay
  try {
    const basicAuth = Buffer.from(`${gw.keyId}:${gw.keySecret}`).toString('base64');
    const [orderRes, paymentRes] = await Promise.all([
      fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `Basic ${basicAuth}` },
        signal: AbortSignal.timeout(10000),
      }),
      fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Basic ${basicAuth}` },
        signal: AbortSignal.timeout(10000),
      }),
    ]);

    if (!orderRes.ok || !paymentRes.ok) {
      const statusPair = `${orderRes.status}/${paymentRes.status}`;
      const errorMsg =
        orderRes.status === 401 || paymentRes.status === 401
          ? 'Razorpay authentication failed (401). Check that RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET belong to the same Test or Live mode.'
          : orderRes.status === 404 || paymentRes.status === 404
          ? 'Order or payment was not found in the active Razorpay mode (404). Make sure the server uses the same Test/Live keys used during checkout.'
          : `Signature matched, but Razorpay confirmation failed (HTTP ${statusPair}). Please contact support with your Payment ID.`;
      res.status(orderRes.status === 401 || paymentRes.status === 401 ? 503 : 502).json({
        error: errorMsg,
      });
      return;
    }

    const orderInfo = (await orderRes.json()) as {
      amount?: number;
      currency?: string;
      notes?: { uid?: string; planTier?: string; gatewayMode?: string };
    };
    const paymentInfo = (await paymentRes.json()) as {
      order_id?: string;
      amount?: number;
      currency?: string;
      status?: string;
    };

    if (orderInfo.notes?.gatewayMode && orderInfo.notes.gatewayMode !== gw.mode) {
      res.status(400).json({
        error: `Mode mismatch: order was created in ${orderInfo.notes.gatewayMode} mode but verified in ${gw.mode} mode.`,
      });
      return;
    }
    if (orderInfo.notes?.uid !== req.user?.uid) {
      res.status(403).json({ error: 'This payment order does not belong to your account.' });
      return;
    }
    if (orderInfo.notes?.planTier !== planTier) {
      res.status(400).json({ error: 'Selected plan tier does not match the paid order.' });
      return;
    }
    if (paymentInfo.order_id !== orderId) {
      res.status(400).json({ error: 'Payment ID does not match the provided order ID.' });
      return;
    }
    if (paymentInfo.currency !== 'INR' || orderInfo.currency !== 'INR') {
      res.status(400).json({ error: 'Invalid payment currency. Only INR is supported.' });
      return;
    }
    if (paymentInfo.status !== 'captured' && paymentInfo.status !== 'authorized') {
      res.status(400).json({
        error: `Payment is not completed yet (status: ${paymentInfo.status || 'unknown'}).`,
      });
      return;
    }

    const planMeta = PLAN_META[planTier];
    const cachedOrder = createdOrders.get(orderId);
    const useCached =
      cachedOrder &&
      cachedOrder.uid === req.user?.uid &&
      cachedOrder.planTier === planTier &&
      Number.isFinite(cachedOrder.amountInr) &&
      cachedOrder.amountInr > 0;
    const expectedAmountInr = useCached
      ? cachedOrder.amountInr
      : (await fetchAuthoritativePlanPricing(planTier)).amountInr;
    const expectedAmountPaise = Math.round(expectedAmountInr) * 100;
    const paidAmountPaise = Number(paymentInfo.amount ?? 0);
    const orderAmountPaise = Number(orderInfo.amount ?? 0);
    if (
      !Number.isFinite(orderAmountPaise) ||
      !Number.isFinite(paidAmountPaise) ||
      paidAmountPaise !== orderAmountPaise ||
      orderAmountPaise !== expectedAmountPaise
    ) {
      res.status(400).json({
        error: `Verified payment amount (₹${Math.round(paidAmountPaise / 100)}) does not match the expected plan price (₹${Math.round(expectedAmountInr)}).`,
      });
      return;
    }

    const verifiedAmountInr = Math.round(paidAmountPaise / 100);
    const expiresAt = new Date(Date.now() + planMeta.durationDays * 24 * 60 * 60 * 1000).toISOString();

    if (processedPaymentIds.size > 5000) {
      const oldestKey = processedPaymentIds.keys().next().value;
      if (oldestKey) processedPaymentIds.delete(oldestKey);
    }
    const existingWebhookConfirmed = Boolean(
      processedPaymentIds.get(paymentId)?.webhookConfirmed
    );
    processedPaymentIds.set(paymentId, {
      orderId,
      planTier,
      planName: planMeta.name,
      amountInr: verifiedAmountInr,
      expiresAt,
      uid: req.user?.uid || '',
      status: paymentInfo.status,
      webhookConfirmed: existingWebhookConfirmed,
    });
    if (orderIdToPaymentId.size > 5000) {
      const oldestOrderKey = orderIdToPaymentId.keys().next().value;
      if (oldestOrderKey) orderIdToPaymentId.delete(oldestOrderKey);
    }
    orderIdToPaymentId.set(orderId, paymentId);

    res.json({
      verified: true,
      alreadyProcessed: false,
      orderId,
      paymentId,
      planTier,
      planName: planMeta.name,
      amountInr: verifiedAmountInr,
      expiresAt,
      status: paymentInfo.status,
      webhookConfirmed: existingWebhookConfirmed,
      gatewayMode: gw.mode,
    });
  } catch (err) {
    console.error('Razorpay verify-payment lookup error:', err instanceof Error ? err.message : String(err));
    res.status(502).json({
      error: 'Unable to confirm payment status with Razorpay right now. Please contact support with your Payment ID.',
    });
  }
});

app.get('/api/billing/order-status/:orderId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const orderId = String(req.params.orderId || '').trim();
  if (!/^order_[a-zA-Z0-9]+$/.test(orderId)) {
    res.status(400).json({ error: 'Invalid order ID format.' });
    return;
  }

  const cachedOrder = createdOrders.get(orderId);
  if (cachedOrder && cachedOrder.uid !== req.user?.uid) {
    res.status(403).json({ error: 'This order does not belong to your account.' });
    return;
  }

  const mappedPaymentId = orderIdToPaymentId.get(orderId);
  if (mappedPaymentId) {
    const rec = processedPaymentIds.get(mappedPaymentId);
    if (rec) {
      if (rec.uid !== req.user?.uid) {
        res.status(403).json({ error: 'This order does not belong to your account.' });
        return;
      }
      res.json({
        orderId,
        paymentId: mappedPaymentId,
        status: rec.status,
        verified: true,
        webhookConfirmed: rec.webhookConfirmed,
        planTier: rec.planTier,
        planName: rec.planName,
        amountInr: rec.amountInr,
        expiresAt: rec.expiresAt,
      });
      return;
    }
  }

  const failedInfo = failedOrderReasons.get(orderId);
  if (failedInfo && (!failedInfo.uid || failedInfo.uid === req.user?.uid)) {
    res.json({
      orderId,
      status: 'failed',
      verified: false,
      webhookConfirmed: false,
      reason: failedInfo.reason,
    });
    return;
  }

  const gw = getRazorpayConfig();
  if (!gw.configured || !gw.keyId || !gw.keySecret) {
    res.json({ orderId, status: 'pending', verified: false, webhookConfirmed: false });
    return;
  }

  try {
    const basicAuth = Buffer.from(`${gw.keyId}:${gw.keySecret}`).toString('base64');
    const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Basic ${basicAuth}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!orderRes.ok) {
      res.json({ orderId, status: 'pending', verified: false, webhookConfirmed: false });
      return;
    }
    const orderInfo = (await orderRes.json()) as {
      status?: string;
      amount?: number;
      notes?: { uid?: string; planTier?: string };
    };
    if (orderInfo.notes?.uid !== req.user?.uid) {
      res.status(403).json({ error: 'This order does not belong to your account.' });
      return;
    }
    const planTier = orderInfo.notes?.planTier;
    const isPaid = orderInfo.status === 'paid';
    res.json({
      orderId,
      status: isPaid ? 'captured' : 'pending',
      verified: isPaid,
      webhookConfirmed: false,
      planTier: isPlanTier(planTier) ? planTier : undefined,
      planName: isPlanTier(planTier) ? PLAN_META[planTier].name : undefined,
      amountInr: typeof orderInfo.amount === 'number' ? Math.round(orderInfo.amount / 100) : undefined,
    });
  } catch {
    res.json({ orderId, status: 'pending', verified: false, webhookConfirmed: false });
  }
});

app.post('/api/billing/webhook', async (req: RawBodyRequest, res: Response) => {
  const gw = getRazorpayConfig();
  if (!gw.webhookConfigured || !gw.webhookSecret) {
    res.status(503).json({ error: 'Razorpay webhook secret is not configured on this server.' });
    return;
  }

  const signature = String(req.headers['x-razorpay-signature'] || '').trim();
  if (!signature || !req.rawBody || req.rawBody.length === 0) {
    res.status(400).json({ error: 'Missing webhook signature or raw request body.' });
    return;
  }

  const expected = crypto
    .createHmac('sha256', gw.webhookSecret)
    .update(req.rawBody)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');
  const validSig =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!validSig) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const eventType = String(req.body?.event || '');
  const paymentEntity = req.body?.payload?.payment?.entity;
  const orderEntity = req.body?.payload?.order?.entity;

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentId = String(paymentEntity?.id || '').trim();
      const orderId = String(paymentEntity?.order_id || orderEntity?.id || '').trim();
      const currency = String(paymentEntity?.currency || orderEntity?.currency || '').toUpperCase();
      const notes = paymentEntity?.notes || orderEntity?.notes || {};
      const uid = String(notes.uid || '').trim();
      const planTier = notes.planTier;
      const amountPaise = Number(
        paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount ?? 0
      );
      const isPaidStatus =
        eventType === 'order.paid'
          ? !orderEntity?.status || orderEntity.status === 'paid'
          : paymentEntity?.status === 'captured';

      if (
        isPaidStatus &&
        uid &&
        /^order_[a-zA-Z0-9]+$/.test(orderId) &&
        (!paymentId || /^pay_[a-zA-Z0-9]+$/.test(paymentId)) &&
        currency === 'INR' &&
        isPlanTier(planTier) &&
        Number.isFinite(amountPaise) &&
        amountPaise >= 100
      ) {
        const cachedOrder = createdOrders.get(orderId);
        const expectedAmountInr =
          cachedOrder && cachedOrder.uid === uid && cachedOrder.planTier === planTier
            ? cachedOrder.amountInr
            : (await fetchAuthoritativePlanPricing(planTier)).amountInr;
        const expectedAmountPaise = Math.round(expectedAmountInr) * 100;

        if (amountPaise === expectedAmountPaise && paymentId) {
          const planMeta = PLAN_META[planTier];
          const expiresAt = new Date(Date.now() + planMeta.durationDays * 24 * 60 * 60 * 1000).toISOString();
          if (processedPaymentIds.size > 5000) {
            const oldestKey = processedPaymentIds.keys().next().value;
            if (oldestKey) processedPaymentIds.delete(oldestKey);
          }
          const existingRec = processedPaymentIds.get(paymentId);
          processedPaymentIds.set(paymentId, {
            orderId,
            planTier,
            planName: planMeta.name,
            amountInr: Math.round(amountPaise / 100),
            expiresAt: existingRec?.expiresAt || expiresAt,
            uid,
            status: 'captured',
            webhookConfirmed: true,
          });
          if (orderIdToPaymentId.size > 5000) {
            const oldestOrderKey = orderIdToPaymentId.keys().next().value;
            if (oldestOrderKey) orderIdToPaymentId.delete(oldestOrderKey);
          }
          orderIdToPaymentId.set(orderId, paymentId);
        }
      }
    } else if (eventType === 'payment.failed') {
      const orderId = String(paymentEntity?.order_id || '').trim();
      const notes = paymentEntity?.notes || {};
      const uid = typeof notes.uid === 'string' ? notes.uid.trim() : undefined;
      const reason = String(paymentEntity?.error_description || 'Payment Failed. Please try again.').slice(0, 240);
      if (/^order_[a-zA-Z0-9]+$/.test(orderId) && !orderIdToPaymentId.has(orderId)) {
        if (failedOrderReasons.size > 2000) {
          const oldestFail = failedOrderReasons.keys().next().value;
          if (oldestFail) failedOrderReasons.delete(oldestFail);
        }
        failedOrderReasons.set(orderId, { uid, reason, updatedAt: Date.now() });
      }
    }
    res.status(200).json({ ok: true, received: eventType || 'unknown' });
  } catch (err) {
    console.error('Razorpay webhook error:', err instanceof Error ? err.message : String(err));
    res.status(500).json({ ok: false });
  }
});

app.post('/api/contact', (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkContactRateLimit(ip)) {
    res.status(429).json({ error: 'Too many contact requests. Please try again in a few minutes.' });
    return;
  }

  const { name, email, subject = 'General Inquiry', message } = req.body ?? {};
  if (
    !name ||
    typeof name !== 'string' ||
    name.trim().length < 2 ||
    !email ||
    typeof email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    !message ||
    typeof message !== 'string' ||
    message.trim().length < 5
  ) {
    res.status(400).json({ error: 'Please provide a valid name, email address, and message.' });
    return;
  }

  const ticketId = `RW-${Date.now().toString(36).toUpperCase()}`;
  contactSubmissions.unshift({
    id: ticketId,
    name: name.trim().slice(0, 120),
    email: email.trim().slice(0, 200),
    subject: String(subject).trim().slice(0, 120),
    message: message.trim().slice(0, 2000),
    createdAt: new Date().toISOString(),
  });
  if (contactSubmissions.length > 50) {
    contactSubmissions.length = 50;
  }
  saveCachedContacts(contactSubmissions);

  res.status(201).json({ ok: true, ticketId });
});

app.get('/api/admin/server-telemetry', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const endpointStats = Array.from(serverTelemetry.endpoints.entries()).map(([endpoint, stat]) => ({
    endpoint,
    calls: stat.calls,
    errors: stat.errors,
    avgLatencyMs: stat.calls > 0 ? Math.round(stat.totalLatencyMs / stat.calls) : 0,
  }));
  const gw = getRazorpayConfig();

  res.json({
    startedAt: serverTelemetry.startedAt,
    aiConfigured: Boolean(getGeminiClient()),
    gatewayConfigured: gw.configured,
    gatewayMode: gw.mode,
    webhookConfigured: gw.webhookConfigured,
    endpointStats,
    recentContacts: contactSubmissions.slice(0, 20),
  });
});

app.post('/api/export/history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { conversations = [], savedReplies = [] } = req.body ?? {};
  if (!Array.isArray(conversations) || !Array.isArray(savedReplies)) {
    res.status(400).json({ error: 'Invalid export payload.' });
    return;
  }

  const safeText = (v: unknown, max = 2000) =>
    String(v ?? '')
      .replace(/\r/g, '')
      .slice(0, max);

  const lines: string[] = [
    '# ReplyWala — Personal Export',
    `Exported for: ${safeText(req.user?.email || 'User', 120)}`,
    `Generated at: ${new Date().toISOString()}`,
    '',
    '## Saved Replies',
    '',
  ];

  if (savedReplies.length === 0) {
    lines.push('_No saved replies yet._', '');
  } else {
    for (const item of savedReplies.slice(0, 100)) {
      lines.push(
        `- **[${safeText(item.category, 40)} · ${safeText(item.language, 20)}]** ${safeText(item.replyText, 1200)}`
      );
      if (item.contextSnippet) {
        lines.push(`  - Context: ${safeText(item.contextSnippet, 250)}`);
      }
    }
    lines.push('');
  }

  lines.push('## Conversation History', '');
  if (conversations.length === 0) {
    lines.push('_No conversation history yet._', '');
  } else {
    for (const conv of conversations.slice(0, 100)) {
      lines.push(`### ${safeText(conv.situation, 100)} (${safeText(conv.language, 20)})`);
      lines.push(`Input: ${safeText(conv.inputText, 1500)}`);
      if (conv.summary) {
        lines.push(`Summary: ${safeText(conv.summary, 600)}`);
      }
      lines.push('');
    }
  }

  const markdown = lines.join('\n');
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="replywala-export.md"');
  res.send(markdown);
});

app.post('/api/ai/generate-replies', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  if (!ai) {
    recordEndpointMetric('generate-replies', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const {
    conversationText,
    lastSender = 'Them',
    situation = 'Casual Chat',
    toneFocus = 'Balanced',
    language: rawLanguage,
    platformVibe = 'WhatsApp Chat',
    replyLength = 'Natural',
    emojiStyle = 'Light',
    voiceStyle = 'Chill & Casual',
    personProfile,
    refineInstruction,
    existingReplies,
    speedMode = 'full',
    coachMode = false,
    relationshipType = '',
    selectedMood = '',
  } = req.body ?? {};
  const isFastMode = speedMode === 'fast';
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);

  if (!conversationText || typeof conversationText !== 'string' || conversationText.trim().length < 2) {
    res.status(400).json({ error: 'Please enter or paste a conversation message first.' });
    return;
  }

  if (conversationText.length > 4000) {
    res.status(400).json({ error: 'Conversation text must be under 4000 characters.' });
    return;
  }

  if (coachMode === true) {
    const cleanRel = String(relationshipType || situation || 'Crush').slice(0, 60);
    const cleanMood = String(selectedMood || toneFocus || 'Balanced').slice(0, 60);
    const coachPrompt = `
You are an expert Indian dating, relationship, and friendship communication coach. Read the chat context/incoming message and generate 4 natural, human-like replies that sound like a real Indian young adult texting on WhatsApp or Instagram.

CRITICAL RULES (STRICTLY FOLLOW):
1. Language & Tone: Match the user's input language FIRST. If the input message is in English, reply in casual Indian English. If the input message is in Hindi or Hinglish, reply in natural everyday Hinglish using Roman script (e.g., "Yaar", "Acha suno", "Gussa mat ho", "Kya scene hai") unless the user selected a non-Latin regional language (${String(language)}). Selected preference hint: ${getLanguageRule(String(language))}. NEVER use robotic, textbook Hindi or overly formal English.
2. No Cringe or AI Clichés: Never use cheesy Bollywood dialogues, robotic words like "delve", "apologize sincerely", or overly long paragraphs. Keep texts short, crisp, and realistic (1 to 3 sentences max per reply).
3. Emotional Intelligence: Quietly detect the possible hidden emotion (anger, dry texting, flirting, sadness, or friendly banter) before crafting the replies, without claiming certainty or diagnosing.
4. Emoji Usage: Use minimal, natural emojis (like 🥺, 😂, ❤️, 🙈, 👀) only where a real person would use them. Do not spam emojis.
5. Respect & Ethics: No manipulation, pressure, jealousy games, or fake promises. Match the bond appropriately (keep friend/family/colleague replies respectful and non-flirty).

USER INPUT DETAILS:
• Relationship Type: ${cleanRel}
• Goal / Mood: ${cleanMood}
• Received Message / Situation: """${conversationText.trim().slice(0, 1500)}"""

Return ONLY JSON matching the schema with EXACTLY these 4 distinct reply options (no extra intro/outro text inside the replies):
- sweetCaring: Sweet & Caring (warm, empathetic, or heart-melting reply)
- playfulFunny: Playful & Funny (witty, teasing, or humorous reply to lighten the mood)
- smoothFlirty: Smooth & Flirty / Confident (confident, charming, or smooth reply — dignified if non-romantic bond)
- shortDirect: Short & Direct (casual, low-effort 1-line reply that keeps the conversation going)
- hiddenEmotion: 1 very short honest phrase (3–6 words) noting the likely vibe/emotion.
`.trim();

    try {
      const coachResponse = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: FAST_AI_MODEL,
          contents: coachPrompt,
          config: {
            ...getFastConfig({
              type: Type.OBJECT,
              properties: {
                hiddenEmotion: { type: Type.STRING },
                sweetCaring: { type: Type.STRING },
                playfulFunny: { type: Type.STRING },
                smoothFlirty: { type: Type.STRING },
                shortDirect: { type: Type.STRING },
              },
              required: ['hiddenEmotion', 'sweetCaring', 'playfulFunny', 'smoothFlirty', 'shortDirect'],
            }),
            maxOutputTokens: 420,
          },
        })
      );
      const parsed = parseGeminiJson<Record<string, unknown>>(coachResponse.text);
      const generationMs = Date.now() - started;
      recordEndpointMetric('generate-replies', generationMs, false);
      res.json({
        configured: true,
        coachMode: true,
        generationMs,
        hiddenEmotion: typeof parsed.hiddenEmotion === 'string' ? parsed.hiddenEmotion : '',
        sweetCaring: typeof parsed.sweetCaring === 'string' ? parsed.sweetCaring : '',
        playfulFunny: typeof parsed.playfulFunny === 'string' ? parsed.playfulFunny : '',
        smoothFlirty: typeof parsed.smoothFlirty === 'string' ? parsed.smoothFlirty : '',
        shortDirect: typeof parsed.shortDirect === 'string' ? parsed.shortDirect : '',
      });
      return;
    } catch (err) {
      recordEndpointMetric('generate-replies', Date.now() - started, true);
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }
  }

  const personBlock =
    personProfile && typeof personProfile === 'object'
      ? `
Saved Person Playbook (adapt strictly to this individual):
- Name/Label: ${String(personProfile.name || 'Contact').slice(0, 60)}
- Bond: ${String(personProfile.bond || situation).slice(0, 60)}
- Their Texting Style: ${String(personProfile.textingStyle || 'Balanced').slice(0, 80)}
- Your Goal With Them: ${String(personProfile.goal || 'Natural connection').slice(0, 120)}
${personProfile.notes ? `- Extra Context: ${String(personProfile.notes).slice(0, 300)}` : ''}`
      : '';

  const lengthRule =
    replyLength === 'Crisp'
      ? 'Keep EVERY reply ultra-short (1 short natural texting line, 4-12 words max, like a real WhatsApp text).'
      : replyLength === 'Expressive'
      ? 'Allow 2-3 natural, warm sentences with genuine depth, while still sounding like a human text (never an email).'
      : 'Keep EVERY reply crisp and natural (1-2 short texting lines, matching real WhatsApp/Instagram rhythm).';

  const emojiRule =
    emojiStyle === 'None'
      ? 'Use ZERO emojis inside the 5 reply texts.'
      : emojiStyle === 'Expressive'
      ? 'Use 1-2 natural expressive emojis where humans actually use them.'
      : 'Use at most 1 subtle, natural emoji per reply (or none if Mature / Smart & Confident sounds sharper clean).';

  const prompt = `
Conversation context:
"""
${conversationText.trim()}
"""

Platform / Context: ${String(platformVibe).slice(0, 80)}
Last message sent by: ${String(lastSender).slice(0, 40)}
Relationship situation: ${String(situation).slice(0, 120)}
User's preferred tone emphasis: ${String(toneFocus).slice(0, 60)}
User's texting voice: ${String(voiceStyle).slice(0, 60)}
${personBlock}
Language requirement (CRITICAL — apply to all 5 reply texts, nextMoveIf follow-up messages, avoidSaying example, AND write all analysis/A-F sections/clarificationQuestion/supportNote/timingAdvice/whenToUse/contextSummary naturally in ${String(language)}): ${getLanguageRule(String(language))}
Length rule: ${lengthRule}
Emoji rule: ${emojiRule}
${refineInstruction ? `Refinement request from user: ${String(refineInstruction).slice(0, 200)}` : ''}
${existingReplies ? `Previous replies to improve/vary upon: ${JSON.stringify(existingReplies).slice(0, 1400)}` : ''}

CRITICAL ANTI-ROBOTIC & URBAN INDIA (17-40) TEXTING RULES:
- NEVER write stiff corporate/ChatGPT clichés like "I understand how you feel", "Let me know whenever you are free", "Feel free to reach out", "I appreciate your honesty", or robotic therapy-speak.
- Use the "Share + Hook" rhythm: instead of boring CBI-interview questions ("Kahan rehte ho?", "Kya khaaya?"), add a quick relatable detail, playful observation, or conversational hook they actually enjoy replying to.
- For Instagram Story / DM openers: focus on a vibe or background detail (food, coffee, pet, music, sunset) rather than generic "Looking nice".
- For dry replies ("Hmm", "Ok") or seen-zones: never whine ("Why no reply?"). Use lighthearted pattern-interrupt banter or calm dignity.
- For couple fights / misunderstandings: drop defensive ego ("I said sorry, what else?") and give accountable warmth or a gentle shift to a calm call.
- Respect self-respect, zero desperation, zero manipulation/pressure/fake promises across all 5 tones, suited for real city Indians aged 17-40 on WhatsApp, Instagram, Bumble, and Hinge.
- Clearly distinguish observable FACTS from POSSIBILITIES. Never make psychological diagnoses or claim to know someone's hidden feelings.
- Do NOT force verbose essays when the chat is short or simple — keep A-F fields crisp and directly useful.
- If essential context is genuinely missing (e.g., unclear who is at fault, missing recent context, ambiguous bond), ask ONE short helpful clarificationQuestion. Otherwise return "".
- If the user sounds sad, hurt, heartbroken, anxious, or emotionally distressed, provide a warm, non-judgmental supportNote (and gently mention talking to a trusted person or professional if it sounds like serious mental health distress). Otherwise return "".

Generate:
1. whatIsHappening: Section A — 1 crisp factual sentence stating what is visibly happening in this message/situation.
2. whatItMightMean: Section B — 1-2 crisp sentences clearly separating observable facts from realistic possibilities (never mind-reading or diagnosing).
3. whatToDo: Section C — 1 crisp practical action step (communication tip, pacing, or healthy boundary) before/after replying.
4. bestReplyKey: Strictly one of "romantic", "funny", "emotional", "mature", "smart" — Section D best pick for THIS situation.
5. bestReplyReason: 1 short line explaining why that bestReplyKey fits this exact moment.
6. clarificationQuestion: Optional 1 short clarification question ONLY if essential context is missing; otherwise "".
7. supportNote: Optional brief warm empathetic note (plus gentle professional-help suggestion only for serious distress); otherwise "".
8. psychologyRead:
   - emotionalState: Concise 4-8 word read of possible emotional signals.
   - confidenceLevel: Short honest label (e.g., "Moderate confidence — short replies can mean busy or low energy").
   - hiddenSubtext: 1-2 crisp sentences explaining known facts vs uncertain possibilities (never mind-reading).
   - replyStrategy: 1 crisp sentence explaining the smartest, most respectful move right now.
9. timingAdvice:
   - waitTime: Concrete timing label (e.g., "Reply in 15-30 mins", "Reply right away", "Give it 2-3 hours", "Wait until evening").
   - reason: 1 crisp sentence on why this pacing protects calm confidence without playing games.
10. avoidSaying: Section F — 1 concrete example of the worst mistake/trap message or move to avoid right now.
11. romanticReply: 1. Romantic — warm, affectionate, natural, magnetic (no cringe poetry).
12. funnyReply: 2. Funny — playful, witty, tension-breaking banter (never rude).
13. emotionalReply: 3. Emotional — sincere, grounding, empathetic without being needy.
14. matureReply: 4. Mature & Respectful — calm, balanced, accountable, ego-free, boundary-respecting.
15. smartReply: 5. Smart & Confident — crisp, composed, self-respecting, high-value.
16. whenToUse: Short 1-line explanation of when each of the 5 replies works best:
   - romantic, funny, emotional, mature, smart.
17. emojiRecommendation:
   - emojis: 2-3 fitting emojis matching conversation mood and relationship type.
   - reason: Brief 1-line explanation without overloading.
18. nextMoveIf: 2 realistic branching follow-up cards (possibilities, never guarantees):
   - Card 1: If they reply warmly / open up -> reactionHint + readyFollowUp.
   - Card 2: If they reply dry ('Hmm / Okay') or take long -> reactionHint + readyFollowUp.
19. contextSummary: Brief 1-sentence vibe & direction summary.
`;

  try {
    if (isFastMode) {
      const fastPrompt = `
Chat: """${conversationText.trim().slice(0, 1500)}"""
Platform: ${String(platformVibe).slice(0, 40)} | Last sender: ${String(lastSender).slice(0, 20)} | Situation: ${String(situation).slice(0, 60)} | Tone focus: ${String(toneFocus).slice(0, 30)}
${personBlock ? `Contact: ${String(personProfile.name || '').slice(0, 40)} (${String(personProfile.bond || '').slice(0, 30)}), style: ${String(personProfile.textingStyle || '').slice(0, 40)}` : ''}
Language (all fields): ${getLanguageRule(String(language))}
Emoji: ${emojiRule}
${refineInstruction ? `Refine: ${String(refineInstruction).slice(0, 120)}` : ''}
FAST MODE RULES: Generate 5 ultra-natural, human, copy-ready urban Indian replies (1 short texting line each, zero robotic clichés, zero manipulation, zero fake promises). Keep whatIsHappening, bestReplyReason, and avoidSaying to 1 short crisp line max.
`.trim();

      const fastResponse = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: FAST_AI_MODEL,
          contents: fastPrompt,
          config: {
            ...getFastConfig({
              type: Type.OBJECT,
              properties: {
                whatIsHappening: { type: Type.STRING },
                bestReplyKey: { type: Type.STRING },
                bestReplyReason: { type: Type.STRING },
                avoidSaying: { type: Type.STRING },
                romanticReply: { type: Type.STRING },
                funnyReply: { type: Type.STRING },
                emotionalReply: { type: Type.STRING },
                matureReply: { type: Type.STRING },
                smartReply: { type: Type.STRING },
              },
              required: [
                'whatIsHappening',
                'bestReplyKey',
                'bestReplyReason',
                'avoidSaying',
                'romanticReply',
                'funnyReply',
                'emotionalReply',
                'matureReply',
                'smartReply',
              ],
            }),
            maxOutputTokens: 480,
          },
        })
      );

      const fastParsed = parseGeminiJson<Record<string, unknown>>(fastResponse.text);
      const allowedBestKeys = ['romantic', 'funny', 'emotional', 'mature', 'smart'] as const;
      const rawBest = String(fastParsed.bestReplyKey || '').trim().toLowerCase();
      const bestReplyKey = (allowedBestKeys as readonly string[]).includes(rawBest) ? rawBest : 'mature';
      const generationMs = Date.now() - started;

      recordEndpointMetric('generate-replies', generationMs, false);
      res.json({
        configured: true,
        speedMode: 'fast',
        generationMs,
        whatIsHappening: typeof fastParsed.whatIsHappening === 'string' ? fastParsed.whatIsHappening : '',
        bestReplyKey,
        bestReplyReason: typeof fastParsed.bestReplyReason === 'string' ? fastParsed.bestReplyReason : '',
        avoidSaying: typeof fastParsed.avoidSaying === 'string' ? fastParsed.avoidSaying : '',
        romanticReply: typeof fastParsed.romanticReply === 'string' ? fastParsed.romanticReply : '',
        funnyReply: typeof fastParsed.funnyReply === 'string' ? fastParsed.funnyReply : '',
        emotionalReply: typeof fastParsed.emotionalReply === 'string' ? fastParsed.emotionalReply : '',
        matureReply: typeof fastParsed.matureReply === 'string' ? fastParsed.matureReply : '',
        smartReply: typeof fastParsed.smartReply === 'string' ? fastParsed.smartReply : '',
        contextSummary: typeof fastParsed.whatIsHappening === 'string' ? fastParsed.whatIsHappening : '',
        whatItMightMean: '',
        whatToDo: '',
        clarificationQuestion: '',
        supportNote: '',
      });
      return;
    }

    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: prompt,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
            whatIsHappening: { type: Type.STRING },
            whatItMightMean: { type: Type.STRING },
            whatToDo: { type: Type.STRING },
            bestReplyKey: { type: Type.STRING },
            bestReplyReason: { type: Type.STRING },
            clarificationQuestion: { type: Type.STRING },
            supportNote: { type: Type.STRING },
            psychologyRead: {
              type: Type.OBJECT,
              properties: {
                emotionalState: { type: Type.STRING },
                confidenceLevel: { type: Type.STRING },
                hiddenSubtext: { type: Type.STRING },
                replyStrategy: { type: Type.STRING },
              },
              required: ['emotionalState', 'confidenceLevel', 'hiddenSubtext', 'replyStrategy'],
            },
            timingAdvice: {
              type: Type.OBJECT,
              properties: {
                waitTime: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['waitTime', 'reason'],
            },
            avoidSaying: { type: Type.STRING },
            romanticReply: { type: Type.STRING },
            funnyReply: { type: Type.STRING },
            emotionalReply: { type: Type.STRING },
            matureReply: { type: Type.STRING },
            smartReply: { type: Type.STRING },
            whenToUse: {
              type: Type.OBJECT,
              properties: {
                romantic: { type: Type.STRING },
                funny: { type: Type.STRING },
                emotional: { type: Type.STRING },
                mature: { type: Type.STRING },
                smart: { type: Type.STRING },
              },
              required: ['romantic', 'funny', 'emotional', 'mature', 'smart'],
            },
            emojiRecommendation: {
              type: Type.OBJECT,
              properties: {
                emojis: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['emojis', 'reason'],
            },
            nextMoveIf: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  scenario: { type: Type.STRING },
                  reactionHint: { type: Type.STRING },
                  readyFollowUp: { type: Type.STRING },
                },
                required: ['scenario', 'reactionHint', 'readyFollowUp'],
              },
            },
            contextSummary: { type: Type.STRING },
          },
          required: [
            'whatIsHappening',
            'whatItMightMean',
            'whatToDo',
            'bestReplyKey',
            'bestReplyReason',
            'clarificationQuestion',
            'supportNote',
            'psychologyRead',
            'timingAdvice',
            'avoidSaying',
            'romanticReply',
            'funnyReply',
            'emotionalReply',
            'matureReply',
            'smartReply',
            'whenToUse',
            'emojiRecommendation',
            'nextMoveIf',
            'contextSummary',
          ],
        }),
      })
    );

    const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
    const nextMoves = Array.isArray(parsed.nextMoveIf)
      ? parsed.nextMoveIf
          .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
          .map((item) => ({
            scenario: typeof item.scenario === 'string' ? item.scenario : 'Next reply',
            reactionHint: typeof item.reactionHint === 'string' ? item.reactionHint : '',
            readyFollowUp: typeof item.readyFollowUp === 'string' ? item.readyFollowUp : '',
          }))
          .filter((item) => item.readyFollowUp.trim().length > 0)
      : [];

    const allowedBestKeys = ['romantic', 'funny', 'emotional', 'mature', 'smart'] as const;
    const rawBest = String(parsed.bestReplyKey || '').trim().toLowerCase();
    const bestReplyKey = (allowedBestKeys as readonly string[]).includes(rawBest) ? rawBest : 'mature';

    const rawWhen = parsed.whenToUse && typeof parsed.whenToUse === 'object' ? (parsed.whenToUse as Record<string, unknown>) : {};

    const generationMs = Date.now() - started;
    recordEndpointMetric('generate-replies', generationMs, false);
    res.json({
      configured: true,
      speedMode: 'full',
      generationMs,
      ...parsed,
      matureReply: typeof parsed.matureReply === 'string' ? parsed.matureReply : '',
      whatIsHappening: typeof parsed.whatIsHappening === 'string' ? parsed.whatIsHappening : '',
      whatItMightMean: typeof parsed.whatItMightMean === 'string' ? parsed.whatItMightMean : '',
      whatToDo: typeof parsed.whatToDo === 'string' ? parsed.whatToDo : '',
      bestReplyKey,
      bestReplyReason: typeof parsed.bestReplyReason === 'string' ? parsed.bestReplyReason : '',
      clarificationQuestion: typeof parsed.clarificationQuestion === 'string' ? parsed.clarificationQuestion.trim() : '',
      supportNote: typeof parsed.supportNote === 'string' ? parsed.supportNote.trim() : '',
      whenToUse: {
        romantic: typeof rawWhen.romantic === 'string' ? rawWhen.romantic : '',
        funny: typeof rawWhen.funny === 'string' ? rawWhen.funny : '',
        emotional: typeof rawWhen.emotional === 'string' ? rawWhen.emotional : '',
        mature: typeof rawWhen.mature === 'string' ? rawWhen.mature : '',
        smart: typeof rawWhen.smart === 'string' ? rawWhen.smart : '',
      },
      nextMoveIf: nextMoves,
    });
  } catch (err) {
    recordEndpointMetric('generate-replies', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/practice-reply', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  if (!ai) {
    recordEndpointMetric('practice-reply', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const { conversationText, draftReply, language: rawLanguage } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);
  if (!conversationText || typeof conversationText !== 'string' || !draftReply || typeof draftReply !== 'string') {
    res.status(400).json({ error: 'Both conversation context and your draft reply are required.' });
    return;
  }

  const prompt = `
Conversation so far:
"""
${conversationText.trim().slice(0, 3000)}
"""

User's draft reply they are thinking of sending:
"""
${draftReply.trim().slice(0, 1500)}
"""

Language requirement (write coachingFeedback, toneImpression, polishedVersion, AND possibleReactions in ${String(language)}): ${getLanguageRule(String(language))}

Evaluate this draft reply empathetically before the user sends it:
1. toneImpression: How the draft likely comes across (e.g., warm, guarded, slightly rushed, respectful).
2. clarityScore: One concise label ("Clear & Warm", "A Bit Ambiguous", "Might Feel Intense", "Playful & Light").
3. coachingFeedback: 1-2 constructive sentences on strengths or potential friction.
4. polishedVersion: A slightly smoother, natural version in the chosen language (keeping the user's authentic intent).
5. possibleReactions: 2 realistic, non-guaranteed ways the other person might respond (one warm/open, one brief/busy) so the user feels prepared without expecting certainty.
`;

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: prompt,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
            toneImpression: { type: Type.STRING },
            clarityScore: { type: Type.STRING },
            coachingFeedback: { type: Type.STRING },
            polishedVersion: { type: Type.STRING },
            possibleReactions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  scenario: { type: Type.STRING },
                  sampleResponse: { type: Type.STRING },
                },
                required: ['scenario', 'sampleResponse'],
              },
            },
          },
          required: [
            'toneImpression',
            'clarityScore',
            'coachingFeedback',
            'polishedVersion',
            'possibleReactions',
          ],
        }),
      })
    );

    const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
    recordEndpointMetric('practice-reply', Date.now() - started, false);
    res.json({ configured: true, ...parsed });
  } catch (err) {
    recordEndpointMetric('practice-reply', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/mode-reply', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  if (!ai) {
    recordEndpointMetric('mode-reply', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const {
    mode,
    category,
    context = '',
    language: rawLanguage,
    recipient = '',
    vibe = '',
    imageBase64,
    mimeType,
  } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);
  if (!mode || !category) {
    res.status(400).json({ error: 'Mode and category are required.' });
    return;
  }

  const isCompliment = mode === 'compliment';
  let imagePart: { inlineData: { mimeType: string; data: string } } | null = null;
  if (isCompliment && imageBase64 !== undefined && imageBase64 !== null && imageBase64 !== '') {
    if (typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Please upload a valid JPG, JPEG, PNG, or WEBP photo or screenshot.' });
      return;
    }
    const dataUrlMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);
    const cleanedBase64 = (dataUrlMatch ? dataUrlMatch[2] : imageBase64).replace(/\s+/g, '');
    const rawMime = String(dataUrlMatch ? dataUrlMatch[1] : mimeType || '').trim().toLowerCase();
    const allowedMimeMap: Record<string, string> = {
      'image/jpeg': 'image/jpeg',
      'image/jpg': 'image/jpeg',
      'image/png': 'image/png',
      'image/webp': 'image/webp',
    };
    const normalizedMime = allowedMimeMap[rawMime];
    if (!normalizedMime || cleanedBase64.length < 100) {
      res.status(400).json({ error: 'Please upload a valid JPG, JPEG, PNG, or WEBP photo or screenshot.' });
      return;
    }
    if (cleanedBase64.length > 5_200_000) {
      res.status(413).json({ error: 'Image is too large for upload. Please crop or choose a smaller photo/screenshot.' });
      return;
    }
    imagePart = {
      inlineData: {
        mimeType: normalizedMime,
        data: cleanedBase64,
      },
    };
  }

  const safetyRule = isCompliment
    ? 'Write genuine, warm, classy, respectful compliments that make the person feel valued and smile naturally. Match the recipient bond appropriately (keep friend/family/colleague compliments respectful and non-flirty, crush/partner compliments charming yet dignified). Never comment inappropriately on body parts, never be creepy, objectifying, overly dramatic, pushy, or copy-paste cheesy. Do not mention phone numbers, OTPs, or private details if visible in a screenshot.'
    : mode === 'funny'
    ? 'Keep humor warm, playful, and friendly. Never generate abusive, humiliating, demeaning, or harassing comebacks.'
    : 'Keep romantic messages sweet, respectful, sincere, and never pushy or manipulative.';

  const modeLabel = isCompliment
    ? 'Tarif / Compliment Mode (Genuine Appreciation)'
    : mode === 'funny'
    ? 'Funny Mode'
    : 'Romantic Mode';

  const imageInstruction = imagePart
    ? `\nPhoto/Screenshot instruction: Carefully look at the attached photo, IG/WhatsApp story screenshot, or chat screenshot. Notice genuine, tasteful positive details (outfit style/color, smile, expression, setting/aesthetic vibe, caption/text, chat moment, effort, art, cooking, or achievement). Make all 3 compliments specifically reflect what is genuinely visible in the image rather than generic lines. Also fill imageObservation with 1 short friendly line describing the tasteful detail you noticed (in ${String(language)}). Never make creepy or overly personal body comments, and never invent hidden feelings.`
    : '';

  const prompt = `
Mode: ${modeLabel}
Selected category: ${String(category).slice(0, 120)}
${isCompliment && recipient ? `Compliment is for: ${String(recipient).slice(0, 60)}` : ''}
${isCompliment && vibe ? `Preferred compliment style/vibe: ${String(vibe).slice(0, 60)}` : ''}
Optional context from user: ${String(context).slice(0, 1200) || (imagePart ? 'Focus on the attached photo/screenshot and create specific, heartfelt compliments.' : 'None provided — create versatile, natural, heartfelt lines for this moment.')}${imageInstruction}
Language requirement (write suggestions, delivery tips, labels, safetyNote${imagePart ? ', and imageObservation' : ''} in ${String(language)}): ${getLanguageRule(String(language))}
Safety guideline: ${safetyRule}

Generate 3 distinct, natural, human-sounding, ready-to-send ${isCompliment ? 'compliments (tarif lines)' : 'message options'} with short labels and a concise delivery tip for each in ${String(language)}.
`;

  const contents = imagePart
    ? {
        parts: [imagePart, { text: prompt }],
      }
    : prompt;

  const schemaProperties: Record<string, unknown> = {
    suggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          reply: { type: Type.STRING },
          tip: { type: Type.STRING },
        },
        required: ['label', 'reply', 'tip'],
      },
    },
    safetyNote: { type: Type.STRING },
  };
  const requiredFields = ['suggestions', 'safetyNote'];
  if (imagePart) {
    schemaProperties.imageObservation = { type: Type.STRING };
    requiredFields.push('imageObservation');
  }

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: schemaProperties,
          required: requiredFields,
        }),
      })
    );

    const finishReason = String(response.candidates?.[0]?.finishReason || '').toUpperCase();
    if (finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT' || finishReason === 'BLOCKLIST') {
      throw new Error('SAFETY_BLOCKED');
    }

    const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
    recordEndpointMetric('mode-reply', Date.now() - started, false);
    res.json({ configured: true, ...parsed });
  } catch (err) {
    recordEndpointMetric('mode-reply', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/problem-solver', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  if (!ai) {
    recordEndpointMetric('problem-solver', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const { situation, details = '', language: rawLanguage } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);
  if (!situation || typeof situation !== 'string') {
    res.status(400).json({ error: 'Please select a relationship situation.' });
    return;
  }

  const prompt = `
Relationship situation: ${situation.slice(0, 160)}
User's details/context: ${String(details).slice(0, 2000) || 'General guidance for this situation.'}
Language requirement (write ALL explanations, possibilities, whatToAvoid, recommendedApproach, messageSuggestions, healthyNextStep, AND disclaimer naturally in ${String(language)}): ${getLanguageRule(String(language))}

Strictly follow these ethics:
- Never guarantee that a message will make someone reply, return, or fall in love.
- Never claim to know the other person's exact thoughts or feelings. Frame explanations as possibilities, not facts.
- Never encourage manipulation, silent treatment, jealousy games, guilt-tripping, stalking, or emotional pressure.

Provide:
1. contextUnderstanding: Empathetic summary of what the user is navigating.
2. possibleExplanations: 3 realistic, non-judgmental possibilities (clearly framed as possibilities).
3. whatToAvoid: 3 unhelpful or pressuring reactions to avoid saying/doing.
4. recommendedApproach: Healthy, respectful communication strategy.
5. messageSuggestions: 3 personalized, dignified, respectful message suggestions in the chosen language.
6. healthyNextStep: 1 grounded, self-respecting next step for the user's peace of mind.
7. disclaimer: Brief reminder that outcomes depend on both people and AI offers possibilities, not guarantees.
`;

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: prompt,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
            contextUnderstanding: { type: Type.STRING },
            possibleExplanations: { type: Type.ARRAY, items: { type: Type.STRING } },
            whatToAvoid: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedApproach: { type: Type.STRING },
            messageSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            healthyNextStep: { type: Type.STRING },
            disclaimer: { type: Type.STRING },
          },
          required: [
            'contextUnderstanding',
            'possibleExplanations',
            'whatToAvoid',
            'recommendedApproach',
            'messageSuggestions',
            'healthyNextStep',
            'disclaimer',
          ],
        }),
      })
    );

    const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
    recordEndpointMetric('problem-solver', Date.now() - started, false);
    res.json({ configured: true, ...parsed });
  } catch (err) {
    recordEndpointMetric('problem-solver', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/psychology', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  if (!ai) {
    recordEndpointMetric('psychology', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const { conversationText, language: rawLanguage, followUpQuestion = '', previousSummary = '' } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);
  if (!conversationText || typeof conversationText !== 'string' || conversationText.trim().length < 3) {
    res.status(400).json({ error: 'Please paste a chat or describe your situation first.' });
    return;
  }

  const prompt = `
User input (could be a pasted chat thread OR the user directly explaining a relationship/communication situation in their own words):
"""
${conversationText.trim().slice(0, 4000)}
"""
${followUpQuestion ? `Follow-up question from user: "${String(followUpQuestion).trim().slice(0, 800)}"` : ''}
${previousSummary ? `Previous guidance summary: "${String(previousSummary).trim().slice(0, 800)}"` : ''}

Language requirement (write ALL fields — directGuidance, messageTone, conversationContext, emotionalLanguage, communicationPatterns, possibleMisunderstandings, suggestedNextSteps, readyToSendReplies, AND interpretationsDisclaimer — naturally in ${String(language)}): ${getLanguageRule(String(language))}
Address the user directly as "you" / "aap" / equivalent respectful second-person in ${String(language)} — NEVER refer to them clinically in the third person as "The user". Keep overallVibe strictly one of the exact English enum tokens: "Friendly", "Romantic", "Tense", "Uncertain", "Warm".

CRITICAL RULES:
- Whether the user pasted a chat OR spoke to you directly about a problem (e.g. a friend or partner ignoring them for a week), give them genuine, empathetic, practical psychology-based help and solutions.
- AI CANNOT read minds or diagnose someone's psychology. Clearly frame reasons for the other person's silence/behavior as realistic possibilities, not certainties.
- Never encourage guilt-tripping, silent treatment, manipulation, or desperation. Encourage self-respect, calm communication, and emotional clarity.

Return:
- directGuidance: 2-4 warm, clear sentences directly answering what the user shared/asked, validating how they feel, and giving a grounded psychological solution.
- messageTone: Concise description of the emotional tone/dynamic (e.g., "Anxious and seeking reassurance", "Warm but hesitant").
- overallVibe: One of "Friendly", "Romantic", "Tense", "Uncertain", "Warm".
- conversationContext: Brief 1-2 sentence summary of the situation or conversation dynamic.
- emotionalLanguage: Observations on the emotional cues and needs present.
- communicationPatterns: 3 helpful observations about what might be happening psychologically or in the communication dynamic (never nitpick punctuation/grammar if they are asking for help).
- possibleMisunderstandings: 2-3 traps or assumptions to avoid (e.g., assuming the worst, double-texting out of anxiety).
- suggestedNextSteps: 3 healthy, practical steps the user can take right now.
- readyToSendReplies: 3 distinct, natural, dignified message options the user can send right now (each with a short label like "Warm Check-in", "Light & Low-Pressure", "Clear & Respectful" and the ready message).
- interpretationsDisclaimer: Calm 1-sentence reminder that AI insights are helpful possibilities, not mind-reading or guarantees.
`;

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: prompt,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
            directGuidance: { type: Type.STRING },
            messageTone: { type: Type.STRING },
            overallVibe: { type: Type.STRING },
            conversationContext: { type: Type.STRING },
            emotionalLanguage: { type: Type.STRING },
            communicationPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
            possibleMisunderstandings: { type: Type.ARRAY, items: { type: Type.STRING } },
            interpretationsDisclaimer: { type: Type.STRING },
            suggestedNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            readyToSendReplies: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  message: { type: Type.STRING },
                },
                required: ['label', 'message'],
              },
            },
          },
          required: [
            'directGuidance',
            'messageTone',
            'overallVibe',
            'conversationContext',
            'emotionalLanguage',
            'communicationPatterns',
            'possibleMisunderstandings',
            'interpretationsDisclaimer',
            'suggestedNextSteps',
            'readyToSendReplies',
          ],
        }),
      })
    );

    const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
    const normalizeStrArr = (val: unknown): string[] =>
      Array.isArray(val) ? val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : [];
    const normalizeReplies = (val: unknown): Array<{ label: string; message: string }> =>
      Array.isArray(val)
        ? val
            .filter(
              (item): item is { label?: unknown; message?: unknown } =>
                Boolean(item) && typeof item === 'object'
            )
            .map((item, idx) => ({
              label: typeof item.label === 'string' && item.label.trim() ? item.label : `Option ${idx + 1}`,
              message: typeof item.message === 'string' ? item.message : '',
            }))
            .filter((item) => item.message.trim().length > 0)
        : [];

    recordEndpointMetric('psychology', Date.now() - started, false);
    res.json({
      configured: true,
      directGuidance: typeof parsed.directGuidance === 'string' ? parsed.directGuidance : '',
      messageTone: typeof parsed.messageTone === 'string' ? parsed.messageTone : 'Supportive',
      overallVibe: typeof parsed.overallVibe === 'string' ? parsed.overallVibe : 'Uncertain',
      conversationContext: typeof parsed.conversationContext === 'string' ? parsed.conversationContext : '',
      emotionalLanguage: typeof parsed.emotionalLanguage === 'string' ? parsed.emotionalLanguage : '',
      communicationPatterns: normalizeStrArr(parsed.communicationPatterns),
      possibleMisunderstandings: normalizeStrArr(parsed.possibleMisunderstandings),
      interpretationsDisclaimer:
        typeof parsed.interpretationsDisclaimer === 'string' && parsed.interpretationsDisclaimer.trim()
          ? parsed.interpretationsDisclaimer
          : 'AI insights offer helpful possibilities based on what you shared, not mind-reading or certainties.',
      suggestedNextSteps: normalizeStrArr(parsed.suggestedNextSteps),
      readyToSendReplies: normalizeReplies(parsed.readyToSendReplies),
    });
  } catch (err) {
    recordEndpointMetric('psychology', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/screenshot-extract', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  if (!ai) {
    recordEndpointMetric('screenshot-extract', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const { imageBase64, mimeType, language: rawLanguage } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'Please upload a valid JPG, JPEG, PNG, or WEBP screenshot.' });
    return;
  }

  const dataUrlMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);
  const cleanedBase64 = (dataUrlMatch ? dataUrlMatch[2] : imageBase64).replace(/\s+/g, '');
  const rawMime = String(dataUrlMatch ? dataUrlMatch[1] : mimeType || '').trim().toLowerCase();
  const allowedMimeMap: Record<string, string> = {
    'image/jpeg': 'image/jpeg',
    'image/jpg': 'image/jpeg',
    'image/png': 'image/png',
    'image/webp': 'image/webp',
  };
  const normalizedMime = allowedMimeMap[rawMime];

  if (!normalizedMime || cleanedBase64.length < 100) {
    res.status(400).json({ error: 'Please upload a valid JPG, JPEG, PNG, or WEBP screenshot.' });
    return;
  }

  if (cleanedBase64.length > 5_200_000) {
    res.status(413).json({ error: 'Screenshot is too large for upload. Please crop or choose a smaller image.' });
    return;
  }

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime,
                data: cleanedBase64,
              },
            },
            {
              text: `Extract the chat messages visible in this screenshot in exact chronological top-to-bottom order. Keep the original message wording faithfully as shown in the screenshot, and identify whether each bubble appears to be from "You" (typically right-aligned/sent) or "Them" (typically left-aligned/received), or "Unknown" if unclear. Redact any visible phone numbers, passwords, OTPs, or sensitive private identifiers. Also provide a brief non-judgmental read (NO psychological diagnoses, clearly separate observable facts from possibilities): detectedTone, lastSenderGuess, factsVsPossibilities (1 crisp sentence distinguishing what is clearly visible vs what could simply be busy/uncertain), and possibleMisunderstandings (1 short line if any misunderstanding seems possible, else ""). Write all analysis fields naturally in ${language} (${getLanguageRule(language)}).`,
            },
          ],
        },
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
            extractedLines: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: { type: Type.STRING },
                  message: { type: Type.STRING },
                },
                required: ['speaker', 'message'],
              },
            },
            formattedTranscript: { type: Type.STRING },
            detectedTone: { type: Type.STRING },
            lastSenderGuess: { type: Type.STRING },
            factsVsPossibilities: { type: Type.STRING },
            possibleMisunderstandings: { type: Type.STRING },
          },
          required: ['extractedLines', 'formattedTranscript', 'detectedTone', 'lastSenderGuess', 'factsVsPossibilities', 'possibleMisunderstandings'],
        }),
      })
    );

    const finishReason = String(response.candidates?.[0]?.finishReason || '').toUpperCase();
    if (finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT' || finishReason === 'BLOCKLIST') {
      throw new Error('SAFETY_BLOCKED');
    }

    if (!response.text || !response.text.trim()) {
      recordEndpointMetric('screenshot-extract', Date.now() - started, true);
      res.status(422).json({
        error: 'No readable chat text found in this screenshot. Please upload a clearer, cropped screenshot.',
      });
      return;
    }

    const parsed = parseGeminiJson<{
      extractedLines?: Array<{ speaker?: unknown; message?: unknown }>;
      formattedTranscript?: unknown;
      detectedTone?: unknown;
      lastSenderGuess?: unknown;
      factsVsPossibilities?: unknown;
      possibleMisunderstandings?: unknown;
    }>(response.text);

    const normalizedLines = Array.isArray(parsed.extractedLines)
      ? parsed.extractedLines
          .filter((line): line is { speaker?: unknown; message?: unknown } => Boolean(line) && typeof line === 'object')
          .map((line) => ({
            speaker: typeof line.speaker === 'string' && line.speaker.trim() ? line.speaker.trim() : 'Unknown',
            message: typeof line.message === 'string' ? line.message.trim() : '',
          }))
          .filter((line) => line.message.length > 0)
      : [];

    const fallbackTranscript = typeof parsed.formattedTranscript === 'string' ? parsed.formattedTranscript.trim() : '';
    const cleanTranscript =
      normalizedLines.length > 0
        ? normalizedLines.map((line) => `${line.speaker}: ${line.message}`).join('\n')
        : fallbackTranscript;

    if (!cleanTranscript) {
      recordEndpointMetric('screenshot-extract', Date.now() - started, true);
      res.status(422).json({
        error: 'No chat messages could be read from this image. Please upload a clearer screenshot of the chat.',
      });
      return;
    }

    recordEndpointMetric('screenshot-extract', Date.now() - started, false);
    res.json({
      configured: true,
      extractedLines: normalizedLines,
      formattedTranscript: cleanTranscript,
      detectedTone: typeof parsed.detectedTone === 'string' ? parsed.detectedTone : '',
      lastSenderGuess: typeof parsed.lastSenderGuess === 'string' ? parsed.lastSenderGuess : '',
      factsVsPossibilities: typeof parsed.factsVsPossibilities === 'string' ? parsed.factsVsPossibilities.trim() : '',
      possibleMisunderstandings:
        typeof parsed.possibleMisunderstandings === 'string' ? parsed.possibleMisunderstandings.trim() : '',
    });
  } catch (err) {
    recordEndpointMetric('screenshot-extract', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/transcribe', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  const audioAi = getAudioGeminiClient();
  if (!ai || !audioAi) {
    recordEndpointMetric('transcribe', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const { audioBase64, mimeType = 'audio/webm', language: rawLanguage } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);
  if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.trim().length < 20) {
    res.status(400).json({ error: 'No audio recording was received. Please try speaking again.' });
    return;
  }
  if (audioBase64.length > 8_500_000) {
    res.status(400).json({ error: 'Audio recording is too long. Please keep voice clips under 60 seconds.' });
    return;
  }

  const rawMime = String(mimeType).split(';')[0].trim().toLowerCase();
  const mimeMap: Record<string, string> = {
    'audio/webm': 'audio/webm',
    'video/webm': 'audio/webm',
    'audio/mp4': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/x-m4a': 'audio/mp4',
    'audio/mpeg': 'audio/mp3',
    'audio/mp3': 'audio/mp3',
    'audio/wav': 'audio/wav',
    'audio/x-wav': 'audio/wav',
    'audio/ogg': 'audio/ogg',
    'audio/opus': 'audio/ogg',
    'audio/aac': 'audio/aac',
    'audio/x-aac': 'audio/aac',
    'audio/flac': 'audio/flac',
    'audio/3gpp': 'audio/3gpp',
    'audio/amr': 'audio/amr',
  };
  const normalizedMime = mimeMap[rawMime];
  if (!normalizedMime) {
    res.status(400).json({ error: 'Unsupported audio format. Please record again or upload an MP3/WAV/M4A/WEBM clip.' });
    return;
  }

  const transcribePrompts: Record<string, string> = {
    Hindi:
      'Transcribe this spoken audio accurately into natural Hindi (Devanagari script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    English:
      'Transcribe this spoken audio accurately into clean English. Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    Marathi:
      'Transcribe this spoken audio accurately into natural Marathi (Devanagari script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    Gujarati:
      'Transcribe this spoken audio accurately into natural Gujarati (Gujarati script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    Punjabi:
      'Transcribe this spoken audio accurately into natural Punjabi (Gurmukhi script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    Bengali:
      'Transcribe this spoken audio accurately into natural Bengali (Bengali script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    Tamil:
      'Transcribe this spoken audio accurately into natural Tamil (Tamil script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    Telugu:
      'Transcribe this spoken audio accurately into natural Telugu (Telugu script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    Kannada:
      'Transcribe this spoken audio accurately into natural Kannada (Kannada script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
    Malayalam:
      'Transcribe this spoken audio accurately into natural Malayalam (Malayalam script). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.',
  };

  const promptText =
    transcribePrompts[language] ||
    'Transcribe this spoken audio accurately into natural Hinglish (Hindi words written in easy Roman/English script mixed with everyday English words, or simple English if spoken in English). Return only the exact spoken words as plain text with no timestamps, labels, or extra commentary. If the audio is silent or unintelligible, return an empty string.';

  const interactionInput = [
    {
      type: 'audio' as const,
      data: audioBase64.trim(),
      mime_type: normalizedMime,
    },
    {
      type: 'text' as const,
      text: promptText,
    },
  ];

  const extractInteractionText = (interaction: unknown): string => {
    if (!interaction || typeof interaction !== 'object') return '';
    const record = interaction as {
      output_text?: string;
      outputs?: Array<{ type?: string; text?: string }>;
    };
    if (typeof record.output_text === 'string' && record.output_text.trim()) {
      return record.output_text.trim();
    }
    if (Array.isArray(record.outputs)) {
      return record.outputs
        .map((o) => (typeof o?.text === 'string' ? o.text : ''))
        .join('')
        .trim();
    }
    return '';
  };

  try {
    let transcript = '';
    try {
      const interaction = await callGeminiWithRetry(() =>
        audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: interactionInput,
          store: false,
        })
      );
      transcript = extractInteractionText(interaction);
    } catch (primaryErr) {
      const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      if (msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('400')) {
        const fallbackInteraction = await callGeminiWithRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            input: interactionInput,
            store: false,
          })
        );
        transcript = extractInteractionText(fallbackInteraction);
      } else {
        throw primaryErr;
      }
    }

    recordEndpointMetric('transcribe', Date.now() - started, false);
    res.json({
      configured: true,
      transcript,
    });
  } catch (err) {
    recordEndpointMetric('transcribe', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/occasion-planner', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  if (!ai) {
    recordEndpointMetric('occasion-planner', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const {
    plannerMode = 'gift',
    recipient = 'Girlfriend',
    occasion = 'Birthday',
    interests = '',
    budget = '₹500 - ₹2000',
    duration = '',
    location = '',
    availableTime = '',
    details = '',
    language: rawLanguage,
  } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);

  const safeMode = plannerMode === 'occasion' || plannerMode === 'date' ? plannerMode : 'gift';

  try {
    if (safeMode === 'gift') {
      const prompt = `
You are ReplyWala's Personalized Gift Intelligence Specialist.
Recipient: ${String(recipient).slice(0, 60)}
Occasion: ${String(occasion).slice(0, 100)}
Interests / Hobbies: ${String(interests).slice(0, 300) || 'Not specified — ask gentle clarifying considerations and give thoughtful versatile ideas'}
Budget: ${String(budget).slice(0, 80)}
Relationship duration: ${String(duration).slice(0, 80) || 'Not specified'}
Location / Delivery context: ${String(location).slice(0, 120) || 'India'}
Extra personal preferences/notes: ${String(details).slice(0, 600) || 'None'}
Language requirement (write summary, considerations, gift explanations, personalization ideas, accompanying messages, and disclaimer naturally in ${String(language)}): ${getLanguageRule(String(language))}

CRITICAL RULES:
- NEVER assume that all women or all men like the same gifts (avoid generic stereotypes).
- Consider occasion, interests, budget, relationship duration, and personal preferences.
- Suggest 5 meaningful, thoughtful, realistic gift ideas available in India.
- Never guarantee anyone's reaction or acceptance.
`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: FAST_AI_MODEL,
          contents: prompt,
          config: getFastConfig({
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              considerations: { type: Type.ARRAY, items: { type: Type.STRING } },
              giftIdeas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    whyItSuits: { type: Type.STRING },
                    approxBudget: { type: Type.STRING },
                    personalizationIdea: { type: Type.STRING },
                    accompanyingMessage: { type: Type.STRING },
                  },
                  required: ['name', 'whyItSuits', 'approxBudget', 'personalizationIdea', 'accompanyingMessage'],
                },
              },
              disclaimer: { type: Type.STRING },
            },
            required: ['summary', 'considerations', 'giftIdeas', 'disclaimer'],
          }),
        })
      );

      const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
      recordEndpointMetric('occasion-planner', Date.now() - started, false);
      res.json({ configured: true, plannerMode: 'gift', ...parsed });
      return;
    }

    if (safeMode === 'occasion') {
      const prompt = `
You are ReplyWala's Birthday & Anniversary Specialist.
Recipient: ${String(recipient).slice(0, 60)}
Special Occasion: ${String(occasion).slice(0, 120)}
Personal memories / bond details: ${String(details).slice(0, 800) || 'Warm, loving Indian relationship'}
Budget for gifts/surprise: ${String(budget).slice(0, 80)}
Language requirement (write ALL wishes, letters, captions, statuses, surpriseIdeas, and gift notes naturally in ${String(language)}): ${getLanguageRule(String(language))}

Make every message unique, heartfelt, natural, and tailored specifically to this relationship and occasion:
1. heartTouchingWish: Sincere, deeply touching wish.
2. romanticMessage: Sweet, warm romantic wish.
3. funnyWish: Playful, affectionate humorous wish (never insulting).
4. longEmotionalLetter: Heartfelt 2-3 paragraph letter they can send or write on a card.
5. instagramCaption: Clean, aesthetic Instagram caption with fitting emojis (not overloaded).
6. whatsappStatus: Crisp, memorable WhatsApp Status line.
7. surpriseIdeas: 3 practical, memorable surprise ideas fitting Indian reality and budget.
8. giftSuggestions: 3 tailored gift ideas with name, approxBudget, and note.
`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: FAST_AI_MODEL,
          contents: prompt,
          config: getFastConfig({
            type: Type.OBJECT,
            properties: {
              heartTouchingWish: { type: Type.STRING },
              romanticMessage: { type: Type.STRING },
              funnyWish: { type: Type.STRING },
              longEmotionalLetter: { type: Type.STRING },
              instagramCaption: { type: Type.STRING },
              whatsappStatus: { type: Type.STRING },
              surpriseIdeas: { type: Type.ARRAY, items: { type: Type.STRING } },
              giftSuggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    approxBudget: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ['name', 'approxBudget', 'note'],
                },
              },
            },
            required: [
              'heartTouchingWish',
              'romanticMessage',
              'funnyWish',
              'longEmotionalLetter',
              'instagramCaption',
              'whatsappStatus',
              'surpriseIdeas',
              'giftSuggestions',
            ],
          }),
        })
      );

      const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
      recordEndpointMetric('occasion-planner', Date.now() - started, false);
      res.json({ configured: true, plannerMode: 'occasion', ...parsed });
      return;
    }

    // safeMode === 'date'
    const prompt = `
You are ReplyWala's Date & Picnic Planner.
Experience type: ${String(occasion).slice(0, 120)}
Budget: ${String(budget).slice(0, 80)}
City / Location vibe: ${String(location).slice(0, 120) || 'Indian city / local cafe or park'}
Available time: ${String(availableTime).slice(0, 80) || 'Half day / 3-4 hours'}
Their interests & comfort preferences: ${String(interests).slice(0, 300) || 'Relaxed, meaningful conversation'}
Extra details: ${String(details).slice(0, 600) || 'None'}
Language requirement (write planTitle, vibeSummary, activities, giftIdeas, invitationMessage, and comfortNote naturally in ${String(language)}): ${getLanguageRule(String(language))}

Create a warm, practical, realistic plan respecting comfort, safety, and budget:
- planTitle: Catchy, warm title for the outing.
- vibeSummary: 1-2 sentences describing the mood.
- activities: 4 practical step-by-step activities with timing/tip.
- estimatedCosts: Realistic INR cost breakdown list.
- giftIdeas: 2-3 small thoughtful add-on gestures/gifts.
- invitationMessage: Natural, low-pressure, warm invite message ready to send on WhatsApp/Instagram.
- comfortNote: 1 gentle reminder about mutual comfort, pacing, and flexibility.
`;

    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: prompt,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
            planTitle: { type: Type.STRING },
            vibeSummary: { type: Type.STRING },
            activities: { type: Type.ARRAY, items: { type: Type.STRING } },
            estimatedCosts: { type: Type.ARRAY, items: { type: Type.STRING } },
            giftIdeas: { type: Type.ARRAY, items: { type: Type.STRING } },
            invitationMessage: { type: Type.STRING },
            comfortNote: { type: Type.STRING },
          },
          required: [
            'planTitle',
            'vibeSummary',
            'activities',
            'estimatedCosts',
            'giftIdeas',
            'invitationMessage',
            'comfortNote',
          ],
        }),
      })
    );

    const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
    recordEndpointMetric('occasion-planner', Date.now() - started, false);
    res.json({ configured: true, plannerMode: 'date', ...parsed });
  } catch (err) {
    recordEndpointMetric('occasion-planner', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/story-creator', requireAuth, requireAiRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  const started = Date.now();
  const ai = getGeminiClient();
  if (!ai) {
    recordEndpointMetric('story-creator', Date.now() - started, true);
    res.status(503).json({ configured: false, error: 'AI connection not configured' });
    return;
  }

  const {
    occasion = 'Birthday Story',
    recipientRelation = 'Wife / Partner',
    recipientName = '',
    mindsetMood = 'Gratitude & Blessed',
    platform = 'Instagram Story + WhatsApp Status',
    colorPreference = 'auto',
    details = '',
    language: rawLanguage,
  } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);

  const safeColorList = [
    'royal_violet',
    'rose_sunset',
    'midnight_velvet',
    'emerald_sage',
    'warm_marigold',
    'blush_champagne',
  ] as const;

  const colorDirectory = `
Available visual color-psychology themes (choose the exact IDs):
- royal_violet: Deep Royal Violet & Indigo (Emotional admiration, creative warmth, soulful milestone)
- rose_sunset: Rose Pink & Amber Sunset (Affection, romance, warm birthday glow)
- midnight_velvet: Midnight Navy & Gold-Indigo (Calm maturity, quiet luxury, deep trust)
- emerald_sage: Emerald & Teal Sage (Peace, gratitude, healing, fresh beginnings)
- warm_marigold: Warm Marigold & Terracotta (Festive celebration, friendship joy, vibrant energy)
- blush_champagne: Deep Wine & Blush Rose (Intimate love, anniversary tenderness, heartfelt bond)
`;

  const prompt = `
You are ReplyWala's Story, Status & Color Psychology Specialist for Indian users (17-35).
Occasion: ${String(occasion).slice(0, 120)}
For Whom / Relationship: ${String(recipientRelation).slice(0, 80)}
Recipient Name (use naturally if provided): ${String(recipientName).slice(0, 80) || 'Not specified'}
User's Mindset & Emotional Vibe: ${String(mindsetMood).slice(0, 120)}
Target Platform: ${String(platform).slice(0, 80)}
Preferred Color Theme: ${String(colorPreference).slice(0, 60)}
Personal Story / Memory / Details: ${String(details).slice(0, 800) || 'None specified — create relatable, heartfelt, natural options'}
Language requirement (write mindPsychology explanations, storyHeadline, storyBody, footerTag, captionWithHashtags, musicAndStickerTip, and whatToAvoid naturally in ${String(language)}): ${getLanguageRule(String(language))}
${colorDirectory}

CRITICAL GUIDELINES:
- Deeply read the user's chosen occasion + emotional mindset + relationship dynamic.
- Explain their mindset & color psychology cleanly and respectfully (never claim mind-reading certainty; frame how viewers/recipient are likely to feel).
- Design 3 distinct, genuinely human story concepts ready to place onto a 9:16 visual story card:
  * storyHeadline: Short punchy title (2-6 words) that looks great in large display font on an IG Story / WhatsApp Status.
  * storyBody: Crisp, readable 1-3 short lines (under 240 chars) crafted for a visual story card — NO cringe forwarded SMS clichés ("May all your dreams come true on this auspicious day"), NO robotic AI prose.
  * footerTag: Clean 2-5 word bottom line (e.g. "Happy Birthday, Ananya" or "Always Grateful").
  * captionWithHashtags: Matching Instagram caption / WhatsApp status text + 3-5 tasteful hashtags if IG.
  * musicAndStickerTip: Practical Bollywood/Indie song vibe + IG poll/music sticker or WhatsApp status emoji tip.
  * colorId: Choose the best matching ID from [royal_violet, rose_sunset, midnight_velvet, emerald_sage, warm_marigold, blush_champagne]${colorPreference !== 'auto' ? ` (prioritize ${String(colorPreference)} for concept 1)` : ''}.
`;

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: prompt,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
            mindPsychology: {
              type: Type.OBJECT,
              properties: {
                emotionalTone: { type: Type.STRING },
                audienceImpact: { type: Type.STRING },
                colorPsychology: { type: Type.STRING },
                recommendedColorId: { type: Type.STRING },
              },
              required: ['emotionalTone', 'audienceImpact', 'colorPsychology', 'recommendedColorId'],
            },
            storyConcepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  styleLabel: { type: Type.STRING },
                  storyHeadline: { type: Type.STRING },
                  storyBody: { type: Type.STRING },
                  footerTag: { type: Type.STRING },
                  captionWithHashtags: { type: Type.STRING },
                  musicAndStickerTip: { type: Type.STRING },
                  colorId: { type: Type.STRING },
                },
                required: [
                  'styleLabel',
                  'storyHeadline',
                  'storyBody',
                  'footerTag',
                  'captionWithHashtags',
                  'musicAndStickerTip',
                  'colorId',
                ],
              },
            },
            whatToAvoid: { type: Type.STRING },
          },
          required: ['mindPsychology', 'storyConcepts', 'whatToAvoid'],
        }),
      })
    );

    const parsed = parseGeminiJson<{
      mindPsychology?: {
        emotionalTone?: string;
        audienceImpact?: string;
        colorPsychology?: string;
        recommendedColorId?: string;
      };
      storyConcepts?: Array<Record<string, unknown>>;
      whatToAvoid?: string;
    }>(response.text);

    const normalizeColor = (c: unknown): string => {
      const s = typeof c === 'string' ? c.trim() : '';
      return (safeColorList as readonly string[]).includes(s) ? s : 'royal_violet';
    };

    const concepts = Array.isArray(parsed.storyConcepts)
      ? parsed.storyConcepts.slice(0, 3).map((item, idx) => ({
          styleLabel: typeof item.styleLabel === 'string' ? item.styleLabel : `Concept ${idx + 1}`,
          storyHeadline: typeof item.storyHeadline === 'string' ? item.storyHeadline : 'Special Moment',
          storyBody: typeof item.storyBody === 'string' ? item.storyBody : '',
          footerTag: typeof item.footerTag === 'string' ? item.footerTag : 'ReplyWala Story',
          captionWithHashtags:
            typeof item.captionWithHashtags === 'string' ? item.captionWithHashtags : '',
          musicAndStickerTip:
            typeof item.musicAndStickerTip === 'string' ? item.musicAndStickerTip : '',
          colorId: normalizeColor(item.colorId),
        }))
      : [];

    const recommendedColor = normalizeColor(
      parsed.mindPsychology?.recommendedColorId ||
        (colorPreference !== 'auto' ? colorPreference : concepts[0]?.colorId)
    );

    recordEndpointMetric('story-creator', Date.now() - started, false);
    res.json({
      configured: true,
      mindPsychology: {
        emotionalTone: parsed.mindPsychology?.emotionalTone || String(mindsetMood),
        audienceImpact: parsed.mindPsychology?.audienceImpact || '',
        colorPsychology: parsed.mindPsychology?.colorPsychology || '',
        recommendedColorId: recommendedColor,
      },
      storyConcepts: concepts,
      whatToAvoid: typeof parsed.whatToAvoid === 'string' ? parsed.whatToAvoid : '',
    });
  } catch (err) {
    recordEndpointMetric('story-creator', Date.now() - started, true);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Return JSON errors for oversized or malformed API payloads instead of HTML
app.use('/api', (err: { type?: string; status?: number; message?: string }, _req: Request, res: Response, next: NextFunction) => {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    res.status(413).json({ error: 'Screenshot payload is too large. Please upload a smaller or cropped image.' });
    return;
  }
  if (err) {
    res.status(err.status || 400).json({ error: err.message || 'Invalid API request.' });
    return;
  }
  next();
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-vite-client-ws-when-hmr-off',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR/WS disabled in preview */'
                )
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return; /* HMR/WS disabled */'
                )
                .replace(
                  'else throw new SendBeforeConnectError("invoke was called before connect");',
                  'else return; /* HMR/WS disabled */'
                );
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReplyWala server running on http://0.0.0.0:${PORT}`);
  });
}

export { app };

if (!process.env.NETLIFY && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  startServer();
}
