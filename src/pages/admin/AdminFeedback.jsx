import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MessageCircleQuestion,
  Loader2,
  Sparkles,
  Send,
  Trash2,
  Search,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import {
  FEEDBACK_STATUSES,
  feedbackCategoryLabel,
  feedbackPortalLabel,
} from '@/lib/feedbackPortal';
import {
  approveFeedbackReply,
  discardFeedbackReply,
  generateAiFeedbackReply,
  listAllFeedback,
  sendFeedbackReply,
  updateFeedbackStatus,
} from '@/lib/feedbackApi';
import MessageMediaDisplay from '@/components/workspace/MessageMediaDisplay';

function formatWhen(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }), hour: 'numeric', minute: '2-digit' });
}

const meaningful = (v) => (v && !/^[-—\s]+$/.test(String(v)) ? v : '');

export default function AdminFeedback() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [manualReply, setManualReply] = useState('');
  const [aiDraft, setAiDraft] = useState(null);
  const [busy, setBusy] = useState('');

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin-feedback', statusFilter],
    queryFn: () => listAllFeedback({ status: statusFilter }),
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
    staleTime: 0,
  });

  const tickets = data?.feedback || [];
  const pendingAiCount = data?.pending_ai_count || 0;
  const unreadCount = data?.unread_count ?? tickets.filter((t) => t.status === 'open').length;
  const loadError = isError
    ? (error?.response?.data?.error || error?.message || 'Failed to load feedback')
    : null;
  const loadErrorStatus = isError ? (error?.response?.status || error?.status) : null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = !q ? tickets : tickets.filter((t) =>
      t.user_name?.toLowerCase().includes(q)
      || t.user_email?.toLowerCase().includes(q)
      || t.message?.toLowerCase().includes(q)
      || t.subject?.toLowerCase().includes(q),
    );
    return [...base].sort(
      (a, b) => new Date(b.created_date || 0) - new Date(a.created_date || 0),
    );
  }, [tickets, search]);

  const selected = filtered.find((t) => t.id === selectedId) || filtered[0] || null;

  const pendingDraft = (selected?.replies || []).find((r) => r.status === 'pending_approval');

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
      await refetch();
      qc.invalidateQueries({ queryKey: ['admin-feedback'] });
      qc.invalidateQueries({ queryKey: ['my-feedback'] });
    } catch (err) {
      toast({
        title: 'Action failed',
        description: err?.response?.data?.error || err.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusy('');
    }
  };

  const handleGenerateAi = () => {
    if (!selected?.id) return;
    run('ai', async () => {
      const res = await generateAiFeedbackReply(selected.id);
      setAiDraft(res.reply);
    });
  };

  const handleApproveAi = () => {
    const draft = aiDraft || pendingDraft;
    if (!draft?.id || !draft.content?.trim()) return;
    run('approve', async () => {
      await approveFeedbackReply(draft.id, draft.content.trim());
      setAiDraft(null);
      setManualReply('');
    });
  };

  const handleDiscardAi = () => {
    const draft = aiDraft || pendingDraft;
    if (!draft?.id) {
      setAiDraft(null);
      return;
    }
    run('discard', async () => {
      await discardFeedbackReply(draft.id);
      setAiDraft(null);
    });
  };

  const handleManualSend = () => {
    if (!selected?.id || !manualReply.trim()) return;
    run('send', async () => {
      await sendFeedbackReply(selected.id, manualReply.trim());
      setManualReply('');
      setAiDraft(null);
    });
  };

  const activeDraft = aiDraft || pendingDraft;

  return (
    <div className="space-y-6 h-[calc(100vh-8rem)] flex flex-col min-h-[520px]">
      <div className="flex items-start justify-between gap-4 shrink-0">
        <div>
          {/* Daisy: one family (Manrope) — the serif display face + shield icon made this page look like a different app. */}
          <h1 className="text-[20px] sm:text-[28px] font-bold leading-7 sm:leading-9 tracking-[-0.01em] text-ds-text-1">
            Feedback
          </h1>
          <p className="text-[14px] leading-5 text-ds-text-2 mt-1">
            Ask AI questions from users · {tickets.length} {tickets.length === 1 ? 'request' : 'requests'}
            {unreadCount > 0 ? ` · ${unreadCount} unread` : ''}
            {pendingAiCount > 0 ? ` · ${pendingAiCount} AI draft${pendingAiCount === 1 ? '' : 's'} awaiting approval` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="adm-btn adm-press shrink-0"
        >
          {isFetching ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <RefreshCw className="w-4 h-4" aria-hidden />}
          Refresh
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
        <div className="lg:w-80 shrink-0 bg-ds-surface border border-ds-border shadow-ds-1 rounded-[12px] flex flex-col min-h-[420px] lg:min-h-0">
          <div className="p-3 border-b border-border/50 space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search feedback…"
                aria-label="Search feedback"
                className="adm-input pl-8"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="adm-input"
            >
              <option value="all">All statuses</option>
              {FEEDBACK_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[360px] lg:max-h-none">
            {isLoading ? (
              <div className="space-y-2 p-1" role="status" aria-label="Loading feedback">
                {[0, 1, 2].map((i) => <div key={i} className="ds-skel h-[84px] rounded-[8px]" />)}
              </div>
            ) : loadError ? (
              <div className="px-3 py-8 text-center space-y-2">
                <p className="text-sm text-destructive font-medium">Could not load feedback</p>
                <p className="text-xs text-muted-foreground">{loadError}</p>
                {loadErrorStatus === 403 ? (
                  <p className="text-xs text-muted-foreground">
                    Your account can open Admin, but the feedback API rejected access. Redeploy
                    {' '}
                    <code className="text-[12px]">feedback/listAll</code>
                    {' '}
                    on Base44 if this persists after a refresh.
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Retry
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="px-3 py-8 text-center space-y-2">
                <p className="text-sm text-muted-foreground">No Ask AI feedback yet.</p>
                <p className="text-xs text-muted-foreground">
                  Messages from the Ask AI assistant appear here after users submit them. If you
                  already sent a test message, redeploy
                  {' '}
                  <code className="text-[12px]">feedback/submit</code>
                  {' '}
                  and
                  {' '}
                  <code className="text-[12px]">feedback/listAll</code>
                  {' '}
                  on Base44, then click Refresh.
                </p>
              </div>
            ) : (
              filtered.map((ticket) => {
                const hasPending = (ticket.replies || []).some((r) => r.status === 'pending_approval');
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(ticket.id);
                      setAiDraft(null);
                      setManualReply('');
                    }}
                    aria-current={selected?.id === ticket.id ? 'true' : undefined}
                    className={`adm-press w-full text-left px-3 py-3 rounded-[8px] border text-[14px] ${
                      selected?.id === ticket.id
                        ? 'border-[#CBD5E1] bg-ds-surface-2 shadow-[inset_3px_0_0_#0F172A]'
                        : 'border-transparent hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-[14px] text-ds-text-1 ${ticket.status === 'open' ? 'font-semibold' : 'font-medium'}`}>
                        {ticket.user_name || ticket.user_email || 'Unknown user'}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-ds-text-2">
                        {hasPending && <Sparkles className="w-3.5 h-3.5 text-[#B45309]" aria-label="AI draft waiting" />}
                        {formatWhen(ticket.created_date)}
                      </span>
                    </div>
                    <p className="mt-1 text-[14px] leading-5 text-ds-text-1 line-clamp-2">{ticket.message?.trim() || '(No message)'}</p>
                    <p className="mt-1 truncate text-[12px] text-ds-text-2">
                      {[feedbackCategoryLabel(ticket.category), feedbackPortalLabel(ticket.portal)].map(meaningful).filter(Boolean).join(' · ') || 'General'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="flex-1 bg-ds-surface border border-ds-border shadow-ds-1 rounded-[12px] flex flex-col min-h-[420px] lg:min-h-0">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
              <MessageCircleQuestion className="w-5 h-5 mr-2" />
              Select a feedback request
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-border/50 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-foreground">{selected.user_name}</h2>
                    <p className="text-sm text-muted-foreground">{selected.user_email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="ticket-status" className="text-[12px] font-semibold text-ds-text-2">Status</label>
                    <select
                      id="ticket-status"
                      value={selected.status}
                      onChange={(e) => run('status', () => updateFeedbackStatus(selected.id, e.target.value))}
                      disabled={busy === 'status'}
                      aria-label="Ticket status"
                      className="adm-input h-8 w-auto text-[12px]"
                    >
                      {FEEDBACK_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-[12px]">
                  {[meaningful(feedbackCategoryLabel(selected.category)), meaningful(feedbackPortalLabel(selected.portal))].filter(Boolean).map((chip) => (
                    <span key={chip} className="rounded-full bg-ds-surface-2 px-2 py-0.5 font-medium text-ds-text-2">{chip}</span>
                  ))}
                  {selected.page_path ? (
                    <span className="rounded-full bg-ds-surface-2 px-2 py-0.5 font-mono text-ds-text-2">{selected.page_path}</span>
                  ) : null}
                </div>
                {selected.subject && (
                  <p className="text-[16px] font-semibold leading-6 text-ds-text-1">{selected.subject}</p>
                )}
                <p className="rounded-[8px] bg-[#F8FAFC] px-3 py-2 text-[14px] leading-5 text-ds-text-1 whitespace-pre-wrap">{selected.message}</p>
                {selected.media_url && (
                  <MessageMediaDisplay
                    comment={selected}
                    compact
                    variant="light"
                    imageClassName="mt-2 rounded-xl max-h-48 w-full max-w-md object-cover"
                  />
                )}
                {formatWhen(selected.created_date) ? (
                  <p className="text-[12px] text-ds-text-2">Submitted {formatWhen(selected.created_date)}</p>
                ) : null}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {!(selected.replies || []).some((r) => r.status === 'sent') && (
                  <div className="flex h-full min-h-[96px] flex-col items-center justify-center text-center">
                    <MessageCircleQuestion className="h-6 w-6 text-[#94A3B8]" strokeWidth={1.5} aria-hidden />
                    <p className="mt-2 text-[14px] font-semibold text-ds-text-1">No replies yet</p>
                    <p className="text-[12px] text-ds-text-2">Write one below, or generate an AI draft to review first.</p>
                  </div>
                )}
                {(selected.replies || [])
                  .filter((r) => r.status === 'sent')
                  .map((reply) => (
                    <div
                      key={reply.id}
                      className={`rounded-xl border p-3 text-sm ${
                        reply.sender_role === 'admin'
                          ? 'border-primary/30 bg-primary/5 ml-6'
                          : 'border-amber-500/30 bg-amber-500/5 mr-6'
                      }`}
                    >
                      <p className="text-[12px] uppercase tracking-wide text-muted-foreground mb-1">
                        {reply.sender_role === 'admin' ? 'Admin reply' : 'AI reply (approved)'}
                      </p>
                      <p className="whitespace-pre-wrap text-foreground">{reply.content}</p>
                      <p className="text-[12px] text-muted-foreground mt-2">{formatWhen(reply.sent_at || reply.created_date)}</p>
                    </div>
                  ))}
              </div>

              <div className="p-4 border-t border-border/50 space-y-3">
                {activeDraft && (
                  <div className="rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309]">
                      <Sparkles className="w-3.5 h-3.5" />
                      AI draft — edit and approve before sending
                    </div>
                    <textarea
                      rows={5}
                      value={activeDraft.content}
                      onChange={(e) => setAiDraft({ ...activeDraft, content: e.target.value })}
                      className="adm-input h-auto py-2 resize-none"
                    />
                    <div className="flex flex-wrap gap-2 justify-end">
                      <button
                        type="button"
                        onClick={handleDiscardAi}
                        disabled={!!busy}
                        className="adm-btn adm-btn-sm adm-press"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Discard
                      </button>
                      <button
                        type="button"
                        onClick={handleApproveAi}
                        disabled={!!busy || !activeDraft.content?.trim()}
                        className="adm-btn adm-btn-sm adm-btn-primary adm-press"
                      >
                        {busy === 'approve' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                        Approve & send
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block text-[12px] font-semibold text-ds-text-2">
                    Manual reply
                  </label>
                  <textarea
                    rows={4}
                    value={manualReply}
                    onChange={(e) => setManualReply(e.target.value)}
                    placeholder="Type a reply to send directly to the user…"
                    className="adm-input h-auto py-2 resize-none"
                  />
                  <div className="flex flex-wrap gap-2 justify-between">
                    <button
                      type="button"
                      onClick={handleGenerateAi}
                      disabled={!!busy || !!activeDraft}
                      className="adm-btn adm-press"
                    >
                      {busy === 'ai' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      Generate AI reply
                    </button>
                    <button
                      type="button"
                      onClick={handleManualSend}
                      disabled={!!busy || !manualReply.trim()}
                      className="adm-btn adm-btn-primary adm-press"
                    >
                      {busy === 'send' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      Send reply
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}