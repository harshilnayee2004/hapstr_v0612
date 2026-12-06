import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Loader2, Send } from 'lucide-react';
import folderChatApi from '@/components/openhouse/folderChatApi';

export default function FolderChatComposer({ albumId, onSent }) {
  const [content, setContent] = useState('');
  const send = useMutation({ mutationFn: () => folderChatApi(albumId, { action: 'send', content }), onSuccess: () => { setContent(''); onSent(); } });
  return (
    <form onSubmit={(e) => { e.preventDefault(); send.mutate(); }} className="sticky bottom-0 mt-5 border-t border-border bg-background py-4">
      <label htmlFor="folder-message" className="sr-only">Message your realtor</label>
      <div className="flex items-end gap-2">
        <textarea id="folder-message" value={content} onChange={(e) => setContent(e.target.value)} maxLength={4000} rows={2} placeholder="Message your realtor…" className="min-w-0 flex-1 resize-none rounded-xl border border-input bg-card p-3 text-sm text-card-foreground" />
        <button type="submit" aria-label="Send message" disabled={send.isPending || !content.trim()} className="rounded-xl bg-primary p-3 text-primary-foreground disabled:opacity-50">{send.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}</button>
      </div>
      {send.error ? <p role="alert" className="mt-2 text-sm text-destructive">{send.error.response?.data?.error || send.error.message}</p> : null}
    </form>
  );
}