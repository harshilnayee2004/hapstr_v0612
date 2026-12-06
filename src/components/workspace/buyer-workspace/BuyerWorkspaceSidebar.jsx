import {
  MapPin, Home, Calendar, Hammer, Square, Check, MessageSquare, Reply, Loader2, X, Heart,
  Images, Info,
} from 'lucide-react';
import ChannelToggle from '@/components/workspace/ChannelToggle';
import MessageComposer from '@/components/workspace/MessageComposer';
import MessageMediaDisplay, { isVoiceOnlyComment } from '@/components/workspace/MessageMediaDisplay';
import {
  computePricePerSqft,
  formatCurrency,
  formatHoaFee,
  formatMonthlyPayment,
  getDaysOnMarket,
  getListingPlatform,
  resolveMonthlyPayment,
} from '@/lib/listingDetails';
import { getDemoRealtorForShowcase } from '@/data/demoBuyerIntelligence';
import { pinStyleForComment } from '@/lib/workspaceComments';
import { roomLabel } from '@/lib/roomLabels';
import { pendingPinLabel, isPendingPinReady } from '@/lib/workspacePins';
import PropertyPhotoGallery from '@/components/workspace/PropertyPhotoGallery';
import OpenHouseTourPhotos from '@/components/workspace/OpenHouseTourPhotos';
import PhotoPinComposer from '@/components/workspace/PhotoPinComposer';
import PhotoPinDiscussionPreview from '@/components/workspace/PhotoPinDiscussionPreview';
import PinRoomStyleFields from '@/components/workspace/PinRoomStyleFields';
import PinRecipientMenu from '@/components/workspace/PinRecipientMenu';

const AI_HIGHLIGHTS = ['Good school district', 'Walkable area', 'Strong resale market', 'Nearby transit'];

function timeAgo(iso) {
  const d = Date.now() - new Date(iso).getTime();
  if (d < 60000) return 'just now';
  if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
  return `${Math.floor(d / 86400000)}d ago`;
}

function initials(name) {
  if (!name) return '?';
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function DiscussionFeed({
  comments,
  loading,
  activePinId,
  onSelectPin,
  onReply,
  replyTo,
  replyContent,
  setReplyContent,
  replySubmitting,
  onSubmitReply,
  onCancelReply,
  replyMedia,
  voiceIntentContext,
  canReply = true,
}) {
  const spatialPins = comments.filter((c) => c.pin_context != null && !c.parent_id);
  const getReplies = (parentId) => comments.filter((c) => c.parent_id === parentId);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (spatialPins.length === 0) {
    return (
      <div className="text-center py-10 px-4">
        <MapPin className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
        <p className="text-sm text-muted-foreground">No spatial discussions yet.</p>
        <p className="text-xs text-muted-foreground/60 mt-1">Drop a pin on the 3D view to start.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 p-4">
      {spatialPins.map((pin) => {
        const style = pinStyleForComment(pin);
        const pinReplies = getReplies(pin.id);
        const isActive = activePinId === pin.id;
        const isReplying = replyTo?.pinId === pin.id;
        const label = pin.author_role || pin.author_name?.split(' ')[0];

        return (
          <div
            key={pin.id}
            id={`workspace-comment-${pin.id}`}
            className={`rounded-2xl border-2 bg-card transition-all cursor-pointer ${style.border} ${
              isActive ? 'ring-2 ring-primary/30 shadow-md' : 'shadow-sm'
            }`}
            onClick={() => onSelectPin(isActive ? null : pin.id)}
          >
            <div className="p-3.5">
              <div className="flex items-center gap-2 mb-2">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${style.bg} ${style.text}`}>
                  {label}
                </span>
                {pin.attachment && pin.attachment !== 'general' && (
                  <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 rounded-full bg-secondary">
                    {roomLabel(pin.attachment)}
                  </span>
                )}
                {pin.pin_context === 'photo' && (
                  <span className="text-[10px] text-primary px-1.5 py-0.5 rounded-full bg-primary/10 font-semibold">
                    Photo pin
                  </span>
                )}
                <span className="text-[10px] text-muted-foreground ml-auto">{timeAgo(pin.created_date)}</span>
              </div>
              {!isVoiceOnlyComment(pin) && (
                <p className="text-sm text-foreground leading-relaxed">{pin.content}</p>
              )}
              <PhotoPinDiscussionPreview pin={pin} />
              <MessageMediaDisplay comment={pin} compact imageClassName="mt-2 rounded-lg max-h-28 w-full object-cover" />
              <div className="flex items-center gap-3 mt-2.5">
                {canReply && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReply({ pinId: pin.id, authorName: pin.author_name });
                  }}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                >
                  <Reply className="w-3 h-3" />
                  Reply
                </button>
                )}
                {(pin.like_count || 0) > 0 && (
                  <span className="text-xs text-muted-foreground ml-auto inline-flex items-center gap-0.5"><Heart className="w-3 h-3" /> {pin.like_count}</span>
                )}
              </div>
            </div>

            {(pinReplies.length > 0 || isReplying) && (
              <div className="border-t border-border/40 px-3 pb-3 pt-2 space-y-2">
                {pinReplies.map((r) => (
                  <div key={r.id} className="flex gap-2 pl-1">
                    <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-[10px] font-bold text-foreground shrink-0">
                      {initials(r.author_name)}
                    </div>
                    <div className="flex-1 bg-secondary/50 rounded-xl px-3 py-2">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-semibold text-foreground">{r.author_name}</span>
                        <span className="text-[10px] text-muted-foreground ml-auto">{timeAgo(r.created_date)}</span>
                      </div>
                      {!isVoiceOnlyComment(r) && (
                        <p className="text-xs text-foreground leading-relaxed">{r.content}</p>
                      )}
                      <MessageMediaDisplay comment={r} compact imageClassName="mt-1.5 rounded-lg max-h-20 w-full object-cover" />
                    </div>
                  </div>
                ))}

                {isReplying && canReply && (
                  <div className="pl-1 pt-1" onClick={(e) => e.stopPropagation()}>
                    <MessageComposer
                      value={replyContent}
                      onChange={setReplyContent}
                      media={replyMedia}
                      onSend={onSubmitReply}
                      sending={replySubmitting}
                      placeholder="Tap mic to reply, or type..."
                      intentContext={voiceIntentContext}
                    />
                    <button type="button" onClick={onCancelReply} className="mt-1 px-2 text-xs text-muted-foreground hover:text-foreground">
                      Cancel reply
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DetailsTab({ showcase }) {
  const platform = getListingPlatform(showcase.mls_link);
  const daysOnMarket = getDaysOnMarket(showcase);
  const pricePerSqft = computePricePerSqft(showcase.price, showcase.sqft);
  const monthly = resolveMonthlyPayment(showcase);

  return (
    <div className="p-4 space-y-4 overflow-y-auto">
      {showcase.thumbnail_url && (
        <div className="rounded-2xl overflow-hidden border border-border/60 shadow-sm">
          <img
            src={showcase.thumbnail_url}
            alt={showcase.title || 'Property exterior'}
            className="w-full aspect-[16/10] object-cover"
          />
        </div>
      )}
      {showcase.price && (
        <div>
          <p className="text-2xl font-display font-bold text-foreground">{showcase.price}</p>
          {monthly && (
            <p className="text-sm text-muted-foreground mt-1">{formatMonthlyPayment(monthly)}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3 text-sm text-foreground">
        {showcase.beds != null && <span><strong>{showcase.beds}</strong> bed</span>}
        {showcase.baths != null && <span><strong>{showcase.baths}</strong> bath</span>}
        {showcase.sqft != null && <span><strong>{Number(showcase.sqft).toLocaleString()}</strong> sqft</span>}
      </div>

      {showcase.description && (
        <p className="text-sm text-muted-foreground leading-relaxed">{showcase.description}</p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {AI_HIGHLIGHTS.map((h) => (
          <span key={h} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-primary/5 text-primary border border-primary/15">
            <Check className="w-3 h-3" />
            {h}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {[
          { icon: Home, label: 'Type', value: showcase.property_type },
          { icon: Calendar, label: platform || 'DOM', value: daysOnMarket != null ? `${daysOnMarket} days` : null },
          { iconLabel: 'HOA', label: 'HOA', value: formatHoaFee(showcase.hoa_fee) },
          { icon: Square, label: '/sqft', value: pricePerSqft ? formatCurrency(pricePerSqft) : null },
          { icon: Hammer, label: 'Built', value: showcase.year_built ? String(showcase.year_built) : null },
        ].filter((d) => d.value).map(({ icon: Icon, label, value, iconLabel }) => (
          <div key={label} className="rounded-xl border border-border/60 bg-secondary/30 px-3 py-2.5">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              {iconLabel ? (
                <span className="text-[9px] font-bold text-muted-foreground">{iconLabel}</span>
              ) : Icon ? (
                <Icon className="w-3.5 h-3.5 text-muted-foreground" />
              ) : null}
              <span className="text-sm font-semibold text-foreground">{value}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function BuyerWorkspaceSidebar({
  showcase,
  expanded = false,
  activeTab,
  onTabChange,
  activeChannel = 'family',
  onChannelChange,
  comments,
  loading,
  canParticipate = true,
  readOnly = false,
  activePinId,
  onSelectPin,
  onReply,
  replyTo,
  replyContent,
  setReplyContent,
  replySubmitting,
  onSubmitReply,
  onCancelReply,
  onMessageRealtor,
  replyMedia,
  voiceIntentContext,
  currentUser,
  photoPins = [],
  onPinPhoto,
  photoPinSession = null,
  mapPinSession = null,
  showRecipientMenu = false,
  onCloseRecipientMenu,
  invites = [],
  onRecipientSelect,
  onInvite,
}) {
  const realtor = getDemoRealtorForShowcase(showcase?.id);
  const hasMapPin = Boolean(mapPinSession?.pendingPin);

  const tabs = [
    { id: 'discussion', label: 'Discuss', icon: MessageSquare },
    { id: 'photos', label: 'Photos', icon: Images },
    { id: 'details', label: 'Details', icon: Info },
  ];

  return (
    <aside className={expanded
      ? "w-full flex flex-col flex-1 min-h-0 md:h-full bg-muted rounded-2xl overflow-hidden border border-border/40"
      : "w-full md:max-w-[380px] shrink-0 flex flex-col flex-1 min-h-0 md:h-full md:flex-none bg-muted rounded-2xl md:rounded-none overflow-hidden border border-border/40 md:border-0 md:border-l md:border-border/60"
    }>
      <div className="relative flex border-b border-border/60 bg-card shrink-0 overflow-x-auto [scrollbar-width:none]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const pulse = tab.id === 'discussion' && hasMapPin;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative flex-1 min-w-[4.5rem] flex flex-col items-center gap-0.5 py-2.5 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap px-1 ${
                selected
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              } ${pulse ? 'animate-pulse' : ''}`}
            >
              {selected ? (
                <span className="pointer-events-none absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-primary" aria-hidden />
              ) : null}
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'discussion' && hasMapPin && (
        <div className="p-3 border-b border-emerald-500/20 bg-emerald-500/5 shrink-0 space-y-2">
          <div className="flex items-center gap-2 text-xs text-emerald-700 font-semibold">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 min-w-0">
              New pin · {pendingPinLabel(mapPinSession.pendingPin)} · {roomLabel(mapPinSession.room)}
            </span>
            <button
              type="button"
              onClick={mapPinSession.onCancel}
              className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              aria-label="Cancel pin"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <PinRoomStyleFields
            showcase={showcase}
            currentUser={currentUser}
            room={mapPinSession.room}
            onRoomChange={mapPinSession.onRoomChange}
            styleAttachment={mapPinSession.styleAttachment}
            onStyleAttachmentChange={mapPinSession.onStyleAttachmentChange}
          />
          <div className="relative">
            <MessageComposer
              inputId="workspace-pin-input"
              value={mapPinSession.pinContent}
              onChange={mapPinSession.onPinContentChange}
              media={mapPinSession.pinMedia}
              onSend={mapPinSession.onPinSend}
              deferClear
              sending={mapPinSession.pinSubmitting}
              disabled={!isPendingPinReady(mapPinSession.pendingPin) || showRecipientMenu}
              placeholder="Describe what you pinned..."
              sendLabel="Pin"
              intentContext={mapPinSession.intentContext}
            />
            {showRecipientMenu && (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-40"
                  aria-label="Close recipient menu"
                  onClick={onCloseRecipientMenu}
                />
                <PinRecipientMenu
                  invites={invites}
                  showcase={showcase}
                  onSelect={onRecipientSelect}
                  onInvite={onInvite}
                  onClose={onCloseRecipientMenu}
                />
              </>
            )}
          </div>
        </div>
      )}
      {activeTab === 'discussion' && realtor && (
        <div className="p-4 border-b border-border/40 bg-card shrink-0">
          <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-sm">
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center text-sm font-bold text-primary shrink-0">
              {initials(realtor.name)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">{realtor.name}</p>
              <p className="text-xs text-muted-foreground">{realtor.title}</p>
              <p className="text-[10px] text-emerald-600 font-medium mt-0.5">● {realtor.status}</p>
            </div>
            <button
              type="button"
              onClick={onMessageRealtor}
              className="p-2 rounded-xl border border-border hover:bg-secondary transition-colors"
              title="Message realtor"
            >
              <MessageSquare className="w-4 h-4 text-primary" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'discussion' && (
        <ChannelToggle value={activeChannel} onChange={onChannelChange} />
      )}
      <div className="flex-1 overflow-y-auto min-h-0">
        {readOnly && activeTab === 'discussion' && (
          <p className="px-4 py-3 text-xs text-muted-foreground border-b border-border/40 bg-secondary/30">
            Listing agents can view buyer workspaces from analytics — not participate here.
          </p>
        )}
        {activeTab === 'discussion' ? (
          <DiscussionFeed
            comments={comments}
            loading={loading}
            activePinId={activePinId}
            onSelectPin={onSelectPin}
            onReply={onReply}
            replyTo={replyTo}
            replyContent={replyContent}
            setReplyContent={setReplyContent}
            replySubmitting={replySubmitting}
            onSubmitReply={onSubmitReply}
            onCancelReply={onCancelReply}
            replyMedia={replyMedia}
            voiceIntentContext={voiceIntentContext}
            canReply={canParticipate || readOnly}
          />
        ) : activeTab === 'photos' ? (
          <>
            {photoPinSession && (
              <PhotoPinComposer
                photo={photoPinSession.photo}
                position={photoPinSession.position}
                onPositionChange={photoPinSession.onPositionChange}
                existingPins={photoPinSession.existingPins}
                room={photoPinSession.room}
                onRoomChange={photoPinSession.onRoomChange}
                styleAttachment={photoPinSession.styleAttachment}
                onStyleAttachmentChange={photoPinSession.onStyleAttachmentChange}
                showcase={showcase}
                currentUser={currentUser}
                value={photoPinSession.pinContent}
                onChange={photoPinSession.onPinContentChange}
                media={photoPinSession.pinMedia}
                onSend={photoPinSession.onPinSend}
                sending={photoPinSession.pinSubmitting}
                onCancel={photoPinSession.onCancel}
                intentContext={photoPinSession.intentContext}
                showRecipientMenu={showRecipientMenu}
                onCloseRecipientMenu={onCloseRecipientMenu}
                invites={invites}
                onRecipientSelect={onRecipientSelect}
                onInvite={onInvite}
              />
            )}
            <PropertyPhotoGallery
              showcase={showcase}
              photoPins={photoPins}
              onPinPhoto={onPinPhoto}
              currentUser={currentUser}
              photoPinSession={photoPinSession}
              showRecipientMenu={showRecipientMenu}
              onCloseRecipientMenu={onCloseRecipientMenu}
              invites={invites}
              onRecipientSelect={onRecipientSelect}
              onInvite={onInvite}
            />
            <OpenHouseTourPhotos
              showcase={showcase}
              currentUser={currentUser}
              onPinPhoto={onPinPhoto}
            />
          </>
        ) : (
          <DetailsTab showcase={showcase} />
        )}
      </div>
    </aside>
  );
}