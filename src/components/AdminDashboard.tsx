import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Loader2,
  RefreshCw,
  Server,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchServerTelemetryApi } from '../lib/aiClient';
import {
  adminReviewUpgradeRequest,
  adminSavePricingConfig,
  adminUpdateFeedback,
  adminUpdateUserCreditsAndPlan,
  fetchAdminOverview,
} from '../lib/db';
import { DEFAULT_PRICING } from '../lib/constants';
import {
  ErrorLogRecord,
  FeedbackRecord,
  PricingConfig,
  UpgradeRequestRecord,
  UsageCredits,
  UserAccount,
  UserProfile,
} from '../types';

type AdminTab = 'users' | 'upgrades' | 'pricing' | 'feedback' | 'logs' | 'server';

export function AdminDashboard() {
  const { isAdmin, refreshPricing, refreshUserData } = useAuth();
  const [tab, setTab] = useState<AdminTab>('users');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [credits, setCredits] = useState<UsageCredits[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [upgradeRequests, setUpgradeRequests] = useState<UpgradeRequestRecord[]>([]);
  const [errorLogs, setErrorLogs] = useState<ErrorLogRecord[]>([]);
  const [pricingForm, setPricingForm] = useState<Omit<PricingConfig, 'updatedAt'>>(DEFAULT_PRICING);
  const [telemetry, setTelemetry] = useState<{
    startedAt: string;
    aiConfigured: boolean;
    gatewayConfigured: boolean;
    gatewayMode?: 'live' | 'test' | 'invalid' | 'none';
    endpointStats: Array<{ endpoint: string; calls: number; errors: number; avgLatencyMs: number }>;
    recentContacts: Array<{ id: string; name: string; email: string; subject: string; message: string; createdAt: string }>;
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [data, srv] = await Promise.all([
        fetchAdminOverview(),
        fetchServerTelemetryApi().catch(() => null),
      ]);
      setUsers(data.users);
      setProfiles(data.profiles);
      setCredits(data.credits);
      setFeedback(data.feedback);
      setUpgradeRequests(data.upgradeRequests);
      setErrorLogs(data.errorLogs);
      if (srv) setTelemetry(srv);
      setPricingForm({
        freeDailyCredits: data.pricing.freeDailyCredits,
        premiumDailyCredits: data.pricing.premiumDailyCredits,
        freePriceInr: data.pricing.freePriceInr,
        premiumMonthlyPriceInr: data.pricing.premiumMonthlyPriceInr,
        premiumYearlyPriceInr: data.pricing.premiumYearlyPriceInr,
        paymentsEnabled: data.pricing.paymentsEnabled,
        upiId: data.pricing.upiId || '',
        upiPayeeName: data.pricing.upiPayeeName || 'ReplyWala Pro',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadData();
  }, [isAdmin]);

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.userId, p])), [profiles]);
  const creditMap = useMemo(() => new Map(credits.map((c) => [c.userId, c])), [credits]);

  const totalGenerations = useMemo(
    () => credits.reduce((acc, c) => acc + (c.totalGenerations || 0), 0),
    [credits]
  );
  const activeUsersCount = useMemo(
    () => profiles.filter((p) => p.status === 'active').length,
    [profiles]
  );
  const pendingUpgradesCount = useMemo(
    () => upgradeRequests.filter((u) => u.status === 'pending').length,
    [upgradeRequests]
  );

  if (!isAdmin) {
    return (
      <div className="bg-white dark:bg-[#171525] border border-red-200 dark:border-red-900/60 rounded-2xl p-8 text-center">
        <Shield className="w-8 h-8 text-red-500 mx-auto mb-2" />
        <h1 className="font-display text-xl font-bold mb-1">Administrator Access Required</h1>
        <p className="text-sm text-slate-500">You do not have permission to view this area.</p>
      </div>
    );
  }

  const handleSaveUserRow = async (
    uid: string,
    plan: 'free' | 'premium',
    dailyLimit: number,
    bonusCredits: number,
    status: 'active' | 'suspended'
  ) => {
    setNotice('');
    try {
      await adminUpdateUserCreditsAndPlan({
        targetUid: uid,
        plan,
        dailyLimit,
        bonusCredits,
        status,
      });
      await Promise.all([loadData(), refreshUserData()]);
      setNotice('User account & credits updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed updating user.');
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      await adminSavePricingConfig(pricingForm);
      await refreshPricing();
      setNotice('Global pricing & credit limits saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed saving pricing.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Manage registered users, daily AI credits, pricing plans, feedback, and error logs.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#26233A] bg-white dark:bg-[#171525] text-xs font-medium inline-flex items-center gap-2 cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
          <div className="text-xs text-slate-500">Total Registered Users</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">{users.length}</div>
        </div>
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
          <div className="text-xs text-slate-500">Active Users</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#16A34A] mt-1">
            {activeUsersCount}
          </div>
        </div>
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
          <div className="text-xs text-slate-500">Total AI Generations</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#6C4CF1] mt-1">
            {totalGenerations}
          </div>
        </div>
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
          <div className="text-xs text-slate-500">Feedback Items</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">{feedback.length}</div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-xl w-fit">
        {[
          { id: 'users' as AdminTab, label: 'Users & Credits' },
          {
            id: 'upgrades' as AdminTab,
            label:
              pendingUpgradesCount > 0
                ? `Upgrade Requests (${pendingUpgradesCount})`
                : 'Upgrade Requests',
          },
          { id: 'pricing' as AdminTab, label: 'Pricing Management' },
          { id: 'feedback' as AdminTab, label: 'Feedback' },
          { id: 'logs' as AdminTab, label: 'Error Logs' },
          { id: 'server' as AdminTab, label: 'Server & Gateway' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
              tab === t.id ? 'bg-[#6C4CF1] text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white dark:bg-[#171525] rounded-2xl border border-slate-200/80 dark:border-[#26233A]">
          <Loader2 className="w-6 h-6 animate-spin text-[#6C4CF1] mx-auto" />
        </div>
      ) : tab === 'users' ? (
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 dark:border-[#26233A] text-slate-500">
              <tr>
                <th className="py-3.5 px-4 font-semibold">User</th>
                <th className="py-3.5 px-4 font-semibold">Plan</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Daily Limit</th>
                <th className="py-3.5 px-4 font-semibold text-right">Bonus</th>
                <th className="py-3.5 px-4 font-semibold text-right">Used Today</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#26233A]">
              {users.map((u) => {
                const prof = profileMap.get(u.uid);
                const cred = creditMap.get(u.uid);
                return (
                  <AdminUserRow
                    key={u.uid}
                    user={u}
                    profile={prof}
                    credit={cred}
                    onSave={handleSaveUserRow}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      ) : tab === 'upgrades' ? (
        <div className="space-y-3">
          {upgradeRequests.length === 0 ? (
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-8 text-center text-sm text-slate-500">
              No subscription upgrade requests submitted yet.
            </div>
          ) : (
            upgradeRequests.map((req) => (
              <AdminUpgradeRequestCard
                key={req.id}
                item={req}
                onReview={async (decision, adminNote) => {
                  setNotice('');
                  setError('');
                  try {
                    await adminReviewUpgradeRequest({
                      request: req,
                      decision,
                      adminNote,
                      premiumDailyCredits: pricingForm.premiumDailyCredits || 200,
                    });
                    await Promise.all([loadData(), refreshUserData()]);
                    setNotice(
                      decision === 'approved'
                        ? `Pro plan activated for ${req.userName} (${req.planTier}).`
                        : `Upgrade request marked as rejected for ${req.userName}.`
                    );
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed reviewing upgrade request.');
                  }
                }}
              />
            ))
          )}
        </div>
      ) : tab === 'pricing' ? (
        <form
          onSubmit={handleSavePricing}
          className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-6 space-y-5 max-w-2xl"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Free Credits Limit</label>
              <input
                type="number"
                value={pricingForm.freeDailyCredits}
                onChange={(e) =>
                  setPricingForm((p) => ({ ...p, freeDailyCredits: Number(e.target.value) }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Premium Daily Credits</label>
              <input
                type="number"
                value={pricingForm.premiumDailyCredits}
                onChange={(e) =>
                  setPricingForm((p) => ({ ...p, premiumDailyCredits: Number(e.target.value) }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Premium Monthly (₹ INR)</label>
              <input
                type="number"
                value={pricingForm.premiumMonthlyPriceInr}
                onChange={(e) =>
                  setPricingForm((p) => ({ ...p, premiumMonthlyPriceInr: Number(e.target.value) }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Premium Yearly (₹ INR)</label>
              <input
                type="number"
                value={pricingForm.premiumYearlyPriceInr}
                onChange={(e) =>
                  setPricingForm((p) => ({ ...p, premiumYearlyPriceInr: Number(e.target.value) }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                UPI ID for Direct Payments (e.g. yourname@upi)
              </label>
              <input
                type="text"
                value={pricingForm.upiId || ''}
                onChange={(e) =>
                  setPricingForm((p) => ({ ...p, upiId: e.target.value }))
                }
                placeholder="yourname@okaxis"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">UPI Payee Display Name</label>
              <input
                type="text"
                value={pricingForm.upiPayeeName || ''}
                onChange={(e) =>
                  setPricingForm((p) => ({ ...p, upiPayeeName: e.target.value }))
                }
                placeholder="ReplyWala Pro"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-sm"
              />
            </div>
          </div>

          {telemetry?.gatewayConfigured && !pricingForm.paymentsEnabled && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200">
              Razorpay keys are configured on the server ({telemetry.gatewayMode === 'test' ? 'Test Mode' : 'Live Mode'}). Enable the checkbox below and click Save so users see the Pay Online button.
            </div>
          )}

          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={pricingForm.paymentsEnabled}
              onChange={(e) =>
                setPricingForm((p) => ({ ...p, paymentsEnabled: e.target.checked }))
              }
            />
            <span>Enable Online Gateway Checkout (Razorpay when keys configured; UPI always works when UPI ID is set)</span>
          </label>

          <button
            type="submit"
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#6C4CF1] text-white text-xs font-semibold cursor-pointer"
          >
            Save Pricing Configuration
          </button>
        </form>
      ) : tab === 'feedback' ? (
        <div className="space-y-3">
          {feedback.length === 0 ? (
            <div className="bg-white dark:bg-[#171525] rounded-2xl p-8 text-center text-sm text-slate-500">
              No feedback submitted yet.
            </div>
          ) : (
            feedback.map((item) => (
              <AdminFeedbackCard
                key={item.id}
                item={item}
                onUpdate={async (status, note) => {
                  setNotice('');
                  setError('');
                  try {
                    await adminUpdateFeedback(item.id, status, note);
                    await loadData();
                    setNotice('Feedback status updated.');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to update feedback.');
                  }
                }}
              />
            ))
          )}
        </div>
      ) : tab === 'logs' ? (
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl overflow-x-auto">
          {errorLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No error logs recorded.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-[#26233A] text-slate-500">
                <tr>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Message</th>
                  <th className="py-3 px-4">User ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#26233A]">
                {errorLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 font-medium">{log.source}</td>
                    <td className="py-3 px-4">{log.severity}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{log.message}</td>
                    <td className="py-3 px-4 font-mono text-slate-400">{log.userId.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
              <div className="text-xs text-slate-500">Gemini AI Backend</div>
              <div className="font-display text-lg font-bold mt-1 flex items-center gap-2">
                <Server className="w-4 h-4 text-[#6C4CF1]" />
                {telemetry?.aiConfigured ? 'Connected' : 'Not Configured'}
              </div>
            </div>
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
              <div className="text-xs text-slate-500">Razorpay Gateway Secrets</div>
              <div className="font-display text-lg font-bold mt-1">
                {telemetry?.gatewayMode === 'live'
                  ? 'Configured (Live Mode)'
                  : telemetry?.gatewayMode === 'test'
                  ? 'Configured (Test Mode)'
                  : telemetry?.gatewayMode === 'invalid'
                  ? 'Invalid / Incomplete Keys'
                  : telemetry?.gatewayConfigured
                  ? 'Configured'
                  : 'Not Configured'}
              </div>
              {!telemetry?.gatewayConfigured && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Add RAZORPAY_KEY_ID (rzp_test_ / rzp_live_) &amp; RAZORPAY_KEY_SECRET in hosting env vars and redeploy.
                </p>
              )}
            </div>
            <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
              <div className="text-xs text-slate-500">Server Uptime Since</div>
              <div className="font-mono text-xs mt-2 text-slate-600 dark:text-slate-300">
                {telemetry?.startedAt ? new Date(telemetry.startedAt).toLocaleString() : '—'}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
            <h2 className="font-display text-sm font-bold mb-3">AI Endpoint Metrics</h2>
            {!telemetry?.endpointStats?.length ? (
              <p className="text-xs text-slate-500">No AI requests recorded since server start.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-[#26233A] text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Endpoint</th>
                    <th className="py-2.5 px-4 text-right">Calls</th>
                    <th className="py-2.5 px-4 text-right">Errors</th>
                    <th className="py-2.5 pl-4 text-right">Avg Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#26233A]">
                  {telemetry.endpointStats.map((s) => (
                    <tr key={s.endpoint}>
                      <td className="py-2.5 pr-4 font-mono">{s.endpoint}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums">{s.calls}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums">{s.errors}</td>
                      <td className="py-2.5 pl-4 text-right tabular-nums">{s.avgLatencyMs} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5">
            <h2 className="font-display text-sm font-bold mb-3">Recent Public Contact Inquiries</h2>
            {!telemetry?.recentContacts?.length ? (
              <p className="text-xs text-slate-500">No contact inquiries received yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#26233A]">
                {telemetry.recentContacts.map((c) => (
                  <div key={c.id} className="py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {c.name} ({c.email}) · {c.subject}
                      </span>
                      <span className="font-mono text-slate-400">{c.id}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{c.message}</p>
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

function AdminUserRow({
  user,
  profile,
  credit,
  onSave,
}: {
  user: UserAccount;
  profile?: UserProfile;
  credit?: UsageCredits;
  onSave: (
    uid: string,
    plan: 'free' | 'premium',
    dailyLimit: number,
    bonusCredits: number,
    status: 'active' | 'suspended'
  ) => Promise<void>;
}) {
  const [plan, setPlan] = useState<'free' | 'premium'>(credit?.plan || 'free');
  const [status, setStatus] = useState<'active' | 'suspended'>(profile?.status || 'active');
  const [dailyLimit, setDailyLimit] = useState(credit?.dailyLimit ?? 10);
  const [bonusCredits, setBonusCredits] = useState(credit?.bonusCredits ?? 0);
  const [saving, setSaving] = useState(false);

  return (
    <tr>
      <td className="py-3 px-4">
        <div className="font-medium text-[#24213A] dark:text-white">{user.fullName}</div>
        <div className="text-xs text-slate-500">{user.email}</div>
      </td>
      <td className="py-3 px-4">
        <select
          value={plan}
          onChange={(e) => setPlan(e.target.value as 'free' | 'premium')}
          className="px-2 py-1 rounded-lg bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs"
        >
          <option value="free">Free</option>
          <option value="premium">Premium</option>
        </select>
      </td>
      <td className="py-3 px-4">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as 'active' | 'suspended')}
          className="px-2 py-1 rounded-lg bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs"
        >
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </td>
      <td className="py-3 px-4 text-right">
        <input
          type="number"
          value={dailyLimit}
          onChange={(e) => setDailyLimit(Number(e.target.value))}
          className="w-20 px-2 py-1 rounded-lg bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs text-right tabular-nums"
        />
      </td>
      <td className="py-3 px-4 text-right">
        <input
          type="number"
          value={bonusCredits}
          onChange={(e) => setBonusCredits(Number(e.target.value))}
          className="w-20 px-2 py-1 rounded-lg bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs text-right tabular-nums"
        />
      </td>
      <td className="py-3 px-4 text-right tabular-nums">{credit?.creditsUsedToday ?? 0}</td>
      <td className="py-3 px-4 text-right">
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await onSave(user.uid, plan, dailyLimit, bonusCredits, status);
            setSaving(false);
          }}
          className="px-3 py-1.5 rounded-lg bg-[#6C4CF1] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving' : 'Save'}
        </button>
      </td>
    </tr>
  );
}

function AdminFeedbackCard({
  item,
  onUpdate,
}: {
  item: FeedbackRecord;
  onUpdate: (status: FeedbackRecord['status'], note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<FeedbackRecord['status']>(item.status);
  const [note, setNote] = useState(item.adminNote || '');
  const [saving, setSaving] = useState(false);

  return (
    <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          <strong>{item.userName}</strong> ({item.userEmail}) · {item.category} · Rating {item.rating}/5
        </span>
        <span className="capitalize font-semibold text-[#6C4CF1]">{item.status}</span>
      </div>
      <p className="text-sm text-[#24213A] dark:text-slate-100">{item.message}</p>
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as FeedbackRecord['status'])}
          className="px-3 py-1.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs"
        >
          <option value="open">Open</option>
          <option value="reviewed">Reviewed</option>
          <option value="resolved">Resolved</option>
        </select>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Admin note..."
          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs"
        />
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onUpdate(status, note);
            } finally {
              setSaving(false);
            }
          }}
          className="px-4 py-1.5 rounded-xl bg-[#6C4CF1] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Updating...' : 'Update'}
        </button>
      </div>
    </div>
  );
}

function AdminUpgradeRequestCard({
  item,
  onReview,
}: {
  item: UpgradeRequestRecord;
  onReview: (decision: 'approved' | 'rejected', adminNote: string) => Promise<void>;
}) {
  const [note, setNote] = useState(item.adminNote || '');
  const [submitting, setSubmitting] = useState(false);

  const badgeClass =
    item.status === 'approved'
      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
      : item.status === 'rejected'
        ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
        : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';

  return (
    <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] inline-flex items-center justify-center">
            <Crown className="w-4 h-4" />
          </span>
          <div>
            <div className="text-sm font-semibold text-[#24213A] dark:text-white">
              {item.userName}{' '}
              <span className="text-xs font-normal text-slate-500">({item.userEmail})</span>
            </div>
            <div className="text-xs text-slate-500">
              {item.planTier === 'starter10'
                ? 'Trial Pass (1 Day)'
                : item.planTier === 'mini49'
                ? 'Weekend Pass (3 Days)'
                : item.planTier === 'weekly'
                ? 'Campus Pass (7 Days)'
                : item.planTier === 'sprint99'
                ? 'Power Pass (14 Days)'
                : item.planTier === 'yearly'
                ? 'Yearly Pro'
                : 'Monthly Pro'}{' '}
              · ₹{item.amountInr} ·{' '}
              <span className="uppercase font-medium">{item.paymentMethod}</span>
            </div>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full border text-xs font-semibold capitalize ${badgeClass}`}>
          {item.status}
        </span>
      </div>

      <div className="px-3.5 py-2.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200/80 dark:border-[#2B2742] text-xs flex flex-wrap items-center justify-between gap-2">
        <span className="text-slate-500">UTR / Payment Reference:</span>
        <span className="font-mono font-semibold text-[#24213A] dark:text-white select-all">
          {item.paymentReference}
        </span>
      </div>

      {item.status === 'pending' ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional admin note (e.g. Verified UTR)..."
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] text-xs"
          />
          <button
            type="button"
            disabled={submitting}
            onClick={async () => {
              setSubmitting(true);
              await onReview('approved', note);
              setSubmitting(false);
            }}
            className="px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Processing...' : 'Approve & Activate Pro'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={async () => {
              setSubmitting(true);
              await onReview('rejected', note);
              setSubmitting(false);
            }}
            className="px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      ) : (
        item.adminNote && (
          <div className="text-xs text-slate-500">
            Admin note: <span className="text-slate-700 dark:text-slate-300">{item.adminNote}</span>
          </div>
        )
      )}
    </div>
  );
}
