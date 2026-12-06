import { useState } from 'react';
import { MapPin, Sparkles, X } from 'lucide-react';
import { ROOM_OPTIONS, roomLabel } from '@/lib/roomLabels';
import RoomStylePicker from '@/components/workspace/RoomStylePicker';

/**
 * Room + optional AI style fields for spatial pin notes.
 */
export default function PinRoomStyleFields({
  showcase,
  currentUser,
  room,
  onRoomChange,
  styleAttachment,
  onStyleAttachmentChange,
  disabled = false,
}) {
  const [showStylePicker, setShowStylePicker] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
        <label className="text-[11px] font-semibold text-muted-foreground shrink-0">Room</label>
        <select
          value={room}
          onChange={(e) => onRoomChange(e.target.value)}
          disabled={disabled}
          className="flex-1 text-xs px-2 py-1.5 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
        >
          {ROOM_OPTIONS.map((r) => (
            <option key={r.attachment} value={r.attachment}>
              {r.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setShowStylePicker((v) => !v)}
          disabled={disabled}
          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-60 ${
            showStylePicker || styleAttachment
              ? 'bg-primary/15 text-primary border border-primary/30'
              : 'bg-secondary text-muted-foreground border border-border hover:text-foreground'
          }`}
        >
          <Sparkles className="w-3 h-3" />
          AI style
        </button>
      </div>

      {styleAttachment?.imageUrl && (
        <div className="flex items-center gap-2 p-2 rounded-xl border border-primary/25 bg-primary/5">
          <img src={styleAttachment.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold text-foreground truncate">
              {styleAttachment.styleLabel} · {roomLabel(styleAttachment.room)}
            </p>
            <p className="text-[10px] text-muted-foreground">Attached to pin note</p>
          </div>
          <button type="button" onClick={() => onStyleAttachmentChange(null)} aria-label="Remove style">
            <X className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
        </div>
      )}

      {showStylePicker && (
        <div className="rounded-xl border border-border/60 bg-muted/50 p-2">
          <RoomStylePicker
            showcase={showcase}
            currentUser={currentUser}
            selectedRoom={room === 'general' ? 'kitchen' : room}
            onRoomChange={onRoomChange}
            compact
            onStyleApplied={(style) => {
              onStyleAttachmentChange(style);
              setShowStylePicker(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
