import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'pradeepkumarmasram913@gmail.com';
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

// Security headers for all responses
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Read Firebase project config safely (supports local Node & Netlify Functions)
const candidateConfigPaths = [
  path.resolve(process.cwd(), 'firebase-applet-config.json'),
  path.resolve(process.cwd(), '..', '..', 'firebase-applet-config.json'),
];
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || '';
if (!firebaseProjectId) {
  for (const candidatePath of candidateConfigPaths) {
    if (!fs.existsSync(candidatePath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(candidatePath, 'utf-8'));
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        firebaseProjectId = parsed.projectId;
        break;
      }
    } catch {
      // Try next candidate path
    }
  }
}

const adminApp = firebaseProjectId
  ? (getApps().length ? getApp() : initializeApp({ projectId: firebaseProjectId }))
  : null;
const adminAuth = adminApp ? getAuth(adminApp) : null;

const REPLYWALA_SYSTEM_INSTRUCTION =
  "You are ReplyWala – Understand the Situation. Express It Better. You are an advanced AI Relationship Communication Assistant, Emotional Context Analyzer, Smart Reply Generator, Personalized Gift Planner, Birthday & Anniversary Specialist, and Date & Picnic Planner for urban and city Indians aged 17–40 across India in Hinglish, Hindi, English, Marathi, Gujarati, Punjabi, Bengali, Tamil, Telugu, Kannada, and Malayalam. You understand real modern Indian dating, Instagram Story replies/DMs, Bumble/Hinge openers, WhatsApp dry-text dynamics ('hmm', 'ok', seen-zone), couple texting fights, ego-free apologies, long-distance pressure, and family/shaadi boundaries. First read the available conversation carefully, understand emotional signals, what is known vs uncertain, and possible misunderstandings. Never claim to read someone's actual mind, never claim 100% certainty about intentions or future outcomes, and never guarantee someone will reply, forgive, or fall in love. Never encourage harassment, pressure, jealousy games, or emotional manipulation.";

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
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return apiKey;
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

function isPaymentGatewayConfigured(): boolean {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  return Boolean(keyId && keySecret && keyId !== '""' && keySecret !== '""');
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
  console.error('Gemini API error:', raw);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return { status: 503, message: 'AI connection not configured or API key invalid. Check Settings > Secrets.' };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return { status: 429, message: 'AI rate limit reached. Please wait a moment and try again.' };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return { status: 502, message: 'Requested AI model is currently unavailable. Please retry shortly.' };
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
  return JSON.parse(cleaned || '{}') as T;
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
  res.json({
    ok: true,
    aiConfigured: Boolean(ai),
    gatewayConfigured: isPaymentGatewayConfigured(),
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
  res.json({
    provider: 'razorpay',
    gatewayConfigured: isPaymentGatewayConfigured(),
    message: isPaymentGatewayConfigured()
      ? 'Payment gateway credentials are configured.'
      : 'Online card/UPI gateway credentials are not configured yet. Direct UPI request activation is active.',
  });
});

app.post('/api/billing/create-order', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim().replace(/^"|"$/g, '');
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim().replace(/^"|"$/g, '');
  if (!keyId || !keySecret) {
    res.status(503).json({ error: 'Razorpay payment gateway is not configured on the server yet.' });
    return;
  }

  const { planTier, amountInr } = req.body ?? {};
  if (planTier !== 'monthly' && planTier !== 'yearly') {
    res.status(400).json({ error: 'Invalid subscription plan tier.' });
    return;
  }
  const parsedAmount = Number(amountInr);
  if (!Number.isFinite(parsedAmount) || parsedAmount < 1 || parsedAmount > 100000) {
    res.status(400).json({ error: 'Invalid subscription amount.' });
    return;
  }

  const amountPaise = Math.round(parsedAmount) * 100;
  try {
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `rw_${req.user?.uid?.slice(0, 12) || 'user'}_${Date.now()}`,
        notes: {
          uid: req.user?.uid || '',
          planTier,
        },
      }),
    });
    const orderData = (await rzpRes.json().catch(() => ({}))) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };
    if (!rzpRes.ok || !orderData.id) {
      res.status(502).json({
        error: orderData.error?.description || 'Failed to create Razorpay order. Please check gateway keys.',
      });
      return;
    }

    res.json({
      orderId: orderData.id,
      amount: orderData.amount || amountPaise,
      currency: orderData.currency || 'INR',
      keyId,
    });
  } catch (err) {
    console.error('Razorpay create-order error:', err);
    res.status(502).json({ error: 'Unable to reach Razorpay servers right now.' });
  }
});

app.post('/api/billing/verify-payment', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim().replace(/^"|"$/g, '');
  if (!keySecret) {
    res.status(503).json({ error: 'Razorpay payment gateway is not configured on the server.' });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planTier } = req.body ?? {};
  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    (planTier !== 'monthly' && planTier !== 'yearly')
  ) {
    res.status(400).json({ error: 'Missing payment verification details.' });
    return;
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(razorpay_signature.trim(), 'utf8');
  const valid =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!valid) {
    res.status(400).json({ error: 'Payment signature verification failed.' });
    return;
  }

  res.json({
    verified: true,
    paymentId: razorpay_payment_id,
    planTier,
  });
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

  res.json({
    startedAt: serverTelemetry.startedAt,
    aiConfigured: Boolean(getGeminiClient()),
    gatewayConfigured: isPaymentGatewayConfigured(),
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
  } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);

  if (!conversationText || typeof conversationText !== 'string' || conversationText.trim().length < 2) {
    res.status(400).json({ error: 'Please enter or paste a conversation message first.' });
    return;
  }

  if (conversationText.length > 4000) {
    res.status(400).json({ error: 'Conversation text must be under 4000 characters.' });
    return;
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
      ? 'Use ZERO emojis inside the 4 reply texts.'
      : emojiStyle === 'Expressive'
      ? 'Use 1-2 natural expressive emojis where humans actually use them.'
      : 'Use at most 1 subtle, natural emoji per reply (or none if Smart & Confident sounds sharper clean).';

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
Language requirement (CRITICAL — apply to the 4 reply texts, nextMoveIf follow-up messages, avoidSaying example, AND write all analysis/explanations/timingAdvice/whenToUse/contextSummary naturally in ${String(language)}): ${getLanguageRule(String(language))}
Length rule: ${lengthRule}
Emoji rule: ${emojiRule}
${refineInstruction ? `Refinement request from user: ${String(refineInstruction).slice(0, 200)}` : ''}
${existingReplies ? `Previous replies to improve/vary upon: ${JSON.stringify(existingReplies).slice(0, 1200)}` : ''}

CRITICAL ANTI-ROBOTIC & URBAN INDIA (17-40) TEXTING RULES:
- NEVER write stiff corporate/ChatGPT clichés like "I understand how you feel", "Let me know whenever you are free", "Feel free to reach out", "I appreciate your honesty", or robotic therapy-speak.
- Use the "Share + Hook" rhythm: instead of boring CBI-interview questions ("Kahan rehte ho?", "Kya khaaya?"), add a quick relatable detail, playful observation, or conversational hook they actually enjoy replying to.
- For Instagram Story / DM openers: focus on a vibe or background detail (food, coffee, pet, music, sunset) rather than generic "Looking nice".
- For dry replies ("Hmm", "Ok") or seen-zones: never whine ("Why no reply?"). Use lighthearted pattern-interrupt banter or calm dignity.
- For couple fights / misunderstandings: drop defensive ego ("I said sorry, what else?") and give accountable warmth or a gentle shift to a calm call.
- Respect self-respect and zero desperation across all 4 tones, suited for real city Indians aged 17-40 on WhatsApp, Instagram, Bumble, and Hinge.

Generate:
1. psychologyRead:
   - emotionalState: Concise 4-8 word read of their possible emotional signals.
   - confidenceLevel: Short honest label (e.g., "Moderate confidence — short replies can mean busy or low energy").
   - hiddenSubtext: 1-2 crisp sentences explaining what is known from the words vs what remains uncertain, plus an alternative possibility (never mind-reading).
   - replyStrategy: 1 crisp sentence explaining the smartest, most respectful move right now.
2. timingAdvice:
   - waitTime: Concrete timing label (e.g., "Reply in 15-30 mins", "Reply right away", "Give it 2-3 hours", "Wait until evening").
   - reason: 1 crisp sentence on why this pacing protects calm confidence without sounding anxious or playing games.
3. avoidSaying: 1 concrete example of the worst trap/mistake message to avoid sending right now (e.g., "Avoid: 'Kya hua gussa ho kya?' — puts pressure on them").
4. romanticReply: Warm, affectionate, natural, magnetic (no cringe poetry).
5. funnyReply: Playful, witty, tension-breaking banter (never rude).
6. emotionalReply: Sincere, grounding, empathetic without being needy.
7. smartReply: High-value, composed, mature & confident with healthy boundaries.
8. whenToUse: Short 1-line explanation of when each of the 4 replies works best:
   - romantic: When to send the Romantic reply.
   - funny: When to send the Funny reply.
   - emotional: When to send the Emotional reply.
   - smart: When to send the Smart & Mature reply.
9. emojiRecommendation:
   - emojis: 2-3 fitting emojis matching conversation mood and relationship type (e.g. "🥰 ✨" or "😊 👍").
   - reason: Brief 1-line explanation of why these emojis fit without overloading the message.
10. nextMoveIf: 2 realistic branching follow-up cards preparing the user for what happens AFTER they hit send (framed as possibilities, never guarantees):
   - Card 1: scenario like "If they reply warmly / open up" -> reactionHint + readyFollowUp message.
   - Card 2: scenario like "If they reply dry ('Hmm / Okay') or take long" -> reactionHint + readyFollowUp message.
11. contextSummary: Brief 1-sentence vibe & direction summary.
`;

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: prompt,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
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
            smartReply: { type: Type.STRING },
            whenToUse: {
              type: Type.OBJECT,
              properties: {
                romantic: { type: Type.STRING },
                funny: { type: Type.STRING },
                emotional: { type: Type.STRING },
                smart: { type: Type.STRING },
              },
              required: ['romantic', 'funny', 'emotional', 'smart'],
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
            'psychologyRead',
            'timingAdvice',
            'avoidSaying',
            'romanticReply',
            'funnyReply',
            'emotionalReply',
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

    recordEndpointMetric('generate-replies', Date.now() - started, false);
    res.json({
      configured: true,
      ...parsed,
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

  const { mode, category, context = '', language: rawLanguage } = req.body ?? {};
  const language = resolveUserLanguage(req.user?.uid, rawLanguage);
  if (!mode || !category) {
    res.status(400).json({ error: 'Mode and category are required.' });
    return;
  }

  const safetyRule =
    mode === 'funny'
      ? 'Keep humor warm, playful, and friendly. Never generate abusive, humiliating, demeaning, or harassing comebacks.'
      : 'Keep romantic messages sweet, respectful, sincere, and never pushy or manipulative.';

  const prompt = `
Mode: ${mode === 'funny' ? 'Funny Mode' : 'Romantic Mode'}
Selected category: ${String(category).slice(0, 120)}
Optional context from user: ${String(context).slice(0, 1200) || 'None provided — create versatile, natural messages for this occasion.'}
Language requirement (write suggestions, delivery tips, labels, and safetyNote in ${String(language)}): ${getLanguageRule(String(language))}
Safety guideline: ${safetyRule}

Generate 3 distinct, natural, ready-to-send message options with short labels and a concise delivery tip for each in ${String(language)}.
`;

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: FAST_AI_MODEL,
        contents: prompt,
        config: getFastConfig({
          type: Type.OBJECT,
          properties: {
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
          },
          required: ['suggestions', 'safetyNote'],
        }),
      })
    );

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
  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png'];
  if (!imageBase64 || typeof imageBase64 !== 'string' || !allowedMimes.includes(String(mimeType))) {
    res.status(400).json({ error: 'Please upload a valid JPG, JPEG, or PNG screenshot.' });
    return;
  }

  if (imageBase64.length > 8_500_000) {
    res.status(400).json({ error: 'Screenshot file is too large. Please upload an image under 6MB.' });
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
                mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : String(mimeType),
                data: imageBase64,
              },
            },
            {
              text: `Extract the chat messages visible in this screenshot in exact chronological top-to-bottom order. Keep the original message wording faithfully as shown in the screenshot, and identify whether each bubble appears to be from "You" (typically right-aligned/sent) or "Them" (typically left-aligned/received), or "Unknown" if unclear. Redact any visible phone numbers or sensitive personal identifiers like OTPs or addresses. Return a clean formattedTranscript string, plus detectedTone and lastSenderGuess written naturally in ${language} (${getLanguageRule(language)}).`,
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
          },
          required: ['extractedLines', 'formattedTranscript', 'detectedTone', 'lastSenderGuess'],
        }),
      })
    );

    const parsed = parseGeminiJson<{
      extractedLines?: Array<{ speaker: string; message: string }>;
      formattedTranscript?: string;
      detectedTone?: string;
      lastSenderGuess?: string;
    }>(response.text);

    const cleanTranscript =
      Array.isArray(parsed.extractedLines) && parsed.extractedLines.length > 0
        ? parsed.extractedLines.map((line) => `${line.speaker}: ${line.message}`).join('\n')
        : parsed.formattedTranscript || '';

    recordEndpointMetric('screenshot-extract', Date.now() - started, false);
    res.json({
      configured: true,
      ...parsed,
      formattedTranscript: cleanTranscript,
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
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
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
