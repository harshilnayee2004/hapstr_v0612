import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, MessageCircle, UserPlus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import useFolderChat from '@/components/openhouse/useFolderChat';
import FolderChatMessages from '@/components/openhouse/FolderChatMessages';
import FolderChatComposer from '@/components/openhouse/FolderChatComposer';
import RealtorTextInviteForm from '@/components/openhouse/RealtorTextInviteForm';

export default function TourFolderChat() {
  const { albumId } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const [inviting, setInviting] = useState(params.get('inviteRealtor') === '1');
  const chat = useFolderChat(albumId, params.get('invite'));
  const details = chat.data?.pages[0];
  const missing = chat.error?.response?.status === 404;
  useEffect(() => {
    if (!missing) return;
    const meta = document.createElement('meta'); meta.name = 'prerender-status-code'; meta.content = '404';
    document.head.appendChild(meta); return () => meta.remove();
  }, [missing]);
  const backTo = location.state?.backTo || '/buyer-open-house';
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-5 text-foreground">
      <Link to={backTo} className="mb-5 inline-flex items-center gap-2 self-start text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" /> Back to my folders</Link>
      {chat.isPending ? <Loader2 aria-label="Loading chat" className="m-auto h-8 w-8 animate-spin text-primary" /> : chat.error ? <div role="alert" className="rounded-xl border border-border p-6"><p>{chat.error.response?.data?.error || chat.error.message}</p><button onClick={() => chat.refetch()} className="mt-4 text-primary">Try again</button></div> : <>
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div className="min-w-0"><p className="flex items-center gap-2 text-xs text-primary"><MessageCircle className="h-4 w-4" /> Folder chat</p><h1 className="mt-1 break-words text-xl font-semibold">{details.title}</h1><p className="mt-1 text-xs text-muted-foreground">Private to the buyer and invited realtors</p></div>
          {details.is_owner ? <button onClick={() => setInviting(true)} className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-3 text-sm text-primary"><UserPlus className="h-4 w-4" /> Invite realtor</button> : null}
        </header>
        {details.is_owner && !details.has_invitations ? <button onClick={() => setInviting(true)} className="mb-5 rounded-xl border border-dashed border-border p-5 text-left text-sm text-muted-foreground">Invite your realtor to this folder by text to start chatting.</button> : null}
        {details.is_owner && details.has_invitations && !details.participants.length ? <p className="mb-5 text-sm text-muted-foreground">Invitation sent. Your realtor can join from the text link. Messages you write now will be waiting here.</p> : null}
        {chat.hasNextPage ? <button disabled={chat.isFetchingNextPage} onClick={() => chat.fetchNextPage()} className="mb-4 text-sm text-primary">{chat.isFetchingNextPage ? 'Loading…' : 'Load earlier messages'}</button> : null}
        <div className="flex-1"><FolderChatMessages pages={chat.data.pages} userId={details.current_user_id} /></div>
        <FolderChatComposer albumId={albumId} onSent={chat.refresh} />
        <Dialog open={inviting && details.is_owner} onOpenChange={setInviting}><DialogContent><DialogHeader><DialogTitle>Invite your realtor to this folder</DialogTitle></DialogHeader>
          <RealtorTextInviteForm albumId={albumId} onSent={() => { setInviting(false); chat.refresh(); toast({ title: 'Text invitation sent', description: 'Your realtor can join this folder’s chat from the link.' }); }} />
        </DialogContent></Dialog>
      </>}
    </main>
  );
}