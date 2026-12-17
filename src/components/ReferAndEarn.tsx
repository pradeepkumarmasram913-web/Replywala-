import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Instagram,
  Loader2,
  MessageCircle,
  RefreshCw,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  claimPendingReferrerRewards,
  claimReferralCode,
  fetchReferralOverview,
  normalizeReferralCode,
  REFERRAL_REWARD_CREDITS,
} from '../lib/db';
import { copyReplySafe } from '../lib/socialIntegration';
import { ReferralOverview } from '../types';

interface ReferAndEarnCardProps {
  compact?: boolean;
  onCreditsUpdated?: () => void;
}

export function ReferAndEarnCard({ compact = false, onCreditsUpdated }: ReferAndEarnCardProps) {
  const { firebaseUser, profile, account, appLanguage, refreshUserData } = useAuth();
  const [overview, setOverview] = useState<ReferralOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [friendCode, setFriendCode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState('');

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedIgMsg, setCopiedIgMsg] = useState(false);

  const displayName = profile?.fullName || account?.fullName || firebaseUser?.displayName || 'ReplyWala User';

  const loadOverview = useCallback(
    async (settlePending = false) => {
      if (!firebaseUser) return;
      try {
        if (settlePending) {
          const added = await claimPendingReferrerRewards(firebaseUser.uid);
          if (added > 0) {
            await refreshUserData();
            onCreditsUpdated?.();
            setClaimSuccess(
              appLanguage === 'Hindi'
                ? `बधाई हो! दोस्त जुड़ने पर +${added} मुफ़्त क्रेडिट्स आपके खाते में जुड़ गए!`
                : appLanguage === 'English'
                ? `Awesome! +${added} bonus credits added from friends who joined with your code.`
                : `Badhai ho! Dost ke join karne par +${added} Free Credits aapke account mein add ho gaye!`
            );
          }
        }
        const data = await fetchReferralOverview(firebaseUser.uid, displayName);
        setOverview(data);
      } catch (err) {
        console.error('Failed loading referral overview:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [firebaseUser, displayName, refreshUserData, onCreditsUpdated, appLanguage]
  );

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  const myCode = overview?.myCode || '';
  const inviteLink =
    typeof window !== 'undefined' && myCode
      ? `${window.location.origin}/?ref=${encodeURIComponent(myCode)}`
      : '';

  const shareText =
    appLanguage === 'Hindi'
      ? `अरे! मैं हर WhatsApp और Insta चैट के सही जवाब के लिए ReplyWala इस्तेमाल कर रहा हूँ। मेरे लिंक से जुड़ो और हम दोनों को +${REFERRAL_REWARD_CREDITS} मुफ़्त AI क्रेडिट्स मिलेंगे! कोड: ${myCode} 👉 ${inviteLink}`
      : appLanguage === 'English'
      ? `Hey! I'm using ReplyWala to craft instant Hinglish/Hindi/English replies for WhatsApp & IG chats. Join with my link & we both get +${REFERRAL_REWARD_CREDITS} FREE AI credits! Code: ${myCode} 👉 ${inviteLink}`
      : `Arre! Main har WhatsApp aur Instagram chat ke perfect replies ke liye ReplyWala use kar raha hun. Mere link se join karo aur hum dono ko +${REFERRAL_REWARD_CREDITS} FREE AI credits milenge! Code: ${myCode} 👉 ${inviteLink}`;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const totalBonusEarned =
    (overview?.referralsMade.length ?? 0) * REFERRAL_REWARD_CREDITS +
    (overview?.myClaimedReferral ? REFERRAL_REWARD_CREDITS : 0);

  const handleCopyCode = async () => {
    if (!myCode) return;
    if (await copyReplySafe(myCode)) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    }
  };

  const handleCopyLink = async () => {
    if (!inviteLink) return;
    if (await copyReplySafe(inviteLink)) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1600);
    }
  };

  const handleCopyIgInvite = async () => {
    if (!inviteLink) return;
    if (await copyReplySafe(shareText)) {
      setCopiedIgMsg(true);
      setTimeout(() => setCopiedIgMsg(false), 1800);
    }
  };

  const handleClaimFriendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setClaimError('');
    setClaimSuccess('');
    setClaiming(true);
    try {
      const res = await claimReferralCode({
        refereeUid: firebaseUser.uid,
        refereeName: displayName,
        rawCode: friendCode,
      });
      setFriendCode('');
      setClaimSuccess(
        appLanguage === 'Hindi'
          ? `बधाई हो! कोड ${res.code} लागू हो गया — आपको +${res.awardedCredits} मुफ़्त AI क्रेडिट्स मिल गए!`
          : appLanguage === 'English'
          ? `Success! Code ${res.code} applied — +${res.awardedCredits} bonus credits added to your account.`
          : `Badhai ho! Code ${res.code} apply ho gaya — aapko +${res.awardedCredits} Free Credits mil gaye!`
      );
      await refreshUserData();
      await loadOverview(false);
      onCreditsUpdated?.();
    } catch (err) {
      setClaimError(
        err instanceof Error ? err.message : 'Referral code apply nahi ho saka. Dobara try karein.'
      );
    } finally {
      setClaiming(false);
    }
  };

  const labels = {
    badge:
      appLanguage === 'Hindi'
        ? `रेफ़र करें और +${REFERRAL_REWARD_CREDITS} मुफ़्त क्रेडिट पाएं`
        : appLanguage === 'English'
        ? `Refer & Earn +${REFERRAL_REWARD_CREDITS} Free Credits`
        : `Refer & Earn (+${REFERRAL_REWARD_CREDITS} Free Credits)`,
    title:
      appLanguage === 'Hindi'
        ? 'दोस्त को बुलाएं — दोनों को +5 मुफ़्त क्रेडिट्स!'
        : appLanguage === 'English'
        ? 'Invite Friends — Both Get +5 Free Credits!'
        : 'Dost Ko Invite Karo — Dono Ko +5 Free Credits!',
    desc:
      appLanguage === 'Hindi'
        ? 'अपना लिंक या कोड WhatsApp/Instagram पर शेयर करें। जैसे ही आपका दोस्त जुड़कर ईमेल वेरीफाई करेगा, आप दोनों को +5 मुफ़्त AI रिप्लाई मिलेंगे।'
        : appLanguage === 'English'
        ? 'Share your personal invite link or code on WhatsApp or Instagram. When a friend signs up and verifies their email, you both earn +5 free AI credits.'
        : 'Apna invite link ya code WhatsApp ya Instagram par share karein. Jaise hi aapka dost join karke email verify karega, dono ko +5 Free AI Credits milenge.',
    yourCode:
      appLanguage === 'Hindi'
        ? 'आपका रेफ़रल कोड'
        : appLanguage === 'English'
        ? 'Your Referral Code'
        : 'Aapka Referral Code',
    applyTitle:
      appLanguage === 'Hindi'
        ? 'क्या किसी दोस्त ने कोड भेजा है? (+5 क्रेडिट)'
        : appLanguage === 'English'
        ? 'Have a Friend’s Referral Code? (+5 Free Credits)'
        : 'Dost Ka Referral Code Hai? (+5 Free Credits Paayein)',
    applyPlaceholder:
      appLanguage === 'Hindi'
        ? 'कोड डालें (जैसे RWXXXX1234)'
        : appLanguage === 'English'
        ? 'Enter friend code (e.g. RWXXXX1234)'
        : 'Friend ka code daalein (e.g. RWXXXX1234)',
    applyBtn:
      appLanguage === 'Hindi'
        ? '+5 क्रेडिट क्लेम करें'
        : appLanguage === 'English'
        ? 'Claim +5 Credits'
        : '+5 Credits Paayein',
  };

  return (
    <div
      className={`bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl ${
        compact ? 'p-4 sm:p-5 space-y-4' : 'p-5 sm:p-7 space-y-6'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 text-[#16A34A] dark:text-emerald-300 text-xs font-bold">
            <Gift className="w-3.5 h-3.5" />
            {labels.badge}
          </span>
          <h2
            className={`font-display font-bold text-[#24213A] dark:text-white ${
              compact ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
            }`}
          >
            {labels.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            {labels.desc}
          </p>
        </div>

        {!compact && (
          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => {
              setRefreshing(true);
              loadOverview(true);
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#2B2742] hover:border-[#6C4CF1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0 self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {appLanguage === 'Hindi' ? 'रिवॉर्ड चेक करें' : 'Check New Rewards'}
          </button>
        )}
      </div>

      {/* Shareable Code & 1-Tap Actions */}
      <div className="p-4 rounded-2xl bg-gradient-to-br from-[#F8F7FF] via-white to-emerald-50/40 dark:from-[#12101D] dark:via-[#151324] dark:to-[#101E1A] border border-slate-200/80 dark:border-[#2B2742] space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {labels.yourCode}
            </div>
            {loading ? (
              <div className="h-7 w-36 rounded-lg bg-slate-200/70 dark:bg-[#26233A] animate-pulse mt-1" />
            ) : (
              <div className="font-mono text-xl sm:text-2xl font-bold tracking-wider text-[#6C4CF1] dark:text-[#A78BFA] mt-0.5">
                {myCode}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!myCode}
              onClick={handleCopyCode}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#2B2742] bg-white dark:bg-[#171525] hover:border-[#6C4CF1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Copied Code
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy Code
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!inviteLink}
              onClick={handleCopyLink}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#2B2742] bg-white dark:bg-[#171525] hover:border-[#6C4CF1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Link Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy Invite Link
                </>
              )}
            </button>
          </div>
        </div>

        {inviteLink && (
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-[#0E0D16] border border-slate-200/70 dark:border-[#26233A] rounded-xl px-3 py-2 truncate">
            {inviteLink}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            {appLanguage === 'Hindi'
              ? 'WhatsApp पर भेजें (+5 मुफ़्त)'
              : appLanguage === 'English'
              ? 'Invite on WhatsApp (+5 Free)'
              : 'WhatsApp Par Invite Karein (+5 Free)'}
          </a>

          <button
            type="button"
            disabled={!inviteLink}
            onClick={handleCopyIgInvite}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {copiedIgMsg ? <Check className="w-4 h-4" /> : <Instagram className="w-4 h-4" />}
            {copiedIgMsg
              ? 'IG Invite Copied!'
              : appLanguage === 'Hindi'
              ? 'Instagram स्टोरी/DM कॉपी'
              : 'Copy Instagram Invite'}
          </button>
        </div>
      </div>

      {/* Friend Code Entry OR Claimed Badge */}
      {overview?.myClaimedReferral ? (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
          <span>
            {appLanguage === 'Hindi'
              ? `वेलकम बोनस लागू: कोड ${overview.myClaimedReferral.code} से +${overview.myClaimedReferral.rewardCredits} क्रेडिट मिल चुके हैं।`
              : `Welcome referral bonus claimed (+${overview.myClaimedReferral.rewardCredits} credits via ${overview.myClaimedReferral.code}).`}
          </span>
        </div>
      ) : (
        <form
          onSubmit={handleClaimFriendCode}
          className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#2B2742] space-y-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-[#24213A] dark:text-white">
            <Ticket className="w-4 h-4 text-[#6C4CF1]" />
            {labels.applyTitle}
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={friendCode}
              onChange={(e) => setFriendCode(normalizeReferralCode(e.target.value))}
              placeholder={labels.applyPlaceholder}
              maxLength={20}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#2B2742] text-sm font-mono uppercase tracking-wider focus:outline-none focus:border-[#6C4CF1]"
            />
            <button
              type="submit"
              disabled={claiming || friendCode.trim().length < 6}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5B3CE0] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55 shrink-0"
            >
              {claiming ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {claiming ? 'Applying...' : labels.applyBtn}
            </button>
          </div>
        </form>
      )}

      {claimError && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{claimError}</span>
        </div>
      )}

      {claimSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{claimSuccess}</span>
        </div>
      )}

      {/* Metrics & Recent Invited Friends */}
      {!compact && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/70 dark:border-[#26233A]">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {appLanguage === 'Hindi' ? 'जुड़े हुए दोस्त' : 'Friends Joined'}
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#24213A] dark:text-white mt-1">
                {overview?.referralsMade.length ?? 0}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/70 dark:border-[#26233A]">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {appLanguage === 'Hindi' ? 'बोनस क्रेडिट्स मिले' : 'Bonus Credits Earned'}
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#16A34A] mt-1">
                +{totalBonusEarned}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 p-4 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/70 dark:border-[#26233A]">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {appLanguage === 'Hindi' ? 'प्रति रेफ़रल इनाम' : 'Reward Per Invite'}
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#6C4CF1] dark:text-[#A78BFA] mt-1">
                +{REFERRAL_REWARD_CREDITS}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-[#26233A] pt-4">
            <div className="text-xs font-bold text-[#24213A] dark:text-white flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-[#6C4CF1]" />
              {appLanguage === 'Hindi' ? 'आपके रेफ़रल से जुड़े दोस्त' : 'Friends Joined With Your Code'}
            </div>

            {loading ? (
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#221F35] animate-pulse" />
            ) : !overview || overview.referralsMade.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {appLanguage === 'Hindi'
                  ? 'अभी किसी दोस्त ने आपका कोड इस्तेमाल नहीं किया है। ऊपर WhatsApp बटन से पहला आमंत्रण भेजें!'
                  : 'Abhi kisi dost ne aapka link use nahi kiya hai. Upar WhatsApp button dabakar pehla invite bhejein!'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#26233A]">
                {overview.referralsMade.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="font-medium text-[#24213A] dark:text-white truncate">
                      {item.refereeName}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold shrink-0 ${
                        item.referrerClaimed
                          ? 'bg-emerald-500/15 text-[#16A34A] dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {item.referrerClaimed
                        ? `+${item.rewardCredits} Credits Credited`
                        : 'Pending Settlement'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ReferAndEarnView() {
  const { appLanguage } = useAuth();
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
          {appLanguage === 'Hindi'
            ? 'रेफ़र और कमाएं (+5 मुफ़्त क्रेडिट्स)'
            : appLanguage === 'English'
            ? 'Refer & Earn Free AI Credits'
            : 'Refer & Earn (+5 Free Credits)'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          {appLanguage === 'Hindi'
            ? 'अपने दोस्तों को ReplyWala पर बुलाएं और हर सफल जॉइनिंग पर दोनों +5 मुफ़्त AI क्रेडिट पाएं।'
            : appLanguage === 'English'
            ? 'Invite friends to ReplyWala—every verified signup rewards both of you with +5 free AI credits.'
            : 'Apne doston ko ReplyWala par bulao—har verified signup par dono ko +5 Free AI Credits milenge.'}
        </p>
      </div>

      <ReferAndEarnCard />
    </div>
  );
}
