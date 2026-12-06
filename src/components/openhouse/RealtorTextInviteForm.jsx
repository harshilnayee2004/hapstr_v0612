import { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import folderChatApi from '@/components/openhouse/folderChatApi';

export default function RealtorTextInviteForm({ albumId, onSent }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const invite = useMutation({ mutationFn: () => folderChatApi(albumId, { action: 'invite', name, phone }), onSuccess: onSent });
  return (
    <form onSubmit={(event) => { event.preventDefault(); invite.mutate(); }} className="space-y-4">
      <p className="text-sm text-muted-foreground">Invite your realtor to this folder by text, then start chatting here. They’ll sign in to join this private conversation.</p>
      <label className="block text-sm font-medium">Realtor’s name
        <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-3 text-foreground" />
      </label>
      <label className="block text-sm font-medium">Phone number
        <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="+1 (555) 123-4567" className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-3 text-foreground" />
      </label>
      <p className="text-xs text-muted-foreground">Only invite a realtor who expects to hear from you. The invitation expires in seven days.</p>
      {invite.error ? <p role="alert" className="text-sm text-destructive">{invite.error.response?.data?.error || invite.error.message}</p> : null}
      <button type="submit" disabled={invite.isPending || !name.trim() || !phone.trim()} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50">
        {invite.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send text invitation
      </button>
    </form>
  );
}