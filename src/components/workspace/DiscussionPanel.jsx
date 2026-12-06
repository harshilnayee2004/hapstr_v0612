import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { MapPin, Reply, Loader2, X, Pin } from 'lucide-react';
import SpatialAnnotationViewer from './SpatialAnnotationViewer';
import MessageComposer from './MessageComposer';
import MessageMediaDisplay, { isVoiceOnlyComment } from './MessageMediaDisplay';
import PhotoPinDiscussionPreview from './PhotoPinDiscussionPreview';
import { buildWorkspacePinPayload } from '@/lib/workspacePins';
import { defaultContentForMedia } from '@/lib/messageMedia';
import { buildVoiceIntentContext } from '@/lib/voiceIntentSignals';
import { createClassicWorkspaceComment, listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';

const AVATAR_COLORS = ['bg-blue-500', 'bg-purple-500', 'bg-emerald-500', 'bg-orange-500', 'bg-pink-500', 'bg-cyan-500'];
function avatarColor(name) {
  let h = 0;
  for (let i = 0; i < (name || '').length; i++) h += name.charCodeAt(i);
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
function initials(name) {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}
function timeAgo(iso) {
  const d = Date.now() - new Date(iso).getTime();
  if (d < 60000) return 'just now';
  if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
  return `${Math.floor(d / 86400000)}d ago`;
}

export default function DiscussionPanel({ showcase, currentUser }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [pinMode, setPinMode] = useState(false);
  const [pendingPin, setPendingPin] = useState(null);
  const [activeCommentId, setActiveCommentId] = useState(null);
  const bottomRef = useRef(null);

  const loadComments = async () => {
    const { comments: all } = await listClassicWorkspaceComments({
      showcase_id: showcase.id,
      sort: 'created_date',
      limit: 200,
    });
    setComments(all);
    setLoading(false);
  };

  useEffect(() => { loadComments(); }, [showcase.id]);

  // All top-level pins/comments (no room filtering)
  const topLevel = comments.filter(c => !c.parent_id);
  const replies = (parentId) => comments.filter(c => c.parent_id === parentId);
  const pinnedComments = comments.filter(c => c.pin_context != null);

  const handlePinDropped = (pinData) => {
    setPendingPin(pinData);
    setPinMode(false);
    setTimeout(() => document.getElementById('discussion-input')?.focus(), 100);
  };

  const handleSubmit = async (text, mediaFields = {}) => {
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody) return;
    setSubmitting(true);

    const mentions = [...text.matchAll(/@(\w+)/g)].map(m => m[1]);
    const pinPayload = pendingPin ? buildWorkspacePinPayload(pendingPin) : {};
    const body = text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name);

    await createClassicWorkspaceComment({
      showcase_id: showcase.id,
      content: body,
      type: 'comment',
      attachment: 'general',
      parent_id: replyTo?.id || null,
      mentions,
      ...mediaFields,
      ...pinPayload,
    });

    try {
      // Scope to this listing so the bump never lands on another listing's lead.
      const leads = currentUser?.email && showcase?.id
        ? await base44.entities.BuyerLead.filter({ email: currentUser.email, showcase_id: showcase.id })
        : [];
      if (leads.length > 0) {
        const lead = leads[0];
        await base44.entities.BuyerLead.update(lead.id, {
          ai_chat_messages: (lead.ai_chat_messages || 0) + 1,
          buyer_intent_score: Math.min(100, (lead.buyer_intent_score || 50) + 2),
        });
      }
    } catch { /* ok */ }

    setContent('');
    setReplyTo(null);
    setPendingPin(null);
    setSubmitting(false);
    await loadComments();
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Spatial viewer (3D + map) */}
      <div className="shrink-0 border-b border-border/50" style={{ height: 200 }}>
        <SpatialAnnotationViewer
          showcase={showcase}
          comments={pinnedComments}
          activeCommentId={activeCommentId}
          onCommentClick={(id) => {
            setActiveCommentId(id === activeCommentId ? null : id);
            setTimeout(() => document.getElementById(`comment-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
          }}
          onPinDropped={handlePinDropped}
          pinMode={pinMode}
          pendingPin={pendingPin}
        />
      </div>

      {/* Pin mode hint */}
      {pinMode && (
        <div className="px-4 py-2 bg-primary/10 border-b border-primary/20 shrink-0">
          <p className="text-xs text-primary font-medium flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" /> Click anywhere on the 3D model or map to drop a pin
          </p>
        </div>
      )}

      {/* Pins / discussion list */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 min-h-0">
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : topLevel.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Pin className="w-8 h-8 mx-auto mb-2 opacity-25" />
            <p className="text-sm font-medium">No pins yet.</p>
            <p className="text-xs opacity-50 mt-1">Drop a pin anywhere on the property or neighborhood to start a discussion.</p>
          </div>
        ) : (
          topLevel.map((c) => (
            <div key={c.id} id={`comment-${c.id}`}>
              <PinThread
                comment={c}
                pinIndex={pinnedComments.findIndex(p => p.id === c.id) + 1}
                replies={replies(c.id)}
                onReply={() => setReplyTo(c)}
                isActive={c.id === activeCommentId}
                onSelect={() => setActiveCommentId(c.id === activeCommentId ? null : c.id)}
              />
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-border p-3 space-y-2 shrink-0">
        {replyTo && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-xl">
            <Reply className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs text-primary flex-1">Replying to <strong>{replyTo.author_name}</strong></span>
            <button onClick={() => setReplyTo(null)}><X className="w-3.5 h-3.5 text-muted-foreground" /></button>
          </div>
        )}

        {pendingPin && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-xs text-emerald-400 flex-1">
              Pin placed on {pendingPin.context === 'map' ? 'neighborhood map' : '3D model'} — describe what you pinned
            </span>
            <button onClick={() => setPendingPin(null)}><X className="w-3.5 h-3.5 text-muted-foreground" /></button>
          </div>
        )}

        <div className="flex gap-2 items-start">
          <MessageComposer
            inputId="discussion-input"
            value={content}
            onChange={setContent}
            onSend={handleSubmit}
            sending={submitting}
            multiline
            placeholder={pendingPin ? 'Describe what you pinned...' : 'Share your thoughts... (use @name to mention)'}
            className="flex-1"
            intentContext={buildVoiceIntentContext({ showcase, user: currentUser, context: 'discussion_panel' })}
          />
          <button
            onClick={() => { setPinMode(!pinMode); setPendingPin(null); }}
            title="Drop a pin"
            className={`p-2 rounded-xl border transition-colors shrink-0 ${pinMode ? 'bg-primary text-white border-primary' : 'bg-secondary border-border text-muted-foreground hover:text-foreground'}`}>
            <MapPin className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function PinThread({ comment, pinIndex, replies, onReply, isActive, onSelect }) {
  const hasPin = comment.pin_context != null;

  return (
    <div>
      <div
        className={`flex gap-3 cursor-pointer rounded-xl transition-all p-1.5 ${isActive ? 'ring-1 ring-primary/50 bg-primary/5' : 'hover:bg-secondary/30'}`}
        onClick={onSelect}
      >
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${avatarColor(comment.author_name)}`}>
          {initials(comment.author_name)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="bg-secondary border border-border/50 rounded-2xl px-3 py-2.5">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-xs font-semibold text-foreground">{comment.author_name}</span>
              {hasPin && (
                <span className="text-xs px-1.5 py-0.5 bg-primary/15 text-primary rounded-full flex items-center gap-1">
                  <MapPin className="w-2.5 h-2.5" />
                  {comment.pin_context === 'map' ? 'Neighborhood' : comment.pin_context === 'photo' ? 'Photo' : 'Property'} Pin
                </span>
              )}
              <span className="text-xs text-muted-foreground ml-auto">{timeAgo(comment.created_date)}</span>
            </div>
            {!isVoiceOnlyComment(comment) && (
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{highlightMentions(comment.content)}</p>
            )}
            <PhotoPinDiscussionPreview pin={comment} />
            <MessageMediaDisplay comment={comment} />
          </div>
          <button onClick={(e) => { e.stopPropagation(); onReply(); }} className="flex items-center gap-1 mt-1.5 ml-1 text-xs text-muted-foreground hover:text-primary transition-colors">
            <Reply className="w-3 h-3" /> Reply
          </button>
        </div>
      </div>

      {replies.length > 0 && (
        <div className="ml-11 mt-2 space-y-2">
          {replies.map(r => (
            <div key={r.id} className="flex gap-2">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${avatarColor(r.author_name)}`}>
                {initials(r.author_name)}
              </div>
              <div className="flex-1 bg-secondary/50 border border-border/30 rounded-xl px-3 py-2">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xs font-semibold text-foreground">{r.author_name}</span>
                  <span className="text-xs text-muted-foreground ml-auto">{timeAgo(r.created_date)}</span>
                </div>
                {!isVoiceOnlyComment(r) && (
                  <p className="text-xs text-foreground leading-relaxed">{highlightMentions(r.content)}</p>
                )}
                <MessageMediaDisplay comment={r} compact />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function highlightMentions(text) {
  if (!text) return text;
  const parts = text.split(/(@\w+)/g);
  return parts.map((p, i) =>
    p.startsWith('@')
      ? <span key={i} className="text-primary font-semibold">{p}</span>
      : p
  );
}