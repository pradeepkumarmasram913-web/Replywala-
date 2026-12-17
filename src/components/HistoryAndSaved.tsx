import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  Download,
  History,
  Search,
  Sparkles,
  Trash2,
  ChevronDown,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { exportHistoryMarkdownApi } from '../lib/aiClient';
import {
  deleteConversationItem,
  deleteSavedReplyItem,
  fetchSavedReplies,
  fetchUserHistory,
} from '../lib/db';
import {
  AppMode,
  ConversationRecord,
  GeneratedReplyRecord,
  SavedCategory,
  SavedReplyRecord,
} from '../types';
import { WhatsAppButton } from './WhatsAppButton';

interface HistoryViewProps {
  onReuseInStudio?: (inputText: string) => void;
}

const MODE_FILTERS: Array<{ id: 'all' | AppMode; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'generator', label: 'Reply Studio' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'funny', label: 'Funny' },
  { id: 'problem_solver', label: 'Relationship' },
  { id: 'psychology', label: 'Psychology' },
  { id: 'planner', label: 'Gift & Date' },
];

export function HistoryView({ onReuseInStudio }: HistoryViewProps) {
  const { firebaseUser, appLanguage, t } = useAuth();
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [replies, setReplies] = useState<GeneratedReplyRecord[]>([]);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | AppMode>('all');
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!firebaseUser) return;
      try {
        const res = await fetchUserHistory(firebaseUser.uid);
        if (!mounted) return;
        setConversations(res.conversations);
        setReplies(res.replies);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [firebaseUser]);

  const replyMap = useMemo(() => {
    const map = new Map<string, GeneratedReplyRecord>();
    for (const r of replies) {
      map.set(r.conversationId, r);
    }
    return map;
  }, [replies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (modeFilter !== 'all' && c.mode !== modeFilter) return false;
      if (!q) return true;
      const rep = replyMap.get(c.id);
      const replyBlob = rep
        ? `${rep.romanticReply} ${rep.funnyReply} ${rep.emotionalReply} ${rep.smartReply}`.toLowerCase()
        : '';
      return (
        c.title.toLowerCase().includes(q) ||
        c.inputText.toLowerCase().includes(q) ||
        c.situation.toLowerCase().includes(q) ||
        c.language.toLowerCase().includes(q) ||
        (c.summary || '').toLowerCase().includes(q) ||
        replyBlob.includes(q)
      );
    });
  }, [conversations, search, modeFilter, replyMap]);

  const handleDelete = async (id: string) => {
    setActionError('');
    try {
      await deleteConversationItem(id, firebaseUser?.uid);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      setReplies((prev) => prev.filter((r) => r.conversationId !== id));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete conversation.');
    }
  };

  const [exporting, setExporting] = useState(false);
  const handleExport = async () => {
    if (!firebaseUser) return;
    setActionError('');
    setExporting(true);
    try {
      const saved = await fetchSavedReplies(firebaseUser.uid);
      const md = await exportHistoryMarkdownApi({
        conversations: conversations.map((c) => ({
          situation: c.situation,
          language: c.language,
          inputText: c.inputText,
          summary: c.summary || '',
        })),
        savedReplies: saved.map((s) => ({
          category: s.category,
          language: s.language,
          replyText: s.replyText,
          contextSnippet: s.contextSnippet || '',
        })),
      });
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'replywala-export.md';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not export your history right now.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            {t.history.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t.history.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.history.searchPlaceholder}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] text-sm focus:outline-none focus:border-[#6C4CF1]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#26233A] bg-white dark:bg-[#171525] hover:border-[#6C4CF1] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#6C4CF1]" />
            {exporting ? t.history.exportingBtn : t.history.exportBtn}
          </button>
        </div>
      </div>

      {/* Mode Filter Tabs & Result Count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-xl">
          {MODE_FILTERS.map((mf) => (
            <button
              key={mf.id}
              type="button"
              onClick={() => setModeFilter(mf.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                modeFilter === mf.id
                  ? 'bg-[#6C4CF1] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#24213A] dark:hover:text-white'
              }`}
            >
              {mf.label}
            </button>
          ))}
        </div>
        {!loading && (
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'chat' : 'chats'}
          </span>
        )}
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-white dark:bg-[#171525] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-12 text-center">
          <History className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h2 className="font-display text-base font-bold mb-1">{t.history.emptyTitle}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {search || modeFilter !== 'all'
              ? 'No conversations match your current search or filter.'
              : t.history.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((conv) => {
            const rep = replyMap.get(conv.id);
            const isOpen = expandedId === conv.id;
            return (
              <div
                key={conv.id}
                className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : conv.id)}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                      {conv.situation} · {conv.language} · {conv.mode.replace('_', ' ')}
                    </div>
                    <div className="font-display text-sm sm:text-base font-bold text-[#24213A] dark:text-white truncate">
                      {conv.title}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : conv.id)}
                      aria-label="Toggle replies"
                      className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-[#26233A] inline-flex items-center justify-center cursor-pointer"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(conv.id)}
                      aria-label="Delete conversation"
                      className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-[#26233A] text-slate-500 hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-[#26233A] space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-slate-500 mb-1">Original Input</div>
                        <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                          {conv.inputText}
                        </p>
                      </div>
                      {onReuseInStudio && (
                        <button
                          type="button"
                          onClick={() => onReuseInStudio(conv.inputText)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#6C4CF1]/10 hover:bg-[#6C4CF1]/20 text-[#6C4CF1] dark:text-[#A78BFA] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {appLanguage === 'Hindi'
                            ? 'स्टूडियो में खोलें'
                            : appLanguage === 'English'
                            ? 'Reuse in Studio'
                            : 'Studio Mein Kholein'}
                        </button>
                      )}
                    </div>

                    {rep && (
                      <div className="grid sm:grid-cols-2 gap-3">
                        {[
                          { label: 'Romantic', text: rep.romanticReply },
                          { label: 'Funny', text: rep.funnyReply },
                          { label: 'Emotional', text: rep.emotionalReply },
                          { label: 'Smart & Mature', text: rep.smartReply },
                        ]
                          .filter((x) => x.text)
                          .map((item) => {
                            const key = `${conv.id}-${item.label}`;
                            return (
                              <div
                                key={key}
                                className="p-3.5 rounded-xl bg-[#F8F7FF] dark:bg-[#100F1A] border border-slate-200 dark:border-[#2B2742] flex flex-col justify-between gap-2"
                              >
                                <div>
                                  <div className="text-xs font-semibold text-[#6C4CF1] mb-1">
                                    {item.label}
                                  </div>
                                  <p className="text-xs sm:text-sm text-[#24213A] dark:text-slate-100">
                                    {item.text}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(item.text);
                                      setCopiedKey(key);
                                      setTimeout(() => setCopiedKey(null), 1500);
                                    }}
                                    className="text-xs font-medium inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 cursor-pointer"
                                  >
                                    {copiedKey === key ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                                      </>
                                    )}
                                  </button>
                                  <WhatsAppButton text={item.text} compact />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SavedRepliesView() {
  const { firebaseUser, t } = useAuth();
  const [items, setItems] = useState<SavedReplyRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'All' | SavedCategory>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedError, setSavedError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!firebaseUser) return;
      try {
        const res = await fetchSavedReplies(firebaseUser.uid);
        if (mounted) setItems(res);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [firebaseUser]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const catMatch = categoryFilter === 'All' || item.category === categoryFilter;
      const qMatch =
        !q ||
        item.replyText.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.language.toLowerCase().includes(q) ||
        (item.contextSnippet || '').toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [items, categoryFilter, search]);

  const categories: Array<'All' | SavedCategory> = [
    'All',
    'Romantic',
    'Funny',
    'Emotional',
    'Smart',
    'Problem Solver',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#24213A] dark:text-white">
            {t.history.savedTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t.history.savedSubtitle}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.history.savedSearchPlaceholder}
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] text-sm focus:outline-none focus:border-[#6C4CF1]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear saved search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-xl w-fit">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              categoryFilter === cat
                ? 'bg-[#6C4CF1] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#24213A] dark:hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {savedError && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{savedError}</span>
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white dark:bg-[#171525] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-12 text-center">
          <Bookmark className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h2 className="font-display text-base font-bold mb-1">{t.history.savedEmptyTitle}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.history.savedEmptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-[#171525] border border-slate-200/80 dark:border-[#26233A] rounded-2xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  {item.category} · {item.language}
                </div>
                <p className="text-sm text-[#24213A] dark:text-slate-100 leading-relaxed">
                  {item.replyText}
                </p>
                {item.contextSnippet && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 truncate">
                    Context: {item.contextSnippet}
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#26233A] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(item.replyText);
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" /> {t.common.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> {t.common.copy}
                      </>
                    )}
                  </button>
                  <WhatsAppButton text={item.replyText} compact />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setSavedError('');
                    try {
                      await deleteSavedReplyItem(item.id);
                      setItems((prev) => prev.filter((x) => x.id !== item.id));
                    } catch (err) {
                      setSavedError(err instanceof Error ? err.message : 'Could not remove saved reply.');
                    }
                  }}
                  className="text-xs text-slate-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> {t.common.remove}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
