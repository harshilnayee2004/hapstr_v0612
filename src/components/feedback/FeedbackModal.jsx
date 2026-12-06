import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Bug, GitBranch, History, Loader2, MessageCircle, Sparkles, Trash2 } from 'lucide-react';

const QUICK_PROMPT_ICONS = { Bug, GitBranch, Sparkles, Trash2, MessageCircle };
import { useAuth } from '@/lib/AuthContext';
import { toast } from '@/components/ui/use-toast';
import {
  detectFeedbackPortal,
  feedbackCategoryLabel,
  feedbackStatusLabel,
} from '@/lib/feedbackPortal';
import {
  listMyFeedback,
  markFeedbackRead,
  submitFeedback,
} from '@/lib/feedbackApi';
import { ASK_AI_RAINBOW_CSS, QUICK_PROMPTS } from '@/components/feedback/askAiStyles';
import MessageComposer from '@/components/workspace/MessageComposer';
import MessageMediaDisplay from '@/components/workspace/MessageMediaDisplay';
import { defaultContentForMedia, isVoiceOnlyComment } from '@/lib/messageMedia';

const WELCOME = "Hi! I'm your in-app AI assistant. Ask about a bug, workflow, or feature idea — I'll send it straight to Feedback Admin.";

function formatWhen(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

function ChatBubble({ role, children, media = null }) {
  const isUser = role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/30 to-violet-500/30 border border-primary/30 flex items-center justify-center shrink-0 mr-2 mt-0.5">
          <Bot className="w-3.5 h-3.5 text-primary" />
        </div>
      )}
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
          isUser
            ? 'bg-primary text-white rounded-tr-md shadow-md shadow-primary/20'
            : 'bg-white/8 text-slate-100 border border-white/10 rounded-tl-md backdrop-blur-sm'
        }`}
      >
        {children}
        {media?.media_url && (
          <MessageMediaDisplay
            comment={{
              content: typeof children === 'string' ? children : '',
              ...media,
            }}
            compact
            variant={isUser ? 'onPrimary' : 'dark'}
            imageClassName="mt-2 rounded-xl max-h-36 w-full object-cover"
          />
        )}
      </div>
    </div>
  );
}

export default function FeedbackModal({
  pagePath,
  onClose,
  unreadCount = 0,
  dragHandleProps = null,
  launchContext = null,
}) {
  const { user, isAuthenticated } = useAuth();
  const qc = useQueryClient();
  const bottomRef = useRef(null);
  const composerInputId = 'ask-ai-composer-input';

  const [view, setView] = useState('chat');
  const [messages, setMessages] = useState([{ role: 'assistant', content: WELCOME }]);
  const [input, setInput] = useState('');
  const [category, setCategory] = useState(null);
  const [pendingMessage, setPendingMessage] = useState('');
  const [pendingMedia, setPendingMedia] = useState(null);
  const [guestStep, setGuestStep] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const portal = detectFeedbackPortal(pagePath);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['my-feedback'],
    queryFn: listMyFeedback,
    enabled: isAuthenticated,
  });

  const tickets = data?.feedback || [];
  const selected = tickets.find((t) => t.id === selectedId) || tickets[0] || null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, view, submitting]);

  useEffect(() => {
    if (selected?.has_unread_reply && selected.id) {
      markFeedbackRead(selected.id)
        .then(() => qc.invalidateQueries({ queryKey: ['my-feedback'] }))
        .catch(() => {});
    }
  }, [selected?.id, selected?.has_unread_reply, qc]);

  const showQuickPrompts = useMemo(
    () => view === 'chat' && !category && !submitting && !guestStep && messages.length <= 2,
    [view, category, submitting, guestStep, messages.length],
  );

  const appendAssistant = (content) => {
    setMessages((prev) => [...prev, { role: 'assistant', content }]);
  };

  const appendUser = (content, media = null) => {
    setMessages((prev) => [...prev, { role: 'user', content, media }]);
  };

  const focusComposer = () => {
    window.requestAnimationFrame(() => {
      document.getElementById(composerInputId)?.focus();
    });
  };

  const crmGuidanceMessage = (mode) => {
    if (mode === 'import') {
      return (
        "Great — let's set up CRM import.\n\n" +
        "Please share:\n" +
        "1) Which CRM you're using (Salesforce, KV Core, HubSpot, etc.)\n" +
        '2) Whether you can provide an API token/OAuth access\n' +
        '3) If you prefer CSV upload instead of direct sync\n' +
        '4) Any required fields to map (name, email, stage, notes)\n\n' +
        "I'll guide you step-by-step so we can connect it correctly."
      );
    }

    return (
      "Perfect — let's prepare your export.\n\n" +
      "Tell me what you need from this platform:\n" +
      '1) Which insights to export (intent score, blockers, timeline, family notes)\n' +
      '2) Preferred format (CSV, CRM sync, or both)\n' +
      '3) How often you want exports (one-time, daily, weekly)\n' +
      '4) Any target CRM fields we should match\n\n' +
      "I'll help structure the export to fit your workflow."
    );
  };

  const submitTicket = async ({ name, email, message, ticketCategory, media = null }) => {
    setSubmitting(true);
    try {
      const mediaFields = media?.media_url ? media : {};
      const safeEmail = String(email || '').trim().toLowerCase();
      const safeName = String(name || '').trim()
        || (safeEmail.includes('@') ? safeEmail.split('@')[0] : '')
        || 'User';
      if (!safeEmail) {
        throw new Error('Please sign in again or provide an email so Feedback Admin can reply.');
      }
      const res = await submitFeedback({
        user_name: safeName,
        user_email: safeEmail,
        category: ticketCategory || 'general',
        subject: feedbackCategoryLabel(ticketCategory || 'general'),
        message,
        portal,
        page_path: pagePath,
        ...mediaFields,
      });
      if (!res?.feedback?.id && !res?.id) {
        throw new Error('Feedback Admin did not confirm the message. Please try again.');
      }
      appendAssistant(
        "Perfect — I've sent that to Feedback Admin. You'll get a reply here once someone responds. Anything else I can help with?",
      );
      setCategory(null);
      setPendingMessage('');
      setPendingMedia(null);
      setGuestStep(null);
      if (isAuthenticated) {
        await refetch();
        qc.invalidateQueries({ queryKey: ['admin-feedback'] });
        qc.invalidateQueries({ queryKey: ['my-feedback'] });
        qc.invalidateQueries({ queryKey: ['my-feedback-unread'] });
      }
    } catch (err) {
      appendAssistant(
        `Hmm, I couldn't send that just now. ${err?.response?.data?.error || err.message || 'Please try again in a moment.'}`,
      );
      toast({
        title: 'Could not send message',
        description: err?.response?.data?.error || err.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickPrompt = (prompt) => {
    setCategory(prompt.category);
    appendUser(prompt.label);
    appendAssistant('Got it. Describe what happened or what you need — attach a screenshot or file if it helps.');
    focusComposer();
  };

  useEffect(() => {
    if (!launchContext?.launchedAt) return;
    const mode =
      launchContext.mode === 'import' ? 'import' : launchContext.mode === 'export' ? 'export' : null;
    if (!mode) return;

    setView('chat');
    setCategory('general');
    setPendingMessage('');
    setPendingMedia(null);
    setGuestStep(null);
    appendAssistant(crmGuidanceMessage(mode));
    focusComposer();
  }, [launchContext?.launchedAt]);

  const handleComposerSend = async (rawText, mediaFields = {}) => {
    if (submitting) return;

    const hasMedia = Boolean(mediaFields?.media_url);
    const text = (rawText || '').trim() || (hasMedia
      ? defaultContentForMedia(mediaFields.media_type, mediaFields.file_name)
      : '');

    if (!text && !hasMedia) return;

    // Collect contact details as plain text — ignore attachments on guest steps.
    if (guestStep === 'name' || guestStep === 'email') {
      if (!rawText?.trim()) {
        appendAssistant(guestStep === 'name'
          ? 'Please type your name (attachments can come with your question).'
          : 'Please type your email address.');
        return;
      }
    }

    const bubbleMedia = hasMedia && !guestStep ? mediaFields : null;
    appendUser(
      guestStep || !hasMedia || !isVoiceOnlyComment({ content: text, ...mediaFields })
        ? text
        : '',
      bubbleMedia,
    );
    setInput('');

    if (guestStep === 'name') {
      setGuestName(text);
      setGuestStep('email');
      appendAssistant('And your email address for follow-up?');
      return;
    }

    if (guestStep === 'email') {
      const email = text.toLowerCase();
      if (!email.includes('@')) {
        appendAssistant('That email looks off — mind double-checking it?');
        return;
      }
      setGuestEmail(email);
      setGuestStep(null);
      await submitTicket({
        name: guestName,
        email,
        message: pendingMessage || text,
        ticketCategory: category || 'general',
        media: pendingMedia,
      });
      return;
    }

    const matched = !category
      ? QUICK_PROMPTS.find((prompt) =>
        text.toLowerCase().includes(prompt.label.toLowerCase().replace('report a ', '').replace(' question', '')),
      )
      : null;
    const ticketCategory = category || matched?.category || 'general';
    if (!category) setCategory(ticketCategory);

    const fullMessage = pendingMessage ? `${pendingMessage}\n\n${text}` : text;
    setPendingMessage(fullMessage);
    const mediaForTicket = hasMedia ? mediaFields : pendingMedia;
    if (hasMedia) setPendingMedia(mediaFields);

    // File with Feedback Admin on the first substantive question.
    if (!isAuthenticated) {
      setGuestStep('name');
      appendAssistant("Got it — I'll send this to Feedback Admin. What's your name so the team can reply?");
      return;
    }

    await submitTicket({
      name: user?.full_name || 'User',
      email: user?.email,
      message: fullMessage,
      ticketCategory,
      media: mediaForTicket,
    });
  };

  const placeholder = guestStep === 'name'
    ? 'Your name…'
    : guestStep === 'email'
      ? 'you@email.com'
      : category
        ? 'Type a message or attach a file…'
        : 'Ask about a bug, workflow, or feature…';

  return (
    <>
      <style>{ASK_AI_RAINBOW_CSS}</style>
      <div className="ask-ai-rainbow-panel w-[min(100vw-2.5rem,380px)] shadow-2xl">
        <div className="rounded-[18px] overflow-hidden bg-[#0a0f1a]/95 backdrop-blur-xl border border-white/10 flex flex-col max-h-[min(72vh,560px)]">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-primary/10 via-transparent to-violet-500/10">
            <div
              className={`flex items-center gap-2.5 min-w-0 ${dragHandleProps ? (dragHandleProps.dragging ? 'cursor-grabbing touch-none' : 'cursor-grab touch-none') : ''}`}
              ref={dragHandleProps?.ref}
              onPointerDown={dragHandleProps?.onPointerDown}
              onPointerMove={dragHandleProps?.onPointerMove}
              onPointerUp={dragHandleProps?.onPointerUp}
              onPointerCancel={dragHandleProps?.onPointerCancel}
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-violet-500 flex items-center justify-center shadow-lg shadow-primary/25 shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white leading-tight">Ask AI</p>
                <p className="text-[10px] text-slate-400 truncate">AI assistant · bugs, workflows, ideas</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => setView(view === 'history' ? 'chat' : 'history')}
                  className={`relative p-2 rounded-lg transition-colors ${
                    view === 'history' ? 'bg-primary/20 text-primary' : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                  title="Past conversations"
                >
                  <History className="w-4 h-4" />
                  {unreadCount > 0 && view !== 'history' && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500" />
                  )}
                </button>
              )}
            </div>
          </div>

          {view === 'chat' ? (
            <>
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 min-h-[280px]">
                {messages.map((msg, index) => (
                  <ChatBubble key={`${msg.role}-${index}`} role={msg.role} media={msg.media}>
                    {msg.content}
                  </ChatBubble>
                ))}

                {showQuickPrompts && (
                  <div className="flex flex-wrap gap-2 pt-1 pl-9">
                    {QUICK_PROMPTS.map((prompt) => {
                      const Icon = QUICK_PROMPT_ICONS[prompt.icon];
                      return (
                      <button
                        key={prompt.category}
                        type="button"
                        onClick={() => handleQuickPrompt(prompt)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/5 border border-white/10 text-slate-200 hover:bg-primary/15 hover:border-primary/30 hover:text-white transition-colors"
                      >
                        {Icon ? <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" /> : null}
                        {prompt.label}
                      </button>
                      );
                    })}
                  </div>
                )}

                {submitting && (
                  <div className="flex justify-start pl-0">
                    <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mr-2">
                      <Bot className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="rounded-2xl rounded-tl-md px-3 py-2 bg-white/5 border border-white/10 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
                      <span className="text-xs text-slate-400">Sending to the team…</span>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              <div className="p-3 border-t border-white/10 bg-[#080d16]/80">
                <MessageComposer
                  value={input}
                  onChange={setInput}
                  onSend={handleComposerSend}
                  sending={submitting}
                  disabled={submitting}
                  placeholder={placeholder}
                  inputId={composerInputId}
                  variant="dark"
                  className="ask-ai-composer"
                />
                <p className="text-[10px] text-slate-500 text-center mt-2">
                  Attach screenshots, files, or voice — questions go to Feedback Admin
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[320px]">
              {isLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : tickets.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-10">
                  No past conversations yet. Ask AI anything in the chat tab.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    {tickets.map((ticket) => (
                      <button
                        key={ticket.id}
                        type="button"
                        onClick={() => setSelectedId(ticket.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border text-sm transition-colors ${
                          selected?.id === ticket.id
                            ? 'border-primary/40 bg-primary/10'
                            : 'border-white/10 bg-white/5 hover:bg-white/8'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-white truncate">
                            {ticket.subject || feedbackCategoryLabel(ticket.category)}
                          </span>
                          {ticket.has_unread_reply && (
                            <span className="shrink-0 w-2 h-2 rounded-full bg-red-500" />
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {feedbackStatusLabel(ticket.status)} · {formatWhen(ticket.last_activity_at || ticket.created_date)}
                          {ticket.media_url ? ' · Attachment' : ''}
                        </p>
                      </button>
                    ))}
                  </div>

                  {selected && (
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-3">
                      <ChatBubble
                        role="user"
                        media={selected.media_url ? {
                          media_url: selected.media_url,
                          media_type: selected.media_type,
                          file_name: selected.file_name,
                          image_url: selected.image_url,
                          media_duration_sec: selected.media_duration_sec,
                        } : null}
                      >
                        {selected.message}
                      </ChatBubble>
                      {(selected.replies || []).map((reply) => (
                        <ChatBubble key={reply.id} role="assistant">
                          {reply.content}
                          <span className="block text-[10px] text-slate-500 mt-2">{formatWhen(reply.sent_at || reply.created_date)}</span>
                        </ChatBubble>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
