import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import {
  MapPin, Square, Users, UserPlus, Home, ChevronDown,
  ChevronUp, MessageSquare, Send, Reply, Loader2, X, Check, Calendar, Hammer, Pencil, CreditCard,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import InviteModal from '../workspace/InviteModal';
import ParticipantsBar from '../workspace/ParticipantsBar';
import PinRecipientMenu from '../workspace/PinRecipientMenu';
import PinRoomStyleFields from '../workspace/PinRoomStyleFields';
import PropertyPhotoStrip from '../workspace/PropertyPhotoStrip';
import PropertyPhotoGallery from '../workspace/PropertyPhotoGallery';
import PhotoPinComposer from '../workspace/PhotoPinComposer';
import PhotoPinDiscussionPreview from '../workspace/PhotoPinDiscussionPreview';
import MessageComposer from '../workspace/MessageComposer';
import MessageMediaDisplay, { isVoiceOnlyComment } from '../workspace/MessageMediaDisplay';
import { useMessageMedia } from '@/hooks/useMessageMedia';
import { defaultContentForMedia } from '@/lib/messageMedia';
import { buildVoiceIntentContext } from '@/lib/voiceIntentSignals';
import { buildWorkspacePinPayload, isPendingPinReady, pendingPinLabel, mergePinMediaFields, buildPhotoPinPending, roomFromPhoto, pinContextLabel } from '@/lib/workspacePins';
import {
  applyRecipientToContent,
  recipientMentions,
  shouldNotifyRealtor,
} from '@/lib/workspaceRecipients';
import { getDemoInvitesForShowcase } from '@/data/demoBuyerIntelligence';
import {
  computePricePerSqft,
  formatCurrency,
  formatHoaFee,
  formatMonthlyPayment,
  getDaysOnMarket,
  getListingPlatform,
  getPreApprovalUrl,
  resolveMonthlyPayment,
} from '@/lib/listingDetails';
import { track } from '@/lib/analytics';
import { recordRoomEngagement } from '@/lib/roomEngagement';
import { roomLabel } from '@/lib/roomLabels';
import { createClassicWorkspaceComment, listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';

const AI_HIGHLIGHTS = ['Good school district', 'Walkable area', 'Strong resale market', 'Nearby transit'];

const HEIGHT_BY_LEVEL = { half: '32svh', full: '85svh' };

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

function DetailCell({ icon: Icon, value, label, iconLabel, compact = false }) {
  if (!value) return null;
  if (compact) {
    return (
      <div className="flex items-center gap-1.5 min-w-0">
        {iconLabel ? (
          <span className="text-[8px] font-bold text-white/45 tracking-tight shrink-0">{iconLabel}</span>
        ) : (
          <Icon className="w-3 h-3 text-white/45 shrink-0" />
        )}
        <span className="text-[11px] font-semibold text-white truncate">{value}</span>
        <span className="text-[9px] text-white/35 truncate hidden sm:inline">{label}</span>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-2 min-w-0">
      <div className="w-8 h-8 rounded-lg bg-white/8 border border-white/10 flex items-center justify-center shrink-0">
        {iconLabel ? (
          <span className="text-[9px] font-bold text-white/70 tracking-tight">{iconLabel}</span>
        ) : (
          <Icon className="w-4 h-4 text-white/70" />
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white leading-tight truncate">{value}</p>
        <p className="text-[10px] text-white/45 leading-tight mt-0.5">{label}</p>
      </div>
    </div>
  );
}

// Property card (collapsed) + Discussion workspace (half/full) — a Google-Maps-style bottom
// drawer that overlays the 3D experience without leaving the page or opening a modal.
// Pins are dropped directly on the main Cesium scene (via onStartPinDrop) — no embedded 3D view here.
export default function PropertyWorkspaceDrawer({ showcase, expanded, onExpand, onCollapse, onStartPinDrop, initialPendingPin, onPinCreated, onPendingPinClear, canParticipate = true }) {
  const [level, setLevel] = useState('half'); // 'half' | 'full'
  const [currentUser, setCurrentUser] = useState(null);
  const [showInvite, setShowInvite] = useState(false);
  const [invites, setInvites] = useState([]);
  const [showRecipientMenu, setShowRecipientMenu] = useState(false);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [pendingPin, setPendingPin] = useState(initialPendingPin);
  const [activePinId, setActivePinId] = useState(null);
  const [pinContent, setPinContent] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);

  const [replyTo, setReplyTo] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatContent, setChatContent] = useState('');
  const [chatSubmitting, setChatSubmitting] = useState(false);

  const pinMedia = useMessageMedia();
  const replyMedia = useMessageMedia();
  const chatMedia = useMessageMedia();
  const [pinDraft, setPinDraft] = useState({ text: '', mediaFields: {} });
  const [pinRoom, setPinRoom] = useState('kitchen');
  const [pinStyleAttachment, setPinStyleAttachment] = useState(null);
  const [drawerTab, setDrawerTab] = useState('discussion');

  const voiceIntent = (context) => buildVoiceIntentContext({ showcase, user: currentUser, context });

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  useEffect(() => {
    if (showcase) loadComments();
  }, [showcase?.id, canParticipate]);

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
    if (!expanded) setLevel('half');
  }, [expanded]);

  useEffect(() => {
    if (!initialPendingPin) return;
    setPendingPin(initialPendingPin);
    setTimeout(() => document.getElementById('pin-input')?.focus(), 150);
  }, [initialPendingPin]);

  const loadComments = async () => {
    if (!canParticipate) {
      setComments([]);
      setLoading(false);
      return;
    }
    const { comments: all } = await listClassicWorkspaceComments({
      showcase_id: showcase.id,
      sort: 'created_date',
      limit: 200,
    });
    setComments(all);
    setLoading(false);
  };

  if (!showcase) return null;

  const spatialPins = comments.filter(c => c.pin_context != null && !c.parent_id);
  const photoPins = comments.filter(c => c.pin_context === 'photo' && !c.parent_id);
  const generalComments = comments.filter(c => c.pin_context == null && !c.parent_id);
  const getReplies = (parentId) => comments.filter(c => c.parent_id === parentId);
  const isPhotoPin = pendingPin?.context === 'photo';
  const pinningPhoto = isPhotoPin ? {
    id: pendingPin.photoId,
    image_url: pendingPin.imageUrl,
    title: pendingPin.title,
    room: pendingPin.room,
  } : null;

  const clearPendingPin = () => {
    setPendingPin(null);
    setPinContent('');
    setPinDraft({ text: '', mediaFields: {} });
    pinMedia.clear();
    setPinStyleAttachment(null);
    setShowRecipientMenu(false);
    onPendingPinClear?.();
  };

  const handleStartPhotoPin = (photo) => {
    setPendingPin(buildPhotoPinPending(photo));
    setPinRoom(roomFromPhoto(photo));
    setDrawerTab('photos');
  };

  const handlePhotoPinPositionChange = ({ x, y }) => {
    setPendingPin((prev) => (
      prev?.context === 'photo' ? { ...prev, pinPhotoX: x, pinPhotoY: y } : prev
    ));
  };

  const cancelPhotoPin = () => {
    clearPendingPin();
  };

  const photoPinSession = isPhotoPin ? {
    photo: pinningPhoto,
    position: { x: pendingPin.pinPhotoX ?? 0.5, y: pendingPin.pinPhotoY ?? 0.5 },
    onPositionChange: handlePhotoPinPositionChange,
    room: pinRoom,
    onRoomChange: setPinRoom,
    styleAttachment: pinStyleAttachment,
    onStyleAttachmentChange: setPinStyleAttachment,
    pinContent,
    onPinContentChange: setPinContent,
    pinMedia,
    onPinSend: handlePinComposerSend,
    pinSubmitting,
    onCancel: cancelPhotoPin,
    intentContext: voiceIntent('workspace_photo_pin'),
    existingPins: photoPins.filter((p) => p.photo_id === pendingPin.photoId),
  } : null;

  const submitPin = async (recipient) => {
    const text = pinDraft.text || pinContent;
    const mediaFields = mergePinMediaFields(pinDraft.mediaFields || {}, pinStyleAttachment);
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody || !pendingPin || !isPendingPinReady(pendingPin)) return;
    setPinSubmitting(true);
    setShowRecipientMenu(false);
    const pinPayload = buildWorkspacePinPayload(pendingPin);
    const styleNote = pinStyleAttachment
      ? ` [${pinStyleAttachment.styleLabel} style — ${roomLabel(pinRoom)}]`
      : '';
    const content = applyRecipientToContent(
      (text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name)) + styleNote,
      recipient,
    );
    const mentions = recipientMentions(recipient);

    recordRoomEngagement({
      showcaseId: showcase.id,
      userEmail: currentUser?.email,
      room: pinRoom,
      seconds: 60,
    });

    if (!showcase.id.startsWith('demo-showcase')) {
      await createClassicWorkspaceComment({
        showcase_id: showcase.id,
        content,
        type: 'comment',
        attachment: pinRoom,
        mentions,
        ...mediaFields,
        ...pinPayload,
      });
    } else {
      setComments((prev) => [...prev, {
        id: `demo-pin-${Date.now()}`,
        showcase_id: showcase.id,
        author_name: currentUser?.full_name || 'Guest',
        content,
        type: 'comment',
        attachment: pinRoom,
        created_date: new Date().toISOString(),
        ...mediaFields,
        ...pinPayload,
      }]);
    }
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
          ...mediaFields,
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
    track('spatial_pin_created', { showcase_id: showcase.id, pin_context: pinPayload.pin_context });
    setPinContent('');
    setPinDraft({ text: '', mediaFields: {} });
    pinMedia.clear();
    setPendingPin(null);
    setPinStyleAttachment(null);
    setPinSubmitting(false);
    onPendingPinClear?.();
    await loadComments();
    onPinCreated?.();
  };

  const handlePinComposerSend = async (text, mediaFields) => {
    if (!pendingPin || !isPendingPinReady(pendingPin) || pinSubmitting) return;
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody) return;
    setPinDraft({ text, mediaFields: mergePinMediaFields(mediaFields, pinStyleAttachment) });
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
    if (/@realtor/i.test(content)) {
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
          ...mediaFields,
        });
      } catch { /* ok */ }
    }
    track('workspace_chat_sent', { showcase_id: showcase.id });
    setChatContent('');
    setChatSubmitting(false);
    await loadComments();
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-end">
      {/* Bottom gradient — fades out once expanded */}
      <motion.div
        className="absolute bottom-0 left-0 right-0 h-[38%] pointer-events-none"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.25) 50%, transparent 100%)' }}
        animate={{ opacity: expanded ? 0 : 1 }}
        transition={{ duration: 0.25 }}
      />

      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 260, damping: 30 }}
        className={`relative pointer-events-auto mx-auto w-full ${expanded ? '' : 'max-w-3xl px-5 pb-4'}`}
        style={{ height: expanded ? HEIGHT_BY_LEVEL[level] : 'auto' }}
      >
        <div
          className={`flex flex-col h-full overflow-hidden ${expanded ? 'rounded-t-2xl bg-background border-t border-border/60' : 'rounded-3xl'}`}
          style={!expanded ? {
            background: 'rgba(12,15,30,0.82)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            border: '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 12px 48px rgba(0,0,0,0.55)',
          } : { boxShadow: '0 -8px 40px rgba(0,0,0,0.4)' }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {expanded ? (
              <motion.div key="expanded" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }} className="flex flex-col h-full min-h-0">

                {/* Header — grab handle toggles half / full */}
                <div className="shrink-0 bg-card border-b border-border">
                  <button onClick={() => setLevel(l => l === 'full' ? 'half' : 'full')}
                    className="w-full flex justify-center pt-2 pb-1.5 hover:bg-secondary/40 transition-colors" title="Drag to resize">
                    <div className="w-10 h-1.5 rounded-full bg-border" />
                  </button>
                  <div className="flex items-center gap-3 px-4 pb-3">
                    <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/20 flex items-center justify-center shrink-0">
                      <Home className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h1 className="font-bold text-foreground text-sm leading-tight truncate">{showcase.title}</h1>
                      <p className="text-xs text-muted-foreground">Discussion Workspace</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setShowInvite(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary/90 transition-colors">
                        <UserPlus className="w-3.5 h-3.5" /> Invite
                      </button>
                      <button onClick={() => setLevel(l => l === 'full' ? 'half' : 'full')}
                        className="p-1.5 hover:bg-secondary rounded-lg transition-colors" title={level === 'full' ? 'Shrink' : 'Expand'}>
                        {level === 'full' ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronUp className="w-4 h-4 text-muted-foreground" />}
                      </button>
                      <button onClick={onCollapse} className="p-1.5 hover:bg-secondary rounded-lg transition-colors" title="Minimize">
                        <X className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                </div>

                <ParticipantsBar showcase={showcase} onInvite={() => setShowInvite(true)} onInviteDesigner={() => setShowInvite(true)} />

                <div className="shrink-0 border-b border-border/40 px-4 py-2 flex gap-2">
                  {['discussion', 'photos'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setDrawerTab(tab)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                        drawerTab === tab ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {drawerTab === 'photos' ? (
                  <div className="flex-1 overflow-y-auto min-h-0 flex flex-col">
                    {isPhotoPin && pinningPhoto && (
                      <PhotoPinComposer
                        photo={pinningPhoto}
                        position={{ x: pendingPin.pinPhotoX ?? 0.5, y: pendingPin.pinPhotoY ?? 0.5 }}
                        onPositionChange={handlePhotoPinPositionChange}
                        existingPins={photoPins.filter((p) => p.photo_id === pendingPin.photoId)}
                        room={pinRoom}
                        onRoomChange={setPinRoom}
                        styleAttachment={pinStyleAttachment}
                        onStyleAttachmentChange={setPinStyleAttachment}
                        showcase={showcase}
                        currentUser={currentUser}
                        value={pinContent}
                        onChange={setPinContent}
                        media={pinMedia}
                        onSend={handlePinComposerSend}
                        sending={pinSubmitting}
                        onCancel={cancelPhotoPin}
                        intentContext={voiceIntent('workspace_photo_pin')}
                        showRecipientMenu={showRecipientMenu}
                        onCloseRecipientMenu={() => setShowRecipientMenu(false)}
                        invites={invites}
                        onRecipientSelect={handleRecipientSelect}
                        onInvite={() => setShowInvite(true)}
                      />
                    )}
                    <PropertyPhotoGallery
                      showcase={showcase}
                      photoPins={photoPins}
                      onPinPhoto={handleStartPhotoPin}
                      currentUser={currentUser}
                      photoPinSession={photoPinSession}
                      showRecipientMenu={showRecipientMenu}
                      onCloseRecipientMenu={() => setShowRecipientMenu(false)}
                      invites={invites}
                      onRecipientSelect={handleRecipientSelect}
                      onInvite={() => setShowInvite(true)}
                    />
                  </div>
                ) : (
                <>
                {/* Drop pin CTA — pins are placed directly on the main 3D map */}
                <div className="px-4 py-3 shrink-0 border-b border-border/40">
                  {!pendingPin || isPhotoPin ? (
                    <button
                      onClick={() => onStartPinDrop?.()}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold bg-primary text-white hover:bg-primary/90 shadow-lg transition-all"
                      style={{ boxShadow: '0 4px 20px rgba(255,61,139,0.35)' }}>
                      <MapPin className="w-4 h-4" />
                      + Drop a Pin on the Map
                    </button>
                  ) : (
                      <div className="space-y-2">
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                        <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-xs text-emerald-400 flex-1">{pendingPinLabel(pendingPin)} · {roomLabel(pinRoom)}</span>
                        <button onClick={clearPendingPin}><ChevronUp className="w-3.5 h-3.5 text-muted-foreground rotate-45" /></button>
                      </div>
                      <PinRoomStyleFields
                        showcase={showcase}
                        currentUser={currentUser}
                        room={pinRoom}
                        onRoomChange={setPinRoom}
                        styleAttachment={pinStyleAttachment}
                        onStyleAttachmentChange={setPinStyleAttachment}
                      />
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
                        intentContext={voiceIntent('workspace_pin')}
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

                {/* Scrollable body */}
                <div className="flex-1 overflow-y-auto min-h-0">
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
                      <p className="text-xs text-muted-foreground/60 mt-1">Drop a pin on the map to start a spatial discussion.</p>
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
                            <div className="flex gap-3 p-3 cursor-pointer" onClick={() => setActivePinId(isActive ? null : pin.id)}>
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${avatarColor(pin.author_name)}`}>
                                {initials(pin.author_name)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                  <span className="text-xs font-semibold text-foreground">{pin.author_name}</span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary flex items-center gap-1">
                                    <MapPin className="w-2.5 h-2.5" />
                                    {pinContextLabel(pin)}
                                  </span>
                                  <span className="text-[10px] text-muted-foreground ml-auto">{timeAgo(pin.created_date)}</span>
                                </div>
                                {!isVoiceOnlyComment(pin) && (
                                  <p className="text-sm text-foreground leading-relaxed">{highlightMentions(pin.content)}</p>
                                )}
                                <PhotoPinDiscussionPreview pin={pin} />
                                <MessageMediaDisplay comment={pin} imageClassName="mt-2 rounded-xl max-h-32 w-full object-cover" />
                              </div>
                            </div>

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

                                {isReplying ? (
                                  <div className="pl-2 pt-1" onClick={(e) => e.stopPropagation()}>
                                    <MessageComposer
                                      value={replyContent}
                                      onChange={setReplyContent}
                                      media={replyMedia}
                                      onSend={submitReply}
                                      sending={replySubmitting}
                                      placeholder="Tap mic to reply, or type..."
                                      intentContext={voiceIntent('workspace_reply')}
                                    />
                                    <button onClick={() => setReplyTo(null)} className="mt-1 px-2 text-xs text-muted-foreground hover:text-foreground">
                                      Cancel reply
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => setReplyTo({ pinId: pin.id, authorName: pin.author_name })}
                                    className="flex items-center gap-1 pl-2 text-xs text-muted-foreground hover:text-primary transition-colors mt-1">
                                    <Reply className="w-3 h-3" /> Reply
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* General chat (collapsible) */}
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
                        <div className="p-2 border-t border-border/40 bg-card/60">
                          <MessageComposer
                            value={chatContent}
                            onChange={setChatContent}
                            media={chatMedia}
                            onSend={submitChat}
                            sending={chatSubmitting}
                            placeholder="Tap mic to speak, or type @realtor..."
                            intentContext={voiceIntent('workspace_chat')}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                </>
                )}

                {showInvite && (
                  <InviteModal showcase={showcase} currentUser={currentUser} onClose={() => setShowInvite(false)} />
                )}
              </motion.div>
            ) : (
              <motion.div key="collapsed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }} className="px-5 py-4 max-h-[34svh]">

                <PropertyPhotoStrip showcase={showcase} variant="dark" />

                <div className="flex items-start justify-between gap-3 mb-1">
                  {showcase.price ? (
                    <div className="text-2xl font-display font-bold text-white leading-none">{showcase.price}</div>
                  ) : showcase.title ? (
                    <h1 className="font-display text-xl font-bold text-white leading-tight">{showcase.title}</h1>
                  ) : null}
                  {(showcase.beds != null || showcase.baths != null || showcase.sqft != null) && (
                    <div className="flex items-center gap-2 text-[11px] text-white/65 shrink-0 pt-0.5">
                      {showcase.beds != null && showcase.beds !== '' && (
                        <span><span className="font-semibold text-white">{showcase.beds}</span> bed</span>
                      )}
                      {showcase.baths != null && showcase.baths !== '' && (
                        <span><span className="font-semibold text-white">{showcase.baths}</span> bath</span>
                      )}
                      {showcase.sqft != null && showcase.sqft !== '' && (
                        <span><span className="font-semibold text-white">{Number(showcase.sqft).toLocaleString()}</span> sqft</span>
                      )}
                    </div>
                  )}
                </div>

                {showcase.address && (
                  <p className="flex items-center gap-1 text-[11px] text-white/50 mb-2 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{showcase.address}</span>
                  </p>
                )}

                {(resolveMonthlyPayment(showcase) || showcase.mls_link) && (
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    {resolveMonthlyPayment(showcase) && (
                      <span className="inline-flex items-center gap-1 text-xs text-white/80">
                        {formatMonthlyPayment(resolveMonthlyPayment(showcase))}
                        <Pencil className="w-2.5 h-2.5 text-white/35" />
                      </span>
                    )}
                    <a
                      href={getPreApprovalUrl(showcase.mls_link)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1 rounded-full text-[10px] font-semibold text-white border border-white/25 hover:bg-white/10 transition-colors"
                    >
                      Get pre-approved
                    </a>
                  </div>
                )}

                <div className="flex gap-1.5 overflow-x-auto mb-2.5 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {AI_HIGHLIGHTS.map(h => (
                    <span key={h} className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium whitespace-nowrap shrink-0"
                      style={{ background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.72)', border: '1px solid rgba(255,255,255,0.12)' }}>
                      <Check className="w-2.5 h-2.5 shrink-0" strokeWidth={2.5} />
                      {h}
                    </span>
                  ))}
                </div>

                {(() => {
                  const platform = getListingPlatform(showcase.mls_link);
                  const daysOnMarket = getDaysOnMarket(showcase);
                  const pricePerSqft = computePricePerSqft(showcase.price, showcase.sqft);
                  const details = [
                    { icon: Home, value: showcase.property_type, label: 'type' },
                    {
                      icon: Calendar,
                      value: daysOnMarket != null ? `${daysOnMarket} days` : null,
                      label: platform ? platform : 'DOM',
                    },
                    { iconLabel: 'HOA', value: formatHoaFee(showcase.hoa_fee), label: 'HOA' },
                    { icon: Square, value: pricePerSqft ? formatCurrency(pricePerSqft) : null, label: '/sqft' },
                    { icon: Hammer, value: showcase.year_built ? String(showcase.year_built) : null, label: 'built' },
                  ].filter(d => d.value);
                  if (details.length === 0) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-3 pt-2 border-t border-white/10">
                      {details.map(({ icon, value, label, iconLabel }) => (
                        <DetailCell key={label} icon={icon} iconLabel={iconLabel} value={value} label={label} compact />
                      ))}
                    </div>
                  );
                })()}

                {showcase.business_card_url && (
                  <a
                    href={showcase.business_card_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 mb-3 p-2.5 rounded-xl border border-white/12 bg-white/5 hover:bg-white/8 transition-colors"
                  >
                    <img
                      src={showcase.business_card_url}
                      alt="Realtor business card"
                      className="h-12 w-20 rounded-md object-contain bg-white/90 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-primary shrink-0" />
                        Your agent&apos;s business card
                      </p>
                      <p className="text-[10px] text-white/45 mt-0.5">Tap to view full size</p>
                    </div>
                  </a>
                )}

                {canParticipate && (
                <button
                  onClick={onExpand}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-full text-sm font-bold text-white transition-all hover:opacity-90 active:scale-[0.98]"
                  style={{ background: 'linear-gradient(135deg, #1A1A2E 0%, #2A2A3C 100%)', boxShadow: '0 6px 24px rgba(255,61,139,0.4)' }}>
                  <Users className="w-4 h-4" />
                  Discuss With Family
                </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}