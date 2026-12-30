import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  increment,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_PRICING, PLAN_DURATION_DAYS, PLAN_LABELS } from './constants';
import {
  AppMode,
  ConversationRecord,
  ErrorLogRecord,
  FeedbackRecord,
  GeneratedRepliesPayload,
  GeneratedReplyRecord,
  LanguageOption,
  PlanTier,
  PricingConfig,
  ReferralOverview,
  ReferralRecord,
  SavedCategory,
  SavedReplyRecord,
  SubscriptionRecord,
  ThemeOption,
  UpgradeRequestRecord,
  UsageCredits,
  UserAccount,
  UserProfile,
} from '../types';

export const ADMIN_EMAIL = 'pradeepkumarmasram913@gmail.com';

export function getTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createClientId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function fetchPricingConfig(): Promise<PricingConfig> {
  const path = 'app_settings/pricing';
  try {
    const snap = await getDoc(doc(db, 'app_settings', 'pricing'));
    if (snap.exists()) {
      return snap.data() as PricingConfig;
    }
    return DEFAULT_PRICING;
  } catch {
    return DEFAULT_PRICING;
  }
}

export async function ensureUserDocuments(
  firebaseUser: User,
  signupMeta?: { fullName?: string; ageConfirmed?: boolean; termsAccepted?: boolean }
): Promise<{
  account: UserAccount;
  profile: UserProfile;
  credits: UsageCredits;
  subscription: SubscriptionRecord;
  isAdmin: boolean;
}> {
  const uid = firebaseUser.uid;
  const today = getTodayYmd();
  const isBootAdmin =
    firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
    firebaseUser.emailVerified;

  const userRef = doc(db, 'users', uid);
  const profRef = doc(db, 'user_profiles', uid);
  const credRef = doc(db, 'usage_credits', uid);
  const subRef = doc(db, 'subscriptions', uid);

  const [pricing, adminSnap, userSnap, profSnap, credSnap, subSnap] = await Promise.all([
    fetchPricingConfig(),
    getDoc(doc(db, 'admins', uid)).catch(() => null),
    getDoc(userRef).catch((err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)),
    getDoc(profRef).catch((err) => handleFirestoreError(err, OperationType.GET, `user_profiles/${uid}`)),
    getDoc(credRef).catch((err) => handleFirestoreError(err, OperationType.GET, `usage_credits/${uid}`)),
    getDoc(subRef).catch((err) => handleFirestoreError(err, OperationType.GET, `subscriptions/${uid}`)),
  ]);

  const isAdmin = isBootAdmin || Boolean(adminSnap?.exists());
  const displayName = (
    signupMeta?.fullName ||
    firebaseUser.displayName ||
    firebaseUser.email?.split('@')[0] ||
    'ReplyWala User'
  ).slice(0, 120);

  const writeTasks: Promise<unknown>[] = [];

  let account: UserAccount;
  if (!userSnap.exists()) {
    account = {
      uid,
      fullName: displayName,
      email: firebaseUser.email || 'user@replywala.app',
      role: isAdmin ? 'admin' : 'user',
      ageConfirmed: signupMeta?.ageConfirmed ?? true,
      termsAccepted: signupMeta?.termsAccepted ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    writeTasks.push(
      setDoc(userRef, account).catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`)
      )
    );
  } else {
    account = userSnap.data() as UserAccount;
  }

  let profile: UserProfile;
  if (!profSnap.exists()) {
    profile = {
      userId: uid,
      fullName: displayName,
      languagePreference: 'Hinglish',
      themePreference: 'light',
      plan: 'free',
      status: 'active',
      totalRepliesGenerated: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    writeTasks.push(
      setDoc(profRef, profile).catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `user_profiles/${uid}`)
      )
    );
  } else {
    profile = profSnap.data() as UserProfile;
  }

  let credits: UsageCredits;
  if (!credSnap.exists()) {
    credits = {
      userId: uid,
      plan: 'free',
      dailyLimit: pricing.freeDailyCredits,
      creditsUsedToday: 0,
      bonusCredits: 0,
      totalGenerations: 0,
      lastResetDate: today,
      updatedAt: serverTimestamp(),
    };
    writeTasks.push(
      setDoc(credRef, credits).catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `usage_credits/${uid}`)
      )
    );
  } else {
    credits = credSnap.data() as UsageCredits;
    if (credits.lastResetDate !== today) {
      writeTasks.push(
        updateDoc(credRef, {
          creditsUsedToday: 0,
          lastResetDate: today,
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `usage_credits/${uid}`))
      );
      credits = { ...credits, creditsUsedToday: 0, lastResetDate: today };
    }
  }

  let subscription: SubscriptionRecord;
  if (!subSnap.exists()) {
    subscription = {
      userId: uid,
      planId: 'free',
      status: 'active',
      billingCycle: 'none',
      updatedAt: serverTimestamp(),
    };
    writeTasks.push(
      setDoc(subRef, subscription).catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `subscriptions/${uid}`)
      )
    );
  } else {
    subscription = subSnap.data() as SubscriptionRecord;
  }

  if (writeTasks.length > 0) {
    await Promise.all(writeTasks);
  }

  return { account, profile, credits, subscription, isAdmin };
}

export function formatExpiryDate(value?: SubscriptionRecord['expiresAt']): string | null {
  if (!value) return null;
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (typeof value === 'object' && 'seconds' in value && typeof value.seconds === 'number') {
    date = new Date(value.seconds * 1000);
  }
  if (!date) return null;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export function getRemainingCredits(credits: UsageCredits | null): number {
  if (!credits) return 0;
  const today = getTodayYmd();
  const usedToday = credits.lastResetDate === today ? credits.creditsUsedToday : 0;
  return Math.max(0, credits.dailyLimit + credits.bonusCredits - usedToday);
}

export async function recordGeneration(params: {
  uid: string;
  mode: AppMode;
  lastSender?: string;
  situation: string;
  language: LanguageOption;
  inputText: string;
  summary?: string;
  replies: GeneratedRepliesPayload;
}): Promise<{ conversationId: string; replyId: string }> {
  const conversationId = createClientId('conv');
  const replyId = createClientId('rep');
  const today = getTodayYmd();

  const title =
    params.inputText.trim().slice(0, 64) + (params.inputText.trim().length > 64 ? '...' : '');

  const credRef = doc(db, 'usage_credits', params.uid);
  const existingCredSnap = await getDoc(credRef).catch(() => null);
  const needsMidnightReset =
    Boolean(existingCredSnap?.exists()) &&
    (existingCredSnap?.data() as UsageCredits | undefined)?.lastResetDate !== today;

  await setDoc(doc(db, 'conversations', conversationId), {
    userId: params.uid,
    title: title || params.situation,
    mode: params.mode,
    lastSender: (params.lastSender || 'Them').slice(0, 40),
    situation: params.situation.slice(0, 120),
    language: params.language,
    inputText: params.inputText.slice(0, 4000),
    summary: (params.summary || '').slice(0, 1000),
    createdAt: serverTimestamp(),
  }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `conversations/${conversationId}`));

  await Promise.all([
    setDoc(doc(db, 'generated_replies', replyId), {
      userId: params.uid,
      conversationId,
      mode: params.mode,
      situation: params.situation.slice(0, 120),
      language: params.language,
      romanticReply: (params.replies.romanticReply || '').slice(0, 2000),
      funnyReply: (params.replies.funnyReply || '').slice(0, 2000),
      emotionalReply: (params.replies.emotionalReply || '').slice(0, 2000),
      smartReply: (params.replies.smartReply || '').slice(0, 2000),
      createdAt: serverTimestamp(),
    }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `generated_replies/${replyId}`)),

    updateDoc(credRef, {
      creditsUsedToday: needsMidnightReset ? 1 : increment(1),
      totalGenerations: increment(1),
      lastResetDate: today,
      updatedAt: serverTimestamp(),
    }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `usage_credits/${params.uid}`)),

    updateDoc(doc(db, 'user_profiles', params.uid), {
      totalRepliesGenerated: increment(1),
      updatedAt: serverTimestamp(),
    }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `user_profiles/${params.uid}`)),
  ]);

  return { conversationId, replyId };
}

export async function saveFavoriteReply(params: {
  uid: string;
  category: SavedCategory;
  replyText: string;
  contextSnippet?: string;
  language: LanguageOption;
}): Promise<string> {
  const savedId = createClientId('fav');
  try {
    await setDoc(doc(db, 'saved_replies', savedId), {
      userId: params.uid,
      category: params.category,
      replyText: params.replyText.slice(0, 2000),
      contextSnippet: (params.contextSnippet || '').slice(0, 300),
      language: params.language,
      createdAt: serverTimestamp(),
    });
    return savedId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `saved_replies/${savedId}`);
  }
}

export async function fetchUserHistory(uid: string): Promise<{
  conversations: ConversationRecord[];
  replies: GeneratedReplyRecord[];
}> {
  try {
    const convQ = query(
      collection(db, 'conversations'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const repQ = query(
      collection(db, 'generated_replies'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const [convSnap, repSnap] = await Promise.all([getDocs(convQ), getDocs(repQ)]);
    const conversations = convSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ConversationRecord, 'id'>),
    }));
    const replies = repSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<GeneratedReplyRecord, 'id'>),
    }));
    return { conversations, replies };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'conversations');
  }
}

export async function deleteConversationItem(conversationId: string, uid?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'conversations', conversationId));
    if (uid) {
      const repQ = query(
        collection(db, 'generated_replies'),
        where('userId', '==', uid),
        where('conversationId', '==', conversationId),
        limit(10)
      );
      const repSnap = await getDocs(repQ).catch(() => null);
      if (repSnap && !repSnap.empty) {
        await Promise.all(repSnap.docs.map((d) => deleteDoc(doc(db, 'generated_replies', d.id))));
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `conversations/${conversationId}`);
  }
}

export async function fetchSavedReplies(uid: string): Promise<SavedReplyRecord[]> {
  try {
    const q = query(
      collection(db, 'saved_replies'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SavedReplyRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'saved_replies');
  }
}

export async function deleteSavedReplyItem(savedId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'saved_replies', savedId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `saved_replies/${savedId}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    fullName?: string;
    languagePreference?: LanguageOption;
    themePreference?: ThemeOption;
  }
): Promise<void> {
  try {
    const profUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.fullName !== undefined) profUpdates.fullName = updates.fullName.slice(0, 120);
    if (updates.languagePreference !== undefined)
      profUpdates.languagePreference = updates.languagePreference;
    if (updates.themePreference !== undefined) profUpdates.themePreference = updates.themePreference;

    await updateDoc(doc(db, 'user_profiles', uid), profUpdates);
    if (updates.fullName !== undefined) {
      await updateDoc(doc(db, 'users', uid), {
        fullName: updates.fullName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `user_profiles/${uid}`);
  }
}

export async function submitFeedback(params: {
  uid: string;
  userName: string;
  userEmail: string;
  category: FeedbackRecord['category'];
  rating: number;
  message: string;
}): Promise<void> {
  const feedbackId = createClientId('fb');
  try {
    await setDoc(doc(db, 'feedback', feedbackId), {
      userId: params.uid,
      userName: params.userName.slice(0, 120),
      userEmail: params.userEmail.slice(0, 254),
      category: params.category,
      rating: Math.min(5, Math.max(1, Math.round(params.rating))),
      message: params.message.slice(0, 1500),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `feedback/${feedbackId}`);
  }
}

export async function logAppError(params: {
  uid: string;
  source: string;
  message: string;
  severity?: 'info' | 'warning' | 'error';
}): Promise<void> {
  const logId = createClientId('log');
  try {
    await setDoc(doc(db, 'error_logs', logId), {
      userId: params.uid,
      source: params.source.slice(0, 80),
      message: params.message.slice(0, 1000),
      severity: params.severity || 'error',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking diagnostic log
  }
}

export const PENDING_REFERRAL_STORAGE_KEY = 'replywala_pending_ref';
export const REFERRAL_REWARD_CREDITS = 5;

export function normalizeReferralCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

export function buildReferralCode(uid: string): string {
  // Deterministic 2-pass hash of full case-sensitive uid -> 8 uppercase base36 chars
  let h1 = 2166136261;
  let h2 = 33554467;
  for (let i = 0; i < uid.length; i += 1) {
    const c = uid.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2654435761) >>> 0;
  }
  const part1 = h1.toString(36).toUpperCase().padStart(4, 'X').slice(-4);
  const part2 = h2.toString(36).toUpperCase().padStart(4, '7').slice(-4);
  return `RW${part1}${part2}`;
}

export async function ensureUserReferralCode(uid: string, fullName: string): Promise<string> {
  const safeName = (fullName || 'ReplyWala User').trim().slice(0, 120) || 'ReplyWala User';
  const primary = buildReferralCode(uid);
  const candidates = [primary, `${primary}2`, `${primary}9`];

  for (const code of candidates) {
    const ref = doc(db, 'referral_codes', code);
    const snap = await getDoc(ref).catch((err) =>
      handleFirestoreError(err, OperationType.GET, `referral_codes/${code}`)
    );
    if (!snap.exists()) {
      await setDoc(ref, {
        code,
        ownerUid: uid,
        ownerName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `referral_codes/${code}`));
      return code;
    }
    const existingData = snap.data() as { ownerUid?: string; ownerName?: string };
    if (existingData.ownerUid === uid) {
      if (existingData.ownerName !== safeName) {
        await updateDoc(ref, {
          ownerName: safeName,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Non-fatal display name sync
        });
      }
      return code;
    }
  }
  return primary;
}

export async function claimPendingReferrerRewards(uid: string): Promise<number> {
  try {
    const q = query(
      collection(db, 'referrals'),
      where('referrerUid', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const unclaimed = snap.docs.filter((d) => (d.data() as { referrerClaimed?: boolean }).referrerClaimed === false);
    if (unclaimed.length === 0) return 0;

    const credRef = doc(db, 'usage_credits', uid);
    const credSnap = await getDoc(credRef);
    if (!credSnap.exists()) return 0;

    let runningBonus = Number((credSnap.data() as UsageCredits).bonusCredits ?? 0);
    let awardedTotal = 0;

    for (const refDoc of unclaimed) {
      const batch = writeBatch(db);
      batch.update(doc(db, 'referrals', refDoc.id), {
        referrerClaimed: true,
        updatedAt: serverTimestamp(),
      });
      runningBonus += REFERRAL_REWARD_CREDITS;
      batch.update(credRef, {
        bonusCredits: runningBonus,
        lastReferralClaimId: refDoc.id,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      awardedTotal += REFERRAL_REWARD_CREDITS;
    }

    return awardedTotal;
  } catch {
    return 0;
  }
}

export async function claimReferralCode(params: {
  refereeUid: string;
  refereeName: string;
  rawCode: string;
}): Promise<{ awardedCredits: number; code: string; referrerName: string }> {
  const code = normalizeReferralCode(params.rawCode);
  if (!/^[A-Z0-9]{6,20}$/.test(code)) {
    throw new Error('Kripya sahi 6-20 character ka Referral Code daalein (e.g. RWXXXX1234).');
  }

  const myReferralRef = doc(db, 'referrals', params.refereeUid);
  const existingClaimSnap = await getDoc(myReferralRef).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `referrals/${params.refereeUid}`)
  );
  if (existingClaimSnap.exists()) {
    throw new Error('Aap apna 1-time referral welcome bonus pehle hi claim kar chuke hain.');
  }

  const codeRef = doc(db, 'referral_codes', code);
  const codeSnap = await getDoc(codeRef).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `referral_codes/${code}`)
  );
  if (!codeSnap.exists()) {
    throw new Error('Yeh referral code invalid hai ya exist nahi karta. Code double-check karein.');
  }

  const codeData = codeSnap.data() as { ownerUid: string; ownerName: string };
  if (codeData.ownerUid === params.refereeUid) {
    throw new Error('Aap apna khud ka referral code apply nahi kar sakte.');
  }

  const credRef = doc(db, 'usage_credits', params.refereeUid);
  const credSnap = await getDoc(credRef).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `usage_credits/${params.refereeUid}`)
  );
  if (!credSnap.exists()) {
    throw new Error('Account credits load nahi ho paaye. Kripya page refresh karke dobara try karein.');
  }

  const currentBonus = Number((credSnap.data() as UsageCredits).bonusCredits ?? 0);
  const safeRefereeName = (params.refereeName || 'Friend').trim().slice(0, 120) || 'Friend';

  try {
    const batch = writeBatch(db);
    batch.set(myReferralRef, {
      refereeUid: params.refereeUid,
      refereeName: safeRefereeName,
      referrerUid: codeData.ownerUid,
      code,
      rewardCredits: REFERRAL_REWARD_CREDITS,
      referrerClaimed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(credRef, {
      bonusCredits: currentBonus + REFERRAL_REWARD_CREDITS,
      lastReferralClaimId: params.refereeUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      awardedCredits: REFERRAL_REWARD_CREDITS,
      code,
      referrerName: codeData.ownerName || 'your friend',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `referrals/${params.refereeUid}`);
  }
}

export async function fetchReferralOverview(
  uid: string,
  fullName: string
): Promise<ReferralOverview> {
  const myCode = await ensureUserReferralCode(uid, fullName);
  const [myClaimSnap, madeSnap] = await Promise.all([
    getDoc(doc(db, 'referrals', uid)).catch(() => null),
    getDocs(query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(50))).catch(
      () => null
    ),
  ]);

  const myClaimedReferral: ReferralRecord | null =
    myClaimSnap && myClaimSnap.exists()
      ? { id: myClaimSnap.id, ...(myClaimSnap.data() as Omit<ReferralRecord, 'id'>) }
      : null;

  const referralsMade: ReferralRecord[] = madeSnap
    ? madeSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
    : [];

  return {
    myCode,
    referralsMade,
    myClaimedReferral,
  };
}

export async function deleteAllUserData(uid: string): Promise<void> {
  const collectionsToPurge = ['conversations', 'generated_replies', 'saved_replies', 'feedback', 'upgrade_requests'];
  for (const colName of collectionsToPurge) {
    try {
      const q = query(collection(db, colName), where('userId', '==', uid), limit(100));
      const snap = await getDocs(q);
      await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, colName, d.id))));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, colName);
    }
  }
  try {
    const codeQ = query(collection(db, 'referral_codes'), where('ownerUid', '==', uid), limit(10));
    const codeSnap = await getDocs(codeQ);
    await Promise.all(codeSnap.docs.map((d) => deleteDoc(doc(db, 'referral_codes', d.id))));
  } catch {
    // Non-blocking referral code cleanup
  }
  // Delete usage_credits before referrals so Firestore rules allow cleaning up referrals/{uid}
  const singleDocs = ['users', 'user_profiles', 'usage_credits', 'subscriptions', 'referrals'];
  for (const colName of singleDocs) {
    try {
      await deleteDoc(doc(db, colName, uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${colName}/${uid}`);
    }
  }
}

export async function submitUpgradeRequest(params: {
  uid: string;
  userName: string;
  userEmail: string;
  planTier: PlanTier;
  amountInr: number;
  paymentMethod: 'upi' | 'razorpay';
  paymentReference: string;
}): Promise<string> {
  const requestId = createClientId('upg');
  try {
    await setDoc(doc(db, 'upgrade_requests', requestId), {
      userId: params.uid,
      userName: params.userName.slice(0, 120),
      userEmail: params.userEmail.slice(0, 254),
      planTier: params.planTier,
      amountInr: Math.max(0, Math.round(params.amountInr)),
      paymentMethod: params.paymentMethod,
      paymentReference: params.paymentReference.trim().slice(0, 120),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return requestId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `upgrade_requests/${requestId}`);
  }
}

export async function fetchUserUpgradeRequests(uid: string): Promise<UpgradeRequestRecord[]> {
  try {
    const q = query(
      collection(db, 'upgrade_requests'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<UpgradeRequestRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'upgrade_requests');
  }
}

export async function fetchUserPayments(uid: string): Promise<import('../types').PaymentRecord[]> {
  try {
    const q = query(
      collection(db, 'payments'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<import('../types').PaymentRecord, 'id'>),
    }));
  } catch {
    // Non-fatal if composite index is still building or user has no payment docs yet
    return [];
  }
}

// Admin Operations
export async function fetchAdminOverview(): Promise<{
  users: UserAccount[];
  profiles: UserProfile[];
  credits: UsageCredits[];
  feedback: FeedbackRecord[];
  upgradeRequests: UpgradeRequestRecord[];
  errorLogs: ErrorLogRecord[];
  pricing: PricingConfig;
}> {
  try {
    const [usersSnap, profSnap, credSnap, fbSnap, upgSnap, logsSnap, pricing] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'user_profiles'), limit(100))),
      getDocs(query(collection(db, 'usage_credits'), limit(100))),
      getDocs(query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'upgrade_requests'), orderBy('createdAt', 'desc'), limit(50))).catch(() => null),
      getDocs(query(collection(db, 'error_logs'), orderBy('createdAt', 'desc'), limit(50))),
      fetchPricingConfig(),
    ]);

    return {
      users: usersSnap.docs.map((d) => d.data() as UserAccount),
      profiles: profSnap.docs.map((d) => d.data() as UserProfile),
      credits: credSnap.docs.map((d) => d.data() as UsageCredits),
      feedback: fbSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackRecord, 'id'>) })),
      upgradeRequests: upgSnap
        ? upgSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UpgradeRequestRecord, 'id'>) }))
        : [],
      errorLogs: logsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ErrorLogRecord, 'id'>) })),
      pricing,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_overview');
  }
}

export async function adminUpdateUserCreditsAndPlan(params: {
  targetUid: string;
  plan: 'free' | 'premium';
  dailyLimit: number;
  bonusCredits: number;
  status: 'active' | 'suspended';
  billingCycle?: 'starter10' | 'mini49' | 'weekly' | 'sprint99' | 'monthly' | 'yearly' | 'none';
  paymentId?: string;
  amountInr?: number;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'usage_credits', params.targetUid), {
      plan: params.plan,
      dailyLimit: params.dailyLimit,
      bonusCredits: params.bonusCredits,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'user_profiles', params.targetUid), {
      plan: params.plan,
      status: params.status,
      updatedAt: serverTimestamp(),
    });
    const subRef = doc(db, 'subscriptions', params.targetUid);
    const subSnap = await getDoc(subRef).catch(() => null);
    if (subSnap?.exists()) {
      const cycle = params.billingCycle ?? (params.plan === 'premium' ? 'monthly' : 'none');
      const subPayload: Record<string, unknown> = {
        planId: params.plan,
        status: params.status === 'active' ? 'active' : 'cancelled',
        billingCycle: cycle,
        updatedAt: serverTimestamp(),
      };
      if (params.plan === 'premium' && cycle !== 'none') {
        const now = Date.now();
        const durationDays = PLAN_DURATION_DAYS[cycle];
        subPayload.planName = PLAN_LABELS[cycle];
        subPayload.startedAt = Timestamp.fromDate(new Date(now));
        subPayload.expiresAt = Timestamp.fromDate(new Date(now + durationDays * 86_400_000));
        if (params.paymentId) subPayload.paymentId = params.paymentId.slice(0, 120);
        if (typeof params.amountInr === 'number') {
          subPayload.amountInr = Math.max(0, Math.round(params.amountInr));
        }
      }
      await updateDoc(subRef, subPayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `usage_credits/${params.targetUid}`);
  }
}

export async function adminReviewUpgradeRequest(params: {
  request: UpgradeRequestRecord;
  decision: 'approved' | 'rejected';
  adminNote?: string;
  premiumDailyCredits: number;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'upgrade_requests', params.request.id), {
      status: params.decision,
      adminNote: (params.adminNote || (params.decision === 'approved' ? 'Pro Plan Activated' : 'Verification pending/rejected')).slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    if (params.decision === 'approved') {
      const existingCredSnap = await getDoc(doc(db, 'usage_credits', params.request.userId)).catch(() => null);
      const existingBonus = existingCredSnap?.exists()
        ? Math.max(0, Number((existingCredSnap.data() as UsageCredits).bonusCredits ?? 0))
        : 0;
      const limitForTier =
        params.request.planTier === 'starter10'
          ? 25
          : params.request.planTier === 'mini49'
          ? 45
          : params.request.planTier === 'weekly'
          ? 60
          : params.request.planTier === 'sprint99'
          ? 80
          : Math.max(10, Math.round(params.premiumDailyCredits));
      await adminUpdateUserCreditsAndPlan({
        targetUid: params.request.userId,
        plan: 'premium',
        dailyLimit: limitForTier,
        bonusCredits: existingBonus,
        status: 'active',
        billingCycle: params.request.planTier,
        paymentId: params.request.paymentReference,
        amountInr: params.request.amountInr,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `upgrade_requests/${params.request.id}`);
  }
}

export async function adminSavePricingConfig(config: Omit<PricingConfig, 'updatedAt'>): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      freeDailyCredits: Math.max(1, Math.round(config.freeDailyCredits)),
      premiumDailyCredits: Math.max(1, Math.round(config.premiumDailyCredits)),
      freePriceInr: Math.max(0, Math.round(config.freePriceInr)),
      premiumMonthlyPriceInr: Math.max(0, Math.round(config.premiumMonthlyPriceInr)),
      premiumYearlyPriceInr: Math.max(0, Math.round(config.premiumYearlyPriceInr)),
      paymentsEnabled: Boolean(config.paymentsEnabled),
      upiId: String(config.upiId || '').trim().slice(0, 100),
      upiPayeeName: String(config.upiPayeeName || 'ReplyWala Pro').trim().slice(0, 100),
      updatedAt: serverTimestamp(),
    };
    if (typeof config.starter10PriceInr === 'number' && Number.isFinite(config.starter10PriceInr)) {
      payload.starter10PriceInr = Math.max(0, Math.round(config.starter10PriceInr));
    }
    if (typeof config.starter10DailyCredits === 'number' && Number.isFinite(config.starter10DailyCredits)) {
      payload.starter10DailyCredits = Math.max(1, Math.round(config.starter10DailyCredits));
    }
    if (typeof config.mini49PriceInr === 'number' && Number.isFinite(config.mini49PriceInr)) {
      payload.mini49PriceInr = Math.max(0, Math.round(config.mini49PriceInr));
    }
    if (typeof config.mini49DailyCredits === 'number' && Number.isFinite(config.mini49DailyCredits)) {
      payload.mini49DailyCredits = Math.max(1, Math.round(config.mini49DailyCredits));
    }
    if (typeof config.weeklyCampusPriceInr === 'number' && Number.isFinite(config.weeklyCampusPriceInr)) {
      payload.weeklyCampusPriceInr = Math.max(0, Math.round(config.weeklyCampusPriceInr));
    }
    if (typeof config.weeklyDailyCredits === 'number' && Number.isFinite(config.weeklyDailyCredits)) {
      payload.weeklyDailyCredits = Math.max(1, Math.round(config.weeklyDailyCredits));
    }
    if (typeof config.sprint99PriceInr === 'number' && Number.isFinite(config.sprint99PriceInr)) {
      payload.sprint99PriceInr = Math.max(0, Math.round(config.sprint99PriceInr));
    }
    if (typeof config.sprint99DailyCredits === 'number' && Number.isFinite(config.sprint99DailyCredits)) {
      payload.sprint99DailyCredits = Math.max(1, Math.round(config.sprint99DailyCredits));
    }
    await setDoc(doc(db, 'app_settings', 'pricing'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'app_settings/pricing');
  }
}

export async function adminUpdateFeedback(
  feedbackId: string,
  status: FeedbackRecord['status'],
  adminNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'feedback', feedbackId), {
      status,
      adminNote: adminNote.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `feedback/${feedbackId}`);
  }
}
