import { useEffect, useRef, useState } from 'react';
import { MapPin, X, Send, Loader2, UserPlus, AtSign } from 'lucide-react';
import { ROOM_OPTIONS } from '@/lib/roomLabels';
import {
  buildInviteRecipient,
  buildRealtorRecipient,
  formatInviteRole,
  shouldShowRealtorRecipient,
} from '@/lib/workspaceRecipients';

/**
 * Floating popup that appears immediately after a workspace pin is dropped on
 * the 3D map, letting the user write and send a note right at the spot — no
 * need to scroll over to the Discussion tab.
 *
 * On submit it calls onSend(text), which the page wires to the same composer
 * flow used by the sidebar (opens the recipient menu).
 */
export default function PendingPinNoteBar({
  room,
  onRoomChange,
  onSend,
  onCancel,
  submitting = false,
  placeholder = 'Leave a note at this spot…',
  invites = [],
  showcase = null,
  tag = null,
  onTagChange,
  onInviteFamily,
}) {
  const [text, setText] = useState('');
  const [showTagMenu, setShowTagMenu] = useState(false);
  const tagMenuRef = useRef(null);
  const inputRef = useRef(null);

  const realtorRecipient = shouldShowRealtorRecipient(showcase)
    ? buildRealtorRecipient(showcase)
    : null;

  useEffect(() => {
    setText('');
    // Auto-focus the bar when it pops up.
    const timer = setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 80);
    return () => clearTimeout(timer);
  }, []);

  const canSend = text.trim().length > 0 && !submitting;

  const handleSend = () => {
    if (!canSend) return;
    onSend(text.trim(), tag);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSend();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  };

  const handleSelectInvite = (invite) => {
    onTagChange?.(buildInviteRecipient(invite));
    setShowTagMenu(false);
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50);
  };

  const handleSelectRealtor = () => {
    if (!realtorRecipient) return;
    onTagChange?.(realtorRecipient);
    setShowTagMenu(false);
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50);
  };

  const handleInviteNew = () => {
    setShowTagMenu(false);
    onInviteFamily?.();
  };

  // Close the tag dropdown when clicking outside it.
  useEffect(() => {
    if (!showTagMenu) return;
    const onDown = (e) => {
      if (tagMenuRef.current && !tagMenuRef.current.contains(e.target)) {
        setShowTagMenu(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showTagMenu]);

  const rooms = Array.isArray(ROOM_OPTIONS) ? ROOM_OPTIONS : [];

  return (
    <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,460px)] flex flex-col gap-2 p-3 rounded-2xl bg-white/95 backdrop-blur border border-pink-300/60 shadow-[0_12px_40px_rgba(255,61,139,0.20)]">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A1A2E]">
          <MapPin className="w-3.5 h-3.5" />
          Pin dropped — add your note
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          aria-label="Cancel pin"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <textarea
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        rows={2}
        placeholder={placeholder}
        className="w-full px-3 py-2 text-sm bg-white text-gray-900 border border-gray-200 rounded-lg resize-none placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-pink-500"
      />

      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={room}
          onChange={(e) => onRoomChange(e.target.value)}
          className="px-2.5 py-1.5 text-xs font-medium bg-gray-100 text-gray-800 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-500"
          aria-label="Room"
        >
          {rooms.map((r) => (
            <option key={r.attachment} value={r.attachment}>{r.label}</option>
          ))}
        </select>

        <div className="relative" ref={tagMenuRef}>
          {tag ? (
            <button
              type="button"
              onClick={() => onTagChange?.(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-pink-100 text-pink-700 border border-pink-300 rounded-lg hover:bg-pink-200 transition-colors"
              title="Remove tag"
            >
              <AtSign className="w-3 h-3" />
              <span className="max-w-[110px] truncate">{tag.label}</span>
              <span className="text-[10px] text-pink-500/80">· {tag.role}</span>
              <X className="w-3 h-3" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowTagMenu((s) => !s)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Tag someone
            </button>
          )}

          {showTagMenu && (
            <div className="absolute bottom-full mb-2 left-0 w-56 bg-white border border-gray-200 rounded-xl shadow-xl z-[60] overflow-hidden">
              {realtorRecipient && (
                <button
                  type="button"
                  onClick={handleSelectRealtor}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-pink-50 transition-colors border-b border-gray-100"
                >
                  {realtorRecipient.photo ? (
                    <img
                      src={realtorRecipient.photo}
                      alt=""
                      className="w-5 h-5 rounded-full object-cover shrink-0"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : (
                    <AtSign className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                  )}
                  <span className="text-xs font-medium text-gray-800 truncate">{realtorRecipient.label}</span>
                  <span className="text-[10px] text-gray-400 ml-auto shrink-0">Seller Agent</span>
                </button>
              )}
              {invites.length > 0 && (
                <div className="max-h-40 overflow-y-auto">
                  {invites.map((inv) => {
                    const r = buildInviteRecipient(inv);
                    return (
                      <button
                        key={inv.id || inv.invitee_email}
                        type="button"
                        onClick={() => handleSelectInvite(inv)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-pink-50 transition-colors"
                      >
                        <AtSign className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                        <span className="text-xs font-medium text-gray-800 truncate">{r.label}</span>
                        <span className="text-[10px] text-gray-400 ml-auto">{formatInviteRole(inv)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                onClick={handleInviteNew}
                className="w-full flex items-center gap-2 px-3 py-2 text-left bg-pink-50/60 hover:bg-pink-100 transition-colors border-t border-gray-100"
              >
                <UserPlus className="w-3.5 h-3.5 text-pink-500" />
                <span className="text-xs font-semibold text-pink-700">Invite new family member</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleSend}
          disabled={!canSend}
          className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 bg-[#1A1A2E] text-white text-xs font-semibold rounded-full shadow-sm hover:bg-pink-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {submitting ? (
            <><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving…</>
          ) : (
            <><Send className="w-3.5 h-3.5" />Send note</>
          )}
        </button>
      </div>

      <p className="text-[10px] text-gray-400">
        {realtorRecipient
          ? 'Tag the seller agent or family · ⌘/Ctrl + Enter to send · Esc to cancel'
          : 'Tag a family member to @mention them · ⌘/Ctrl + Enter to send · Esc to cancel'}
      </p>
    </div>
  );
}
