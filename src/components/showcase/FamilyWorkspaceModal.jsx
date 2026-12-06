import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, UserPlus, Home, MapPin, ChevronDown, ChevronUp, MessageSquare, Send, Reply, Loader2, Paperclip, Plus } from 'lucide-react';
import InviteModal from '../workspace/InviteModal';
import ParticipantsBar from '../workspace/ParticipantsBar';
import PinRecipientMenu from '../workspace/PinRecipientMenu';
import MessageComposer from '../workspace/MessageComposer';
import MessageMediaDisplay, { isVoiceOnlyComment } from '../workspace/MessageMediaDisplay';
import { useMessageMedia } from '@/hooks/useMessageMedia';
import SpatialAnnotationViewer from '../workspace/SpatialAnnotationViewer';
import { buildWorkspacePinPayload, isPendingPinReady, pendingPinLabel } from '@/lib/workspacePins';
import {
  applyRecipientToContent,
  recipientMentions,
  shouldNotifyRealtor,
} from '@/lib/workspaceRecipients';
import { defaultContentForMedia } from '@/lib/messageMedia';
import { buildVoiceIntentContext } from '@/lib/voiceIntentSignals';
import { getDemoInvitesForShowcase } from '@/data/demoBuyerIntelligence';
import { track } from '@/lib/analytics';
import { createClassicWorkspaceComment, listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';

const AVATAR_COLORS = ['bg-blue-500', 'bg-purple-500', 'bg-emerald-500', 'bg-orange-500', 'bg-pink-500', 'bg-cyan-500'];
function avatarColor(name) {
  let h = 0; for (let i = 0; i < (name || '').length; i++) h += name.charCodeAt(i);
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
function highlightMentions(text) {
  if (!text) return text;
  return text.split(/(@\w+)/g).map((p, i) =>
    p.startsWith('@') ? <span key={i} className="text-primary font-semibold">{p}</span> : p
  );
}

export default function FamilyWorkspaceModal({ showcase, onClose, initialPendingPin = null }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [showInvite, setShowInvite] = useState(false);
  const [invites, setInvites] = useState([]);
  const [showRecipientMenu, setShowRecipientMenu] = useState(false);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [canParticipate, setCanParticipate] = useState(true);

  // Spatial pin state
  const [pinMode, setPinMode] = useState(false);
  const [pendingPin, setPendingPin] = useState(initialPendingPin);
  const [activePinId, setActivePinId] = useState(null);
  const [pinContent, setPinContent] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);

  // Reply within a pin thread
  const [replyTo, setReplyTo] = useState(null); // { pinId, authorName }
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  // General chat
  const [chatOpen, setChatOpen] = useState(false);
  const [chatContent, setChatContent] = useState('');
  const [chatSubmitting, setChatSubmitting] = useState(false);

  const pinMedia = useMessageMedia();
  const replyMedia = useMessageMedia();
  const chatMedia = useMessageMedia();
  const [pinDraft, setPinDraft] = useState({ text: '', mediaFields: {} });

  const voiceIntent = (context) => buildVoiceIntentContext({ showcase, user: currentUser, context });

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  useEffect(() => {
    if (showcase) loadComments();
  }, [showcase?.id]);

  useEffect(() => {
    if (!showcase?.id) return;
    loadInvites();
  }, [showcase?.id, showInvite]);

  const loadInvites = async () => {
    if (showcase.id?.startsWith('demo-showcase')) {
      setInvites(getDemoInvitesForShowcase(showcase.id));
      return;
    }
    try {
      const all = await base44.entities.ClassicWorkspaceInvite.filter({ showcase_id: showcase.id }, '-created_date', 50);
      setInvites(all);
    } catch {
      setInvites([]);
    }
  };

  useEffect(() => {
    if (!initialPendingPin) return;
    setTimeout(() => document.getElementById('pin-input')?.focus(), 150);
  }, [initialPendingPin]);

  const loadComments = async () => {
    const result = await listClassicWorkspaceComments({
      showcase_id: showcase.id,
      sort: 'created_date',
      limit: 200,
    });
    setComments(result.comments ?? []);
    setCanParticipate(Boolean(result.access?.canParticipate));
    setLoading(false);
  };

  if (!showcase) return null;

  // Spatial pins = top-level comments with a pin_context
  const spatialPins = comments.filter(c => c.pin_context != null && !c.parent_id);
  // General = top-level comments without a pin_context
  const generalComments = comments.filter(c => c.pin_context == null && !c.parent_id);
  const getReplies = (parentId) => comments.filter(c => c.parent_id === parentId);
  const pinnedComments = comments.filter(c => c.pin_context != null);

  const handlePinDropped = (pinData) => {
    setPendingPin(pinData);
    setPinMode(false);
    setPinContent('');
    setActivePinId(null);
    setTimeout(() => document.getElementById('pin-input')?.focus(), 100);
  };

  const submitPin = async (recipient) => {
    const text = pinDraft.text || pinContent;
    const mediaFields = pinDraft.mediaFields || {};
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody || !pendingPin || !isPendingPinReady(pendingPin)) return;
    setPinSubmitting(true);
    setShowRecipientMenu(false);
    const pinPayload = buildWorkspacePinPayload(pendingPin);
    const content = applyRecipientToContent(
      text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name),
      recipient,
    );
    const mentions = recipientMentions(recipient);
    await createClassicWorkspaceComment({
      showcase_id: showcase.id,
      content,
      type: 'comment',
      attachment: 'general',
      mentions,
      ...mediaFields,
      ...pinPayload,
    });
    if (shouldNotifyRealtor(recipient)) {
      try {
        await base44.entities.Message.create({
          showcase_id: showcase.id,
          showcase_title: showcase.title,
          realtor_id: showcase.created_by_id || '',
          buyer_email: currentUser?.email || '',
          buyer_name: currentUser?.full_name || 'Guest',
          sender_role: 'buyer',
          sender_name: currentUser?.full_name || 'Guest',
          content,
          read_by_realtor: false,
        });
      } catch { /* ok */ }
    }
    try {
      const leads = await base44.entities.BuyerLead.filter({ email: currentUser?.email });
      if (leads.length > 0) {
        await base44.entities.BuyerLead.update(leads[0].id, {
          ai_chat_messages: (leads[0].ai_chat_messages || 0) + 1,
          buyer_intent_score: Math.min(100, (leads[0].buyer_intent_score || 50) + 3),
        });
      }
    } catch { /* ok */ }
    track('spatial_pin_created', {
      showcase_id: showcase.id,
      pin_context: pinPayload.pin_context,
    });
    setPinContent('');
    setPinDraft({ text: '', mediaFields: {} });
    pinMedia.clear();
    setPendingPin(null);
    setPinSubmitting(false);
    await loadComments();
  };

  const handlePinComposerSend = async (text, mediaFields) => {
    if (!pendingPin || !isPendingPinReady(pendingPin) || pinSubmitting) return;
    setPinDraft({ text, mediaFields });
    setShowRecipientMenu(true);
  };

  const handlePinButtonClick = () => {
    if (pinSubmitting || !pendingPin || !isPendingPinReady(pendingPin)) return;
    setShowRecipientMenu(true);
  };

  const handleRecipientSelect = (recipient) => {
    submitPin(recipient);
  };

  const submitReply = async (text, mediaFields = {}) => {
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody || !replyTo) return;
    setReplySubmitting(true);
    await createClassicWorkspaceComment({
      showcase_id: showcase.id,
      content: text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name),
      type: 'comment',
      attachment: 'general',
      parent_id: replyTo.pinId,
      ...mediaFields,
    });
    track('workspace_reply_sent', { showcase_id: showcase.id, pin_id: replyTo.pinId });
    setReplyContent('');
    setReplyTo(null);
    setReplySubmitting(false);
    await loadComments();
  };

  const submitChat = async (text, mediaFields = {}) => {
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody) return;
    setChatSubmitting(true);
    const content = text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name);
    await createClassicWorkspaceComment({
      showcase_id: showcase.id,
      content,
      type: 'comment',
      attachment: 'general',
      ...mediaFields,
    });
    track('workspace_chat_sent', { showcase_id: showcase.id });
    setChatContent('');
    setChatSubmitting(false);
    await loadComments();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
      <div className="relative w-full sm:max-w-2xl bg-background border border-border/60 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ height: '92svh' }}>

        {/* ── Header ── */}
        <div className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border shrink-0">
          <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/20 flex items-center justify-center shrink-0">
            <Home className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-foreground text-sm leading-tight truncate">{showcase.title}</h1>
            <p className="text-xs text-muted-foreground">{canParticipate ? 'Spatial Workspace' : 'Workspace discussion (read-only)'}</p>
          </div>
          <div className="flex items-center gap-2">
            {canParticipate && (
            <button onClick={() => setShowInvite(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary/90 transition-colors">
              <UserPlus className="w-3.5 h-3.5" /> Invite
            </button>
            )}
            <button onClick={onClose} className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* ── Participants ── */}
        <ParticipantsBar showcase={showcase} onInvite={() => setShowInvite(true)} onInviteDesigner={() => setShowInvite(true)} />

        {/* ── Spatial Canvas ── */}
        <div className="shrink-0 border-b border-border/50" style={{ height: 200 }}>
          <SpatialAnnotationViewer
            showcase={showcase}
            comments={pinnedComments}
            activeCommentId={activePinId}
            onCommentClick={(id) => setActivePinId(id === activePinId ? null : id)}
            onPinDropped={canParticipate ? handlePinDropped : undefined}
            pinMode={canParticipate && pinMode}
            pendingPin={pendingPin}
          />
        </div>

        {/* ── Primary CTA: Drop Pin ── */}
        {canParticipate && (
        <div className="px-4 py-3 shrink-0 border-b border-border/40">
          {!pendingPin ? (
            <button
              onClick={() => { setPinMode(true); setPendingPin(null); setActivePinId(null); }}
              className={`w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold transition-all ${
                pinMode
                  ? 'bg-primary/20 text-primary border-2 border-primary border-dashed animate-pulse'
                  : 'bg-primary text-white hover:bg-primary/90 shadow-lg'
              }`}
              style={!pinMode ? { boxShadow: '0 4px 20px rgba(255,61,139,0.35)' } : {}}>
              <MapPin className="w-4 h-4" />
              {pinMode ? 'Click anywhere on the model or map to drop a pin…' : '+ Drop a Pin'}
            </button>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-xs text-emerald-400 flex-1">
                  {pendingPinLabel(pendingPin)}
                </span>
                <button onClick={() => setPendingPin(null)}><X className="w-3.5 h-3.5 text-muted-foreground" /></button>
              </div>
              <MessageComposer
                inputId="pin-input"
                value={pinContent}
                onChange={setPinContent}
                media={pinMedia}
                onSend={handlePinComposerSend}
                deferClear
                sending={pinSubmitting}
                disabled={!isPendingPinReady(pendingPin)}
                placeholder="Tap mic to speak about this spot, or type..."
                sendLabel="Pin"
                intentContext={voiceIntent('family_workspace_pin')}
              />
              <div className="relative">
                {showRecipientMenu && (
                  <>
                    <button
                      type="button"
                      className="fixed inset-0 z-40 cursor-default"
                      aria-label="Close recipient menu"
                      onClick={() => setShowRecipientMenu(false)}
                    />
                    <PinRecipientMenu
                      invites={invites}
                      showcase={showcase}
                      onSelect={handleRecipientSelect}
                      onInvite={() => setShowInvite(true)}
                      onClose={() => setShowRecipientMenu(false)}
                    />
                  </>
                )}
              </div>
            </div>
          )}
        </div>
        )}

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto min-h-0">

          {/* ── Spatial Pins List ── */}
          <div className="px-4 pt-3 pb-1">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <MapPin className="w-3 h-3" /> Spatial Discussions
              <span className="ml-auto text-muted-foreground font-normal normal-case tracking-normal">{spatialPins.length} pin{spatialPins.length !== 1 ? 's' : ''}</span>
            </p>
          </div>

          {loading ? (
            <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : spatialPins.length === 0 ? (
            <div className="text-center py-6 px-4">
              <MapPin className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">No pins yet.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Drop a pin on the property or map to start a spatial discussion.</p>
            </div>
          ) : (
            <div className="px-4 space-y-3 pb-3">
              {spatialPins.map((pin) => {
                const pinReplies = getReplies(pin.id);
                const isActive = activePinId === pin.id;
                const isReplying = replyTo?.pinId === pin.id;
                return (
                  <div key={pin.id}
                    className={`rounded-2xl border transition-all ${isActive ? 'border-primary/40 bg-primary/5' : 'border-border/50 bg-card/60'}`}>
                    {/* Pin header */}
                    <div className="flex gap-3 p-3 cursor-pointer" onClick={() => setActivePinId(isActive ? null : pin.id)}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${avatarColor(pin.author_name)}`}>
                        {initials(pin.author_name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                          <span className="text-xs font-semibold text-foreground">{pin.author_name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary flex items-center gap-1">
                            <MapPin className="w-2.5 h-2.5" />
                            {pin.pin_context === 'map' ? 'Neighborhood' : 'Property'}
                          </span>
                          <span className="text-[10px] text-muted-foreground ml-auto">{timeAgo(pin.created_date)}</span>
                        </div>
                        {!isVoiceOnlyComment(pin) && (
                          <p className="text-sm text-foreground leading-relaxed">{highlightMentions(pin.content)}</p>
                        )}
                        <MessageMediaDisplay comment={pin} imageClassName="mt-2 rounded-xl max-h-32 w-full object-cover" />
                      </div>
                    </div>

                    {/* Replies */}
                    {(isActive || pinReplies.length > 0) && (
                      <div className="border-t border-border/30 px-3 pb-2 space-y-2 pt-2">
                        {pinReplies.map(r => (
                          <div key={r.id} className="flex gap-2 pl-2">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${avatarColor(r.author_name)}`}>
                              {initials(r.author_name)}
                            </div>
                            <div className="flex-1 bg-secondary/60 rounded-xl px-3 py-2">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="text-xs font-semibold text-foreground">{r.author_name}</span>
                                <span className="text-[10px] text-muted-foreground ml-auto">{timeAgo(r.created_date)}</span>
                              </div>
                              {!isVoiceOnlyComment(r) && (
                                <p className="text-xs text-foreground leading-relaxed">{highlightMentions(r.content)}</p>
                              )}
                              <MessageMediaDisplay comment={r} compact imageClassName="mt-1.5 rounded-lg max-h-24 w-full object-cover" />
                            </div>
                          </div>
                        ))}

                        {/* Reply input */}
                        {isReplying ? (
                          <div className="pl-2 pt-1">
                            <MessageComposer
                              value={replyContent}
                              onChange={setReplyContent}
                              media={replyMedia}
                              onSend={submitReply}
                              sending={replySubmitting}
                              placeholder="Tap mic to reply, or type..."
                              intentContext={voiceIntent('family_workspace_reply')}
                            />
                            <button onClick={() => setReplyTo(null)} className="mt-1 px-2 text-xs text-muted-foreground hover:text-foreground">
                              Cancel reply
                            </button>
                          </div>
                        ) : canParticipate ? (
                          <button
                            onClick={() => setReplyTo({ pinId: pin.id, authorName: pin.author_name })}
                            className="flex items-center gap-1 pl-2 text-xs text-muted-foreground hover:text-primary transition-colors mt-1">
                            <Reply className="w-3 h-3" /> Reply
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ── General Chat (collapsible, secondary) ── */}
          <div className="px-4 pb-4 mt-1">
            <button
              onClick={() => setChatOpen(o => !o)}
              className="w-full flex items-center gap-2 py-2.5 px-3 rounded-xl bg-secondary/60 hover:bg-secondary transition-colors text-xs font-medium text-muted-foreground">
              <MessageSquare className="w-3.5 h-3.5" />
              General Chat
              <span className="text-muted-foreground/60 ml-1">({generalComments.length})</span>
              <span className="ml-auto">{chatOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}</span>
            </button>

            {chatOpen && (
              <div className="mt-2 border border-border/40 rounded-2xl overflow-hidden">
                {/* Chat messages */}
                <div className="max-h-48 overflow-y-auto px-3 py-2 space-y-2 bg-card/40">
                  {generalComments.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-3">No general messages yet.</p>
                  ) : (
                    generalComments.map(c => (
                      <div key={c.id} className="flex gap-2">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${avatarColor(c.author_name)}`}>
                          {initials(c.author_name)}
                        </div>
                        <div className="flex-1">
                          <span className="text-xs font-semibold text-foreground">{c.author_name}</span>
                          <span className="text-[10px] text-muted-foreground ml-2">{timeAgo(c.created_date)}</span>
                          {!isVoiceOnlyComment(c) && (
                            <p className="text-xs text-foreground mt-0.5 leading-relaxed">{highlightMentions(c.content)}</p>
                          )}
                          <MessageMediaDisplay comment={c} compact imageClassName="mt-1.5 rounded-lg max-h-24 w-full object-cover" />
                        </div>
                      </div>
                    ))
                  )}
                </div>
                {/* Chat composer */}
                {canParticipate && (
                <div className="p-2 border-t border-border/40 bg-card/60">
                  <MessageComposer
                    value={chatContent}
                    onChange={setChatContent}
                    media={chatMedia}
                    onSend={submitChat}
                    sending={chatSubmitting}
                    placeholder="Tap mic to speak, or type..."
                    intentContext={voiceIntent('family_workspace_chat')}
                  />
                </div>
                )}
              </div>
            )}
          </div>

        </div>{/* end scroll body */}

        {showInvite && (
          <InviteModal
            showcase={showcase}
            currentUser={currentUser}
            onClose={() => setShowInvite(false)}
          />
        )}
      </div>
    </div>
  );
}