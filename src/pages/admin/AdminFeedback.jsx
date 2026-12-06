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
} from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import StatusBadge from '@/components/StatusBadge';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  feedbackCategoryLabel,
  feedbackPortalLabel,
  feedbackStatusLabel,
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
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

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
    <div className="space-y-5 h-[calc(100vh-7rem)] flex flex-col min-h-[520px]">
      <div className="flex items-start justify-between gap-4 shrink-0">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-primary" />
            Feedback
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Ask AI questions from users · {tickets.length} {tickets.length === 1 ? 'request' : 'requests'}
            {unreadCount > 0 ? ` · ${unreadCount} unread` : ''}
            {pendingAiCount > 0 ? ` · ${pendingAiCount} AI draft${pendingAiCount === 1 ? '' : 's'} awaiting approval` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-60"
        >
          {isFetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          Refresh
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
        <div className="lg:w-80 shrink-0 bg-card border border-border/60 rounded-xl flex flex-col min-h-[420px] lg:min-h-0">
          <div className="p-3 border-b border-border/50 space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search feedback…"
                className="w-full pl-8 pr-3 py-2 text-sm bg-secondary border border-border rounded-lg"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-secondary border border-border rounded-lg"
            >
              <option value="all">All statuses</option>
              {FEEDBACK_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {isLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
              </div>
            ) : loadError ? (
              <div className="px-3 py-8 text-center space-y-2">
                <p className="text-sm text-destructive font-medium">Could not load feedback</p>
                <p className="text-xs text-muted-foreground">{loadError}</p>
                {loadErrorStatus === 403 ? (
                  <p className="text-xs text-muted-foreground/80">
                    Your account can open Admin, but the feedback API rejected access. Redeploy
                    {' '}
                    <code className="text-[10px]">feedback/listAll</code>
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
                <p className="text-xs text-muted-foreground/80">
                  Messages from the Ask AI assistant appear here after users submit them. If you
                  already sent a test message, redeploy
                  {' '}
                  <code className="text-[10px]">feedback/submit</code>
                  {' '}
                  and
                  {' '}
                  <code className="text-[10px]">feedback/listAll</code>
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
                    className={`w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                      selected?.id === ticket.id
                        ? 'border-primary/40 bg-primary/10'
                        : 'border-transparent hover:bg-secondary/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground truncate">
                        {ticket.user_name || ticket.user_email}
                      </span>
                      {hasPending && <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {ticket.user_email}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {[feedbackCategoryLabel(ticket.category), feedbackPortalLabel(ticket.portal)]
                        .filter((v) => v && !/^[-—\s]+$/.test(String(v)))
                        .join(' · ') || 'General'}
                    </p>
                    <p className="text-[10px] text-muted-foreground/80 mt-0.5">
                      {formatWhen(ticket.created_date)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{ticket.message?.trim() || '(No message)'}</p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="flex-1 bg-card border border-border/60 rounded-xl flex flex-col min-h-[420px] lg:min-h-0">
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
                    <StatusBadge status={feedbackStatusLabel(selected.status)} />
                    <select
                      value={selected.status}
                      onChange={(e) => run('status', () => updateFeedbackStatus(selected.id, e.target.value))}
                      disabled={busy === 'status'}
                      className="text-xs px-2 py-1 bg-secondary border border-border rounded-md"
                    >
                      {FEEDBACK_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                    {feedbackCategoryLabel(selected.category)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                    {feedbackPortalLabel(selected.portal)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-secondary text-muted-foreground font-mono">
                    {selected.page_path || '/'}
                  </span>
                </div>
                {selected.subject && (
                  <p className="text-sm font-medium text-foreground">{selected.subject}</p>
                )}
                <p className="text-sm text-foreground whitespace-pre-wrap">{selected.message}</p>
                {selected.media_url && (
                  <MessageMediaDisplay
                    comment={selected}
                    compact
                    variant="light"
                    imageClassName="mt-2 rounded-xl max-h-48 w-full max-w-md object-cover"
                  />
                )}
                <p className="text-[11px] text-muted-foreground">
                  Submitted {formatWhen(selected.created_date)}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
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
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                        {reply.sender_role === 'admin' ? 'Admin reply' : 'AI reply (approved)'}
                      </p>
                      <p className="whitespace-pre-wrap text-foreground">{reply.content}</p>
                      <p className="text-[10px] text-muted-foreground mt-2">{formatWhen(reply.sent_at || reply.created_date)}</p>
                    </div>
                  ))}
              </div>

              <div className="p-4 border-t border-border/50 space-y-3">
                {activeDraft && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      AI draft — edit and approve before sending
                    </div>
                    <textarea
                      rows={5}
                      value={activeDraft.content}
                      onChange={(e) => setAiDraft({ ...activeDraft, content: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-card border border-border rounded-lg resize-none"
                    />
                    <div className="flex flex-wrap gap-2 justify-end">
                      <button
                        type="button"
                        onClick={handleDiscardAi}
                        disabled={!!busy}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-secondary"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Discard
                      </button>
                      <button
                        type="button"
                        onClick={handleApproveAi}
                        disabled={!!busy || !activeDraft.content?.trim()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                      >
                        {busy === 'approve' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                        Approve & send
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Manual reply
                  </label>
                  <textarea
                    rows={4}
                    value={manualReply}
                    onChange={(e) => setManualReply(e.target.value)}
                    placeholder="Type a reply to send directly to the user…"
                    className="w-full px-3 py-2 text-sm bg-secondary border border-border rounded-lg resize-none"
                  />
                  <div className="flex flex-wrap gap-2 justify-between">
                    <button
                      type="button"
                      onClick={handleGenerateAi}
                      disabled={!!busy || !!activeDraft}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-amber-500/40 text-amber-400 hover:bg-amber-500/10 disabled:opacity-50"
                    >
                      {busy === 'ai' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      Generate AI reply
                    </button>
                    <button
                      type="button"
                      onClick={handleManualSend}
                      disabled={!!busy || !manualReply.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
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