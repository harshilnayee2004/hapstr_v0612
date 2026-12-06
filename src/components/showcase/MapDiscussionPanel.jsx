import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { MessageCircle, X, Loader2 } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { track } from '@/lib/analytics';
import MessageComposer from '../workspace/MessageComposer';
import MessageMediaDisplay, { isVoiceOnlyComment } from '../workspace/MessageMediaDisplay';
import { defaultContentForMedia } from '@/lib/messageMedia';
import { buildVoiceIntentContext } from '@/lib/voiceIntentSignals';
import { createClassicWorkspaceComment, listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';

import { ROOM_OPTIONS } from '@/lib/roomLabels';

const ROOMS = [
  { value: 'general', label: 'General' },
  ...ROOM_OPTIONS.filter((r) => r.attachment !== 'general').map((r) => ({
    value: r.attachment,
    label: r.label,
  })),
];

export default function MapDiscussionPanel({ showcase, onEngagementSignal, canParticipate = true }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [room, setRoom] = useState('general');
  const [user, setUser] = useState(null);
  const bottomRef = useRef(null);
  const qc = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(u => setUser(u)).catch(() => {});
  }, []);

  const { data: commentResult, isLoading } = useQuery({
    queryKey: ['map-comments', showcase?.id, room],
    queryFn: () => listClassicWorkspaceComments({
      showcase_id: showcase.id,
      attachment: room,
      sort: '-created_date',
      limit: 50,
    }),
    enabled: !!showcase?.id && open && canParticipate,
    refetchInterval: open ? 8000 : false,
  });

  const comments = commentResult?.comments ?? [];

  const sorted = [...comments].reverse();

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sorted.length, open]);

  const sendMutation = useMutation({
    mutationFn: async ({ text, mediaFields }) => {
      const content = text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name);
      await createClassicWorkspaceComment({
        showcase_id: showcase.id,
        content,
        attachment: room,
        type: 'comment',
        author_role: user?.role || 'buyer',
        ...mediaFields,
      });
      onEngagementSignal?.({ type: 'comment', room });
      track('discussion_comment_sent', { showcase_id: showcase.id, room });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['map-comments', showcase?.id, room] });
    },
  });

  const handleSend = async (text, mediaFields = {}) => {
    if (sendMutation.isPending) return;
    if (!text.trim() && !mediaFields.media_url) return;
    await sendMutation.mutateAsync({ text, mediaFields });
  };

  if (!canParticipate) return null;

  const unreadCount = comments.length;

  return (
    <div className="absolute left-4 bottom-28 z-30 flex flex-col items-end gap-2">
      <button
        onClick={() => setOpen(o => !o)}
        className="relative flex items-center gap-2 px-3 py-2 bg-black/75 backdrop-blur border border-white/15 rounded-xl text-xs font-semibold text-white hover:bg-black/85 shadow-lg transition-all"
      >
        <MessageCircle className="w-3.5 h-3.5 text-blue-300" />
        Discuss
        {!open && unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] flex items-center justify-center font-bold">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="w-80 bg-black/80 backdrop-blur-xl border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ maxHeight: '420px' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-blue-300" />
              <span className="text-sm font-bold text-white">Discussion</span>
              <span className="text-xs text-white/40">{showcase?.title}</span>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/40 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex gap-1 px-3 py-2 border-b border-white/10 overflow-x-auto scrollbar-none">
            {ROOMS.map(r => (
              <button
                key={r.value}
                onClick={() => setRoom(r.value)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                  room === r.value
                    ? 'bg-blue-500/30 text-blue-200 border border-blue-400/40'
                    : 'text-white/50 hover:text-white/80 hover:bg-white/5'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 min-h-[160px]">
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-5 h-5 text-white/30 animate-spin" />
              </div>
            ) : sorted.length === 0 ? (
              <div className="text-center text-white/30 text-xs pt-8">
                No comments yet for this area.<br />Be the first to share your thoughts!
              </div>
            ) : (
              sorted.map(c => (
                <div key={c.id} className={`flex gap-2 ${c.author_id === user?.id ? 'flex-row-reverse' : ''}`}>
                  <div className="w-6 h-6 rounded-full bg-blue-500/30 flex items-center justify-center text-[10px] font-bold text-blue-200 shrink-0">
                    {(c.author_name || 'G')[0].toUpperCase()}
                  </div>
                  <div className={`max-w-[75%] ${c.author_id === user?.id ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                    <span className="text-[10px] text-white/40">{c.author_name}</span>
                    <div className={`px-3 py-2 rounded-xl text-xs text-white leading-relaxed ${
                      c.author_id === user?.id ? 'bg-blue-600/50' : 'bg-white/10'
                    }`}>
                      {!isVoiceOnlyComment(c) && c.content}
                      <MessageMediaDisplay
                        comment={c}
                        compact
                        variant="dark"
                        imageClassName="mt-2 rounded-lg max-h-28 w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <div className="px-3 py-3 border-t border-white/10">
            <MessageComposer
              value={message}
              onChange={setMessage}
              onSend={handleSend}
              sending={sendMutation.isPending}
              variant="dark"
              placeholder={`Comment on ${ROOMS.find(r => r.value === room)?.label}...`}
              intentContext={buildVoiceIntentContext({ showcase, user, context: 'map_discussion' })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
