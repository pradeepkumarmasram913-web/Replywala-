import * as crypto from 'crypto';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

// Reuse the existing ReplyWala Firestore database (do NOT use default DB)
const FIRESTORE_DATABASE_ID = 'ai-studio-84717096-5c9a-4c87-8b8e-f9b3103c535f';
const FUNCTIONS_REGION = 'asia-south1'; // Mumbai (lowest latency for India)

const app = getApps().length ? getApp() : initializeApp();
const db = getFirestore(app, FIRESTORE_DATABASE_ID);

// Store all sensitive Razorpay credentials ONLY in Firebase Secret Manager
const razorpayKeyIdSecret = defineSecret('RAZORPAY_KEY_ID');
const razorpayKeySecret = defineSecret('RAZORPAY_KEY_SECRET');
const razorpayWebhookSecret = defineSecret('RAZORPAY_WEBHOOK_SECRET');

type PlanTier = 'starter10' | 'mini49' | 'weekly' | 'sprint99' | 'monthly' | 'yearly';

interface PlanMeta {
  planName: string;
  durationDays: number;
  defaultPriceInr: number;
  defaultDailyCredits: number;
  pricingField:
    | 'starter10PriceInr'
    | 'mini49PriceInr'
    | 'weeklyCampusPriceInr'
    | 'sprint99PriceInr'
    | 'premiumMonthlyPriceInr'
    | 'premiumYearlyPriceInr';
}

const PLAN_CATALOG: Record<PlanTier, PlanMeta> = {
  starter10: {
    planName: 'Trial Pass (1 Day)',
    durationDays: 1,
    defaultPriceInr: 10,
    defaultDailyCredits: 25,
    pricingField: 'starter10PriceInr',
  },
  mini49: {
    planName: 'Weekend Pass (3 Days)',
    durationDays: 3,
    defaultPriceInr: 49,
    defaultDailyCredits: 45,
    pricingField: 'mini49PriceInr',
  },
  weekly: {
    planName: 'Campus Pass (7 Days)',
    durationDays: 7,
    defaultPriceInr: 79,
    defaultDailyCredits: 60,
    pricingField: 'weeklyCampusPriceInr',
  },
  sprint99: {
    planName: 'Power Pass (14 Days)',
    durationDays: 14,
    defaultPriceInr: 99,
    defaultDailyCredits: 80,
    pricingField: 'sprint99PriceInr',
  },
  monthly: {
    planName: 'Pro Monthly',
    durationDays: 30,
    defaultPriceInr: 199,
    defaultDailyCredits: 150,
    pricingField: 'premiumMonthlyPriceInr',
  },
  yearly: {
    planName: 'Pro Yearly Saver',
    durationDays: 365,
    defaultPriceInr: 1499,
    defaultDailyCredits: 150,
    pricingField: 'premiumYearlyPriceInr',
  },
};

function cleanSecret(raw: string): string {
  return raw.trim().replace(/^["']|["']$/g, '').trim();
}

function getGatewayMode(keyId: string): 'live' | 'test' | 'invalid' {
  if (keyId.startsWith('rzp_live_') && keyId.length >= 14) return 'live';
  if (keyId.startsWith('rzp_test_') && keyId.length >= 14) return 'test';
  return 'invalid';
}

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

function timingSafeHexEqual(expectedHex: string, providedHex: string): boolean {
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(providedHex.trim(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function getAuthoritativePlanConfig(planTier: PlanTier): Promise<{
  amountInr: number;
  dailyCredits: number;
  planName: string;
  durationDays: number;
  paymentsEnabled: boolean;
}> {
  const meta = PLAN_CATALOG[planTier];
  try {
    const snap = await db.doc('app_settings/pricing').get();
    if (!snap.exists) {
      return {
        amountInr: meta.defaultPriceInr,
        dailyCredits: meta.defaultDailyCredits,
        planName: meta.planName,
        durationDays: meta.durationDays,
        paymentsEnabled: true,
      };
    }
    const data = snap.data() || {};
    const paymentsEnabled =
      typeof data.paymentsEnabled === 'boolean' ? data.paymentsEnabled : true;
    const rawPrice = Number(data[meta.pricingField]);
    const amountInr =
      Number.isFinite(rawPrice) && rawPrice >= 1 && rawPrice <= 1_000_000
        ? Math.round(rawPrice)
        : meta.defaultPriceInr;
    const rawCredits =
      planTier === 'starter10'
        ? Number(data.starter10DailyCredits)
        : planTier === 'mini49'
        ? Number(data.mini49DailyCredits)
        : planTier === 'weekly'
        ? Number(data.weeklyDailyCredits)
        : planTier === 'sprint99'
        ? Number(data.sprint99DailyCredits)
        : Number(data.premiumDailyCredits);
    const dailyCredits =
      Number.isFinite(rawCredits) && rawCredits >= 10 && rawCredits <= 10_000
        ? Math.round(rawCredits)
        : meta.defaultDailyCredits;

    return {
      amountInr,
      dailyCredits,
      planName: meta.planName,
      durationDays: meta.durationDays,
      paymentsEnabled,
    };
  } catch {
    return {
      amountInr: meta.defaultPriceInr,
      dailyCredits: meta.defaultDailyCredits,
      planName: meta.planName,
      durationDays: meta.durationDays,
      paymentsEnabled: true,
    };
  }
}

async function activateVerifiedSubscriptionTx(params: {
  uid: string;
  orderId: string;
  paymentId: string;
  planTier: PlanTier;
  amountInr: number;
  dailyCredits: number;
  webhookConfirmed?: boolean;
}): Promise<{ alreadyProcessed: boolean; expiresAtIso: string; planName: string; webhookConfirmed: boolean }> {
  const meta = PLAN_CATALOG[params.planTier];
  const paymentRef = db.doc(`payments/${params.paymentId}`);
  const orderRef = db.doc(`payments/${params.orderId}`);
  const subRef = db.doc(`subscriptions/${params.uid}`);
  const profileRef = db.doc(`user_profiles/${params.uid}`);
  const creditsRef = db.doc(`usage_credits/${params.uid}`);

  return db.runTransaction(async (tx) => {
    // 1. Idempotency guard: prevent duplicate payment verification & cross-account replay
    const existingPaySnap = await tx.get(paymentRef);
    if (existingPaySnap.exists && existingPaySnap.data()?.status === 'captured') {
      const existingOwner = String(existingPaySnap.data()?.userId || '');
      if (existingOwner && existingOwner !== params.uid) {
        throw new HttpsError(
          'permission-denied',
          'This payment has already been claimed by another account.'
        );
      }
      const existingExp = existingPaySnap.data()?.expiresAt;
      const expIso =
        existingExp instanceof Timestamp
          ? existingExp.toDate().toISOString()
          : typeof existingExp === 'string'
          ? existingExp
          : new Date().toISOString();
      const existingWebhook = Boolean(existingPaySnap.data()?.webhookConfirmed);
      if (params.webhookConfirmed && !existingWebhook) {
        tx.set(paymentRef, { webhookConfirmed: true }, { merge: true });
        tx.set(orderRef, { webhookConfirmed: true }, { merge: true });
      }
      return {
        alreadyProcessed: true,
        expiresAtIso: expIso,
        planName: String(existingPaySnap.data()?.planName || meta.planName),
        webhookConfirmed: Boolean(existingWebhook || params.webhookConfirmed),
      };
    }

    const [subSnap, credSnap] = await Promise.all([
      tx.get(subRef),
      tx.get(creditsRef),
    ]);

    // 2. Compute expiry date (extend from active future expiry if renewing early)
    const nowMs = Date.now();
    let baseMs = nowMs;
    if (subSnap.exists) {
      const subData = subSnap.data() || {};
      const currentExp = subData.expiresAt;
      const currentExpMs =
        currentExp instanceof Timestamp ? currentExp.toMillis() : 0;
      if (subData.planId === 'premium' && subData.status === 'active' && currentExpMs > nowMs) {
        baseMs = currentExpMs;
      }
    }
    const expiresDate = new Date(baseMs + meta.durationDays * 24 * 60 * 60 * 1000);
    const expiresTs = Timestamp.fromDate(expiresDate);
    const startedTs = Timestamp.fromDate(new Date(nowMs));

    // Preserve referral bonus credits
    const existingBonus = credSnap.exists
      ? Math.max(0, Number(credSnap.data()?.bonusCredits ?? 0))
      : 0;

    // 3. Write immutable captured payment receipt
    tx.set(paymentRef, {
      userId: params.uid,
      planTier: params.planTier,
      planName: meta.planName,
      amountInr: params.amountInr,
      currency: 'INR',
      orderId: params.orderId,
      paymentId: params.paymentId,
      status: 'captured',
      webhookConfirmed: Boolean(params.webhookConfirmed),
      verifiedAt: FieldValue.serverTimestamp(),
      expiresAt: expiresTs,
      createdAt: FieldValue.serverTimestamp(),
    });

    // Update pending order record if present
    tx.set(
      orderRef,
      {
        userId: params.uid,
        planTier: params.planTier,
        planName: meta.planName,
        amountInr: params.amountInr,
        currency: 'INR',
        orderId: params.orderId,
        paymentId: params.paymentId,
        status: 'captured',
        webhookConfirmed: Boolean(params.webhookConfirmed),
        verifiedAt: FieldValue.serverTimestamp(),
        expiresAt: expiresTs,
      },
      { merge: true }
    );

    // 4. Activate subscription in existing `subscriptions/{uid}` collection
    tx.set(
      subRef,
      {
        userId: params.uid,
        planId: 'premium',
        status: 'active',
        billingCycle: params.planTier,
        planName: meta.planName,
        amountInr: params.amountInr,
        orderId: params.orderId,
        paymentId: params.paymentId,
        startedAt: startedTs,
        expiresAt: expiresTs,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    // 5. Sync existing `user_profiles/{uid}` and `usage_credits/{uid}`
    tx.set(
      profileRef,
      {
        userId: params.uid,
        plan: 'premium',
        status: 'active',
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(
      creditsRef,
      {
        userId: params.uid,
        plan: 'premium',
        dailyLimit: params.dailyCredits,
        bonusCredits: existingBonus,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return {
      alreadyProcessed: false,
      expiresAtIso: expiresDate.toISOString(),
      planName: meta.planName,
      webhookConfirmed: Boolean(params.webhookConfirmed),
    };
  });
}

/**
 * Callable Cloud Function: Create a Razorpay order on the server using authoritative pricing.
 */
export const createRazorpayOrder = onCall(
  {
    region: FUNCTIONS_REGION,
    secrets: [razorpayKeyIdSecret, razorpayKeySecret],
    enforceAppCheck: false,
  },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Please sign in before starting payment.');
    }
    if (!request.auth.token?.email_verified) {
      throw new HttpsError('permission-denied', 'Please verify your email address first.');
    }

    const planTier = request.data?.planTier;
    if (!isPlanTier(planTier)) {
      throw new HttpsError('invalid-argument', 'Invalid subscription plan selected.');
    }

    const upiId = request.data?.upiId;
    if (typeof upiId === 'string' && upiId.trim() !== '' && !isValidUpiId(upiId)) {
      throw new HttpsError(
        'invalid-argument',
        'Invalid UPI ID. Please enter a correct UPI ID and try again.'
      );
    }

    const keyId = cleanSecret(razorpayKeyIdSecret.value());
    const keySecret = cleanSecret(razorpayKeySecret.value());
    const gatewayMode = getGatewayMode(keyId);
    if (!keyId || !keySecret || gatewayMode === 'invalid') {
      throw new HttpsError(
        'failed-precondition',
        'Razorpay secrets are not properly configured in Firebase Secret Manager.'
      );
    }

    const planConfig = await getAuthoritativePlanConfig(planTier);
    if (!planConfig.paymentsEnabled) {
      throw new HttpsError('permission-denied', 'Online payments are currently paused by admin.');
    }

    const uid = request.auth.uid;
    const amountPaise = Math.round(planConfig.amountInr) * 100;
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      throw new HttpsError('failed-precondition', 'Selected plan price must be at least ₹1.');
    }
    const safeUid = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'user';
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
        receipt: `rw_${safeUid}_${Date.now()}`,
        notes: {
          uid,
          planTier,
          planName: planConfig.planName,
          amountInr: String(planConfig.amountInr),
          gatewayMode,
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
      throw new HttpsError(
        'internal',
        orderData.error?.description || 'Could not create Razorpay order.'
      );
    }

    // Store initial order record in Firestore so webhooks & audits can track it
    await db.doc(`payments/${orderData.id}`).set({
      userId: uid,
      planTier,
      planName: planConfig.planName,
      amountInr: planConfig.amountInr,
      currency: orderData.currency || 'INR',
      orderId: orderData.id,
      status: 'created',
      createdAt: FieldValue.serverTimestamp(),
    });

    return {
      orderId: orderData.id,
      amount: orderData.amount || amountPaise,
      amountInr: planConfig.amountInr,
      currency: orderData.currency || 'INR',
      planTier,
      planName: planConfig.planName,
      gatewayMode,
      keyId, // Safe publishable key ID (secret NEVER leaves the server)
    };
  }
);

/**
 * Callable Cloud Function: Verify Razorpay payment signature + API confirmation,
 * then atomically activate subscription in Firestore (idempotent against duplicate calls).
 */
export const verifyRazorpayPayment = onCall(
  {
    region: FUNCTIONS_REGION,
    secrets: [razorpayKeyIdSecret, razorpayKeySecret],
    enforceAppCheck: false,
  },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Authentication required.');
    }
    if (!request.auth.token?.email_verified) {
      throw new HttpsError('permission-denied', 'Email verification required.');
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planTier } =
      (request.data || {}) as Record<string, unknown>;

    if (
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_payment_id !== 'string' ||
      typeof razorpay_signature !== 'string' ||
      !isPlanTier(planTier)
    ) {
      throw new HttpsError('invalid-argument', 'Missing payment verification details.');
    }

    const orderId = razorpay_order_id.trim();
    const paymentId = razorpay_payment_id.trim();
    const signature = razorpay_signature.trim();

    if (!/^order_[a-zA-Z0-9]+$/.test(orderId) || !/^pay_[a-zA-Z0-9]+$/.test(paymentId)) {
      throw new HttpsError('invalid-argument', 'Invalid Razorpay order or payment ID format.');
    }

    const keyId = cleanSecret(razorpayKeyIdSecret.value());
    const keySecret = cleanSecret(razorpayKeySecret.value());
    if (!keyId || !keySecret) {
      throw new HttpsError('failed-precondition', 'Razorpay secrets are not configured.');
    }

    // Step 1: Timing-safe HMAC-SHA256 signature verification
    const expectedSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!timingSafeHexEqual(expectedSig, signature)) {
      throw new HttpsError('invalid-argument', 'Payment signature verification failed.');
    }

    // Step 2: Double-verify directly with Razorpay REST API
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const [orderRes, paymentRes] = await Promise.all([
      fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `Basic ${basicAuth}` },
      }),
      fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Basic ${basicAuth}` },
      }),
    ]);

    if (!orderRes.ok || !paymentRes.ok) {
      if (orderRes.status === 401 || paymentRes.status === 401) {
        throw new HttpsError(
          'failed-precondition',
          'Razorpay authentication failed (401). Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Secret Manager match the same mode.'
        );
      }
      if (orderRes.status === 404 || paymentRes.status === 404) {
        throw new HttpsError(
          'not-found',
          'Order or payment not found in current Razorpay mode (404). Verify Test vs Live keys match.'
        );
      }
      throw new HttpsError(
        'unavailable',
        `Could not confirm payment status with Razorpay right now (HTTP ${orderRes.status}/${paymentRes.status}).`
      );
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

    const currentMode = getGatewayMode(keyId);
    if (orderInfo.notes?.gatewayMode && orderInfo.notes.gatewayMode !== currentMode) {
      throw new HttpsError(
        'failed-precondition',
        `Mode mismatch: order created in ${orderInfo.notes.gatewayMode} mode but verified in ${currentMode} mode.`
      );
    }

    if (orderInfo.notes?.uid !== request.auth.uid) {
      throw new HttpsError('permission-denied', 'This payment order does not belong to your account.');
    }
    if (orderInfo.notes?.planTier !== planTier) {
      throw new HttpsError('invalid-argument', 'Plan mismatch detected for this payment.');
    }
    if (paymentInfo.order_id !== orderId) {
      throw new HttpsError('invalid-argument', 'Payment ID does not match order ID.');
    }
    if (paymentInfo.currency !== 'INR' || (paymentInfo.status !== 'captured' && paymentInfo.status !== 'authorized')) {
      throw new HttpsError(
        'failed-precondition',
        `Payment is not completed (status: ${paymentInfo.status || 'unknown'}).`
      );
    }

    const [planConfig, orderSnap] = await Promise.all([
      getAuthoritativePlanConfig(planTier),
      db.doc(`payments/${orderId}`).get(),
    ]);
    const storedAmountInr =
      orderSnap.exists &&
      String(orderSnap.data()?.userId || '') === request.auth.uid &&
      String(orderSnap.data()?.planTier || '') === planTier
        ? Number(orderSnap.data()?.amountInr)
        : NaN;
    const expectedAmountInr =
      Number.isFinite(storedAmountInr) && storedAmountInr > 0
        ? Math.round(storedAmountInr)
        : Math.round(planConfig.amountInr);
    const expectedAmountPaise = expectedAmountInr * 100;
    const paidAmountPaise = Number(paymentInfo.amount ?? 0);
    const orderAmountPaise = Number(orderInfo.amount ?? 0);

    if (
      orderInfo.currency !== 'INR' ||
      !Number.isFinite(orderAmountPaise) ||
      !Number.isFinite(paidAmountPaise) ||
      paidAmountPaise !== orderAmountPaise ||
      orderAmountPaise !== expectedAmountPaise
    ) {
      throw new HttpsError(
        'failed-precondition',
        `Verified payment amount (₹${Math.round(paidAmountPaise / 100)}) does not match the selected plan price (₹${expectedAmountInr}).`
      );
    }

    const verifiedAmountInr = Math.round(paidAmountPaise / 100);
    const gatewayMode = getGatewayMode(keyId);

    // Step 3: Atomic Firestore transaction (prevents duplicate verification/activation)
    const activation = await activateVerifiedSubscriptionTx({
      uid: request.auth.uid,
      orderId,
      paymentId,
      planTier,
      amountInr: verifiedAmountInr,
      dailyCredits: planConfig.dailyCredits,
    });

      return {
        verified: true,
        alreadyProcessed: activation.alreadyProcessed,
        orderId,
        paymentId,
        planTier,
        planName: activation.planName,
        amountInr: verifiedAmountInr,
        expiresAt: activation.expiresAtIso,
        gatewayMode,
        webhookConfirmed: activation.webhookConfirmed,
        status: paymentInfo.status === 'captured' ? 'active' : 'authorized',
      };
  }
);

/**
 * HTTPS Webhook: Reliable fallback activation when user closes browser mid-payment.
 */
export const razorpayWebhook = onRequest(
  {
    region: FUNCTIONS_REGION,
    secrets: [razorpayWebhookSecret],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    const webhookSecret = cleanSecret(razorpayWebhookSecret.value());
    const signature = String(req.headers['x-razorpay-signature'] || '').trim();
    if (!webhookSecret || !signature || !req.rawBody) {
      res.status(400).send('Invalid webhook signature context');
      return;
    }

    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(req.rawBody)
      .digest('hex');

    if (!timingSafeHexEqual(expected, signature)) {
      res.status(401).send('Invalid signature');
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
          /^pay_[a-zA-Z0-9]+$/.test(paymentId) &&
          currency === 'INR' &&
          isPlanTier(planTier) &&
          Number.isFinite(amountPaise) &&
          amountPaise >= 100
        ) {
          const [planConfig, orderSnap] = await Promise.all([
            getAuthoritativePlanConfig(planTier),
            db.doc(`payments/${orderId}`).get(),
          ]);
          const orderBelongsToUser =
            !orderSnap.exists ||
            (String(orderSnap.data()?.userId || '') === uid &&
              String(orderSnap.data()?.planTier || '') === planTier);
          const storedAmountInr =
            orderSnap.exists && orderBelongsToUser
              ? Number(orderSnap.data()?.amountInr)
              : NaN;
          const expectedAmountInr =
            Number.isFinite(storedAmountInr) && storedAmountInr > 0
              ? Math.round(storedAmountInr)
              : Math.round(planConfig.amountInr);
          const expectedAmountPaise = expectedAmountInr * 100;

          if (orderBelongsToUser && amountPaise === expectedAmountPaise) {
            await activateVerifiedSubscriptionTx({
              uid,
              orderId,
              paymentId,
              planTier,
              amountInr: Math.round(amountPaise / 100),
              dailyCredits: planConfig.dailyCredits,
              webhookConfirmed: true,
            });
          } else {
            console.warn('Webhook skipped due to order/amount mismatch:', orderId);
          }
        }
      } else if (eventType === 'payment.failed') {
        const orderId = String(paymentEntity?.order_id || '').trim();
        const reason = String(paymentEntity?.error_description || 'Payment failed').slice(0, 500);
        if (orderId && /^order_[a-zA-Z0-9]+$/.test(orderId)) {
          const orderRef = db.doc(`payments/${orderId}`);
          await db.runTransaction(async (tx) => {
            const snap = await tx.get(orderRef);
            // Never overwrite an already captured payment with a delayed failure event
            if (snap.exists && snap.data()?.status === 'captured') {
              return;
            }
            tx.set(
              orderRef,
              {
                status: 'failed',
                failureReason: reason,
              },
              { merge: true }
            );
          });
        }
      }

      res.status(200).json({ ok: true });
    } catch (err) {
      console.error('Webhook handling error:', err instanceof Error ? err.message : String(err));
      res.status(500).json({ ok: false });
    }
  }
);
