import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { Box, MapPin, UserPlus, X, Loader2, ExternalLink } from 'lucide-react';
import BuyerWorkspaceSidebar from '@/components/workspace/buyer-workspace/BuyerWorkspaceSidebar';
import InviteModal from '@/components/workspace/InviteModal';
import { useClassicWorkspaceAccess } from '@/hooks/useShowcaseComments';
import { useMessageMedia } from '@/hooks/useMessageMedia';
import {
  createClassicWorkspaceComment,
  isDemoShowcaseId,
  listClassicWorkspaceComments,
} from '@/lib/classicWorkspaceApi';
import {
  buildPhotoPinPending,
  buildWorkspacePinPayload,
  isPendingPinReady,
  mergePinMediaFields,
  roomFromPhoto,
} from '@/lib/workspacePins';
import { applyRecipientToContent, recipientMentions } from '@/lib/workspaceRecipients';
import { defaultContentForMedia } from '@/lib/messageMedia';
import { buildVoiceIntentContext } from '@/lib/voiceIntentSignals';
import { recordRoomEngagement } from '@/lib/roomEngagement';
import { roomLabel } from '@/lib/roomLabels';
import { getDemoInvitesForShowcase } from '@/data/demoBuyerIntelligence';
import { trackHeatmapEvent } from '@/features/heatmap';

const SUNSET_GRADIENT = 'linear-gradient(135deg, #FF935B 0%, #FF6B6B 100%)';

export default function InlineListingWorkspace({ showcase, currentUser, onClose }) {
  const isDemo = isDemoShowcaseId(showcase?.id);
  const [sidebarTab, setSidebarTab] = useState('discussion');
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [activePinId, setActivePinId] = useState(null);
  const [pendingPin, setPendingPin] = useState(null);
  const [pinContent, setPinContent] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [pinRoom, setPinRoom] = useState('kitchen');
  const [pinStyleAttachment, setPinStyleAttachment] = useState(null);
  const [showRecipientMenu, setShowRecipientMenu] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [invites, setInvites] = useState([]);
  const [showInvite, setShowInvite] = useState(false);

  const pinMedia = useMessageMedia();
  const replyMedia = useMessageMedia();

  const { data: workspaceAccess } = useClassicWorkspaceAccess(showcase?.id, {
    enabled: !isDemo && Boolean(showcase?.id) && Boolean(currentUser?.email),
  });
  const canParticipate = isDemo || Boolean(workspaceAccess?.canParticipate);

  const refreshComments = useCallback(async () => {
    if (!showcase?.id) return;
    setLoadingComments(true);
    if (!isDemo && !canParticipate && workspaceAccess?.role !== 'owner_analytics') {
      setComments([]);
      setLoadingComments(false);
      return;
    }
    try {
      const { comments: data } = await listClassicWorkspaceComments({
        showcase_id: showcase.id,
        sort: 'created_date',
        limit: 200,
      });
      setComments(data ?? []);
    } catch {
      setComments([]);
    }
    setLoadingComments(false);
  }, [showcase?.id, isDemo, canParticipate, workspaceAccess?.role]);

  useEffect(() => {
    refreshComments();
  }, [refreshComments]);

  useEffect(() => {
    if (!showcase?.id) return;
    if (isDemo) {
      setInvites(getDemoInvitesForShowcase(showcase.id));
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const all = await base44.entities.ClassicWorkspaceInvite.filter({ showcase_id: showcase.id }, '-created_date', 50);
        if (!cancelled) setInvites(all);
      } catch {
        if (!cancelled) setInvites([]);
      }
    })();
    return () => { cancelled = true; };
  }, [showcase?.id, isDemo, showInvite]);

  const photoPins = comments.filter((c) => c.pin_context === 'photo' && !c.parent_id);
  const isPhotoPin = pendingPin?.context === 'photo';

  const handleStartPhotoPin = (photo) => {
    setPendingPin(buildPhotoPinPending(photo));
    setPinRoom(roomFromPhoto(photo));
    setSidebarTab('photos');
  };

  const handlePhotoPinPositionChange = ({ x, y }) => {
    setPendingPin((prev) => (
      prev?.context === 'photo' ? { ...prev, pinPhotoX: x, pinPhotoY: y } : prev
    ));
  };

  const cancelPendingPin = () => {
    setPendingPin(null);
    setPinContent('');
    pinMedia.clear();
    setPinStyleAttachment(null);
    setShowRecipientMenu(false);
  };

  const handlePinComposerSend = async (text, mediaFields) => {
    if (!pendingPin || !isPendingPinReady(pendingPin) || pinSubmitting) return;
    if (!(text.trim() || mediaFields.media_url)) return;
    setShowRecipientMenu(true);
  };

  const submitPin = async (recipient, directText) => {
    const text = directText ?? pinContent;
    const mediaFields = mergePinMediaFields({}, pinStyleAttachment);
    if (!(text.trim() || mediaFields.media_url) || !pendingPin || !isPendingPinReady(pendingPin)) return;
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

    if (isDemo) {
      const demoPin = {
        id: `demo-pin-${Date.now()}`,
        showcase_id: showcase.id,
        author_id: currentUser?.id || '',
        author_name: currentUser?.full_name || 'Guest',
        content,
        type: 'comment',
        attachment: pinRoom,
        mentions,
        created_date: new Date().toISOString(),
        ...mediaFields,
        ...pinPayload,
      };
      setComments((prev) => [...prev, demoPin]);
      toast({ title: 'Pin saved', description: pendingPin?.context === 'photo' ? 'Photo pin saved.' : `${roomLabel(pinRoom)} pin added.` });
      setPinContent('');
      pinMedia.clear();
      setPendingPin(null);
      setPinStyleAttachment(null);
      setPinSubmitting(false);
      return;
    }

    try {
      await createClassicWorkspaceComment({
        showcase_id: showcase.id,
        content,
        type: 'comment',
        attachment: pinRoom,
        mentions,
        ...mediaFields,
        ...pinPayload,
      });
      trackHeatmapEvent({
        event_type: 'pin',
        user_id: currentUser?.email,
        listing_id: showcase.id,
        realtor_id: showcase.created_by_id,
        room: pinRoom,
      });
      setPinContent('');
      pinMedia.clear();
      setPendingPin(null);
      setPinStyleAttachment(null);
      await refreshComments();
    } catch (err) {
      toast({ title: 'Could not save pin', description: String(err?.message || err), variant: 'destructive' });
    }
    setPinSubmitting(false);
  };

  const submitReply = async (text, mediaFields = {}) => {
    if (!canParticipate) return;
    if (!(text.trim() || mediaFields.media_url) || !replyTo) return;
    setReplySubmitting(true);
    const content = text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name);

    if (isDemo) {
      setComments((prev) => [...prev, {
        id: `demo-reply-${Date.now()}`,
        showcase_id: showcase.id,
        author_id: currentUser?.id || '',
        author_name: currentUser?.full_name || 'Guest',
        content,
        type: 'comment',
        attachment: 'general',
        parent_id: replyTo.pinId,
        created_date: new Date().toISOString(),
        ...mediaFields,
      }]);
    } else {
      try {
        await createClassicWorkspaceComment({
          showcase_id: showcase.id,
          content,
          type: 'comment',
          attachment: 'general',
          parent_id: replyTo.pinId,
          ...mediaFields,
        });
        trackHeatmapEvent({
          event_type: 'discussion',
          user_id: currentUser?.email,
          listing_id: showcase.id,
          realtor_id: showcase.created_by_id,
        });
        await refreshComments();
      } catch (err) {
        toast({ title: 'Could not send reply', description: String(err?.message || err), variant: 'destructive' });
      }
    }

    setReplyContent('');
    replyMedia.clear();
    setReplyTo(null);
    setReplySubmitting(false);
  };

  const handleSelectPin = (pinId) => {
    setActivePinId(pinId);
    if (pinId) {
      setSidebarTab('discussion');
      setTimeout(() => {
        document.getElementById(`workspace-comment-${pinId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  };

  const voiceIntent = (context) => buildVoiceIntentContext({ showcase, user: currentUser, context });

  const shareToken = showcase?.share_token;

  return (
    <div className="flex flex-col h-full bg-card border border-border/60 rounded-2xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border/60 bg-white shrink-0">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground truncate">{showcase?.title || 'Property'}</p>
          {showcase?.address && (
            <p className="text-[11px] text-muted-foreground truncate">{showcase.address}</p>
          )}
        </div>
        {canParticipate && (
          <button
            type="button"
            onClick={() => setShowInvite(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white text-xs font-bold shadow-sm shrink-0"
            style={{ background: SUNSET_GRADIENT }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Invite
          </button>
        )}
        {shareToken && (
          <Link
            to={`/workspace/${shareToken}`}
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-border/60 text-foreground hover:bg-secondary/60 shrink-0"
            title="Open full 3D workspace"
          >
            <Box className="w-3.5 h-3.5" />
          </Link>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary/60 shrink-0"
            aria-label="Close workspace"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Map-pin note (no inline 3D) */}
      <div className="flex items-center gap-2 px-4 py-2 bg-secondary/40 border-b border-border/40 text-[11px] text-muted-foreground shrink-0">
        <MapPin className="w-3 h-3 shrink-0" />
        <span>Photo pins, notes & invites here. Drop 3D / map pins in the full workspace.</span>
        {shareToken && (
          <Link to={`/workspace/${shareToken}`} className="ml-auto inline-flex items-center gap-1 text-primary font-semibold hover:underline">
            Open 3D <ExternalLink className="w-3 h-3" />
          </Link>
        )}
      </div>

      <div className="flex-1 min-h-0 flex">
        {loadingComments ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <BuyerWorkspaceSidebar
            showcase={showcase}
            activeTab={sidebarTab}
            onTabChange={setSidebarTab}
            comments={comments}
            loading={loadingComments}
            canParticipate={canParticipate}
            readOnly={false}
            activePinId={activePinId}
            onSelectPin={handleSelectPin}
            onReply={setReplyTo}
            replyTo={replyTo}
            replyContent={replyContent}
            setReplyContent={setReplyContent}
            replySubmitting={replySubmitting}
            onSubmitReply={submitReply}
            onCancelReply={() => setReplyTo(null)}
            replyMedia={replyMedia}
            onMessageRealtor={() => toast({ title: 'Message sent', description: 'Your realtor will be notified.' })}
            voiceIntentContext={voiceIntent('workspace_reply')}
            currentUser={currentUser}
            photoPins={photoPins}
            onPinPhoto={canParticipate ? handleStartPhotoPin : undefined}
            mapPinSession={null}
            photoPinSession={canParticipate && isPhotoPin ? {
              photo: isPhotoPin ? {
                id: pendingPin.photoId,
                image_url: pendingPin.imageUrl,
                title: pendingPin.title,
                room: pendingPin.room,
              } : null,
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
              onCancel: cancelPendingPin,
              intentContext: voiceIntent('workspace_photo_pin'),
              existingPins: photoPins.filter((p) => p.photo_id === pendingPin.photoId),
            } : null}
            showRecipientMenu={showRecipientMenu}
            onCloseRecipientMenu={() => setShowRecipientMenu(false)}
            invites={invites}
            onRecipientSelect={submitPin}
            onInvite={() => setShowInvite(true)}
          />
        )}
      </div>

      {showInvite && (
        <InviteModal
          showcase={showcase}
          currentUser={currentUser}
          onClose={() => setShowInvite(false)}
          onInvited={() => {}}
        />
      )}
    </div>
  );
}