export type LanguageOption =
  | 'Hinglish'
  | 'Hindi'
  | 'English'
  | 'Marathi'
  | 'Gujarati'
  | 'Punjabi'
  | 'Bengali'
  | 'Tamil'
  | 'Telugu'
  | 'Kannada'
  | 'Malayalam';
export type ThemeOption = 'light' | 'dark' | 'system';
export type AppMode = 'generator' | 'romantic' | 'funny' | 'problem_solver' | 'psychology' | 'screenshot' | 'planner' | 'story';
export type SavedCategory = 'Romantic' | 'Funny' | 'Emotional' | 'Smart' | 'Problem Solver';

export type AppView =
  | 'landing'
  | 'login'
  | 'signup'
  | 'dashboard'
  | 'generator'
  | 'romantic'
  | 'funny'
  | 'problem_solver'
  | 'psychology'
  | 'screenshot'
  | 'planner'
  | 'story'
  | 'refer'
  | 'plans'
  | 'history'
  | 'saved'
  | 'profile'
  | 'admin'
  | 'legal';

export interface UserAccount {
  uid: string;
  fullName: string;
  email: string;
  role: 'user' | 'admin';
  ageConfirmed: boolean;
  termsAccepted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  userId: string;
  fullName: string;
  languagePreference: LanguageOption;
  themePreference: ThemeOption;
  plan: 'free' | 'premium';
  status: 'active' | 'suspended';
  totalRepliesGenerated: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsageCredits {
  userId: string;
  plan: 'free' | 'premium';
  dailyLimit: number;
  creditsUsedToday: number;
  bonusCredits: number;
  totalGenerations: number;
  lastResetDate: string;
  lastReferralClaimId?: string;
  updatedAt?: unknown;
}

export interface ReferralCodeRecord {
  code: string;
  ownerUid: string;
  ownerName: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface ReferralRecord {
  id: string;
  refereeUid: string;
  refereeName: string;
  referrerUid: string;
  code: string;
  rewardCredits: number;
  referrerClaimed: boolean;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface ReferralOverview {
  myCode: string;
  referralsMade: ReferralRecord[];
  myClaimedReferral: ReferralRecord | null;
}

export interface PricingConfig {
  freeDailyCredits: number;
  premiumDailyCredits: number;
  freePriceInr: number;
  premiumMonthlyPriceInr: number;
  premiumYearlyPriceInr: number;
  paymentsEnabled: boolean;
  upiId?: string;
  upiPayeeName?: string;
  updatedAt?: unknown;
}

export interface UpgradeRequestRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  planTier: 'monthly' | 'yearly';
  amountInr: number;
  paymentMethod: 'upi' | 'razorpay';
  paymentReference: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface GeneratedRepliesPayload {
  romanticReply: string;
  funnyReply: string;
  emotionalReply: string;
  smartReply: string;
  contextSummary?: string;
}

export interface ConversationRecord {
  id: string;
  userId: string;
  title: string;
  mode: AppMode;
  lastSender?: string;
  situation: string;
  language: LanguageOption;
  inputText: string;
  summary?: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface GeneratedReplyRecord {
  id: string;
  userId: string;
  conversationId: string;
  mode: AppMode;
  situation: string;
  language: LanguageOption;
  romanticReply: string;
  funnyReply: string;
  emotionalReply: string;
  smartReply: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface SavedReplyRecord {
  id: string;
  userId: string;
  category: SavedCategory;
  replyText: string;
  contextSnippet?: string;
  language: LanguageOption;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface FeedbackRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  category: 'Feature Request' | 'Bug Report' | 'AI Quality' | 'General';
  rating: number;
  message: string;
  status: 'open' | 'reviewed' | 'resolved';
  adminNote?: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface ErrorLogRecord {
  id: string;
  userId: string;
  source: string;
  message: string;
  severity: 'info' | 'warning' | 'error';
  createdAt?: { seconds: number; nanoseconds: number } | null;
}
