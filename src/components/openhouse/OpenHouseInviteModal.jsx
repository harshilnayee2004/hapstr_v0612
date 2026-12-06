import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { shareChannelAction } from '@/lib/inviteShare';
import prepareOpenHouseInvitation from '@/lib/openHouseInvitation';
import prepareTourItemInvitation from '@/lib/tourItemInvitation';
import OpenHouseInviteChannels from '@/components/openhouse/OpenHouseInviteChannels';
import { Loader2, MessageCircle, Phone, Users, X } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';


/**
 * Open-house invite by text: the buyer types a phone number and we text that
 * person a link into this home's workspace, so they can join the discussion.
 */
export default function OpenHouseInviteModal({
  open,
  openHouse,
  showcase,
  buyerName = '',
  user,
  onClose,
  onSent,
  item = null,
  albumAccessToken = null,
}) {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const [sharing, setSharing] = useState(null);

  if (!open) return null;

  const propertyLabel = item ? (!item.image_url && !item.file_uri ? 'this note' : item.media_type === 'video' ? 'this video' : 'this photo') : showcase?.address || showcase?.title || openHouse?.title || 'this home';

  const handleShare = async (channel) => {
    if (!name.trim() || sending || (channel === 'sms' && !phone.trim())) return;
    setSending(true);
    setSharing(channel);
    try {
      const invite = item
        ? await prepareTourItemInvitation({ item, albumAccessToken, user, buyerName, name: name.trim() })
        : await prepareOpenHouseInvitation({ openHouse, showcase, user, buyerName, name: name.trim(), channel, phone: phone.trim() });
      if (channel === 'sms') {
        const { data } = await base44.functions.invoke('openhouse/sendInviteText', {
          phone: phone.trim(), invite_link: invite.url, inviter_name: invite.inviterName,
          invitee_name: name.trim(), property: propertyLabel,
        });
        if (data?.error || data?.success === false) throw new Error(data.error || 'Could not send invite');
        toast({ title: 'Invite sent', description: `${name.trim()} just got a text with your invite.` });
        setPhone('');
        setName('');
        onSent?.();
      } else {
        await shareChannelAction(channel, invite);
        const copied = ['copy', 'instagram'].includes(channel) || (channel === 'more' && !navigator.share);
        toast({ title: copied ? 'Invite copied' : 'Invitation ready', description: copied ? 'Paste it into your message.' : 'Finish sending the invitation in your chosen app.' });
      }
    } catch (err) {
      if (err.name !== 'AbortError') toast({ title: 'Could not share invite', description: err?.response?.data?.error || err.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setSending(false);
      setSharing(null);
    }
  };
  const handleSubmit = (e) => { e.preventDefault(); handleShare('sms'); };

  return (
    <div
      className={`fixed inset-0 ${item ? 'z-[80]' : 'z-50'} bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center`}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[90svh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#E4DCD2] bg-[#F6F1EA] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#1A1A2E]/10 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-[#1A1A2E]" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#8A847C] hover:text-[#1A1A2E]"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2 className="text-lg font-semibold text-[#1A1A2E] mt-3">
          {item ? `Invite someone to view ${propertyLabel}` : 'Invite someone to this home'}
        </h2>
        <p className="text-sm text-[#6F6A63] mt-1.5">
          Invite them to {propertyLabel} by text, email, or a messaging app.
          {item && ' They must sign in and can view only this item, not your folder or other notes and media.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label className="block text-sm text-foreground">
            Their name (required)
            <input type="text" value={name} onChange={(e) => setName(e.target.value)}
              required autoFocus maxLength={120} autoComplete="name" placeholder="Their name"
              className="mt-1 w-full h-12 rounded-xl bg-secondary border border-border px-3 text-sm text-secondary-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
          </label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A847C]" />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number (for text invites)"
              className="w-full h-12 rounded-xl bg-white border border-[#E4DCD2] pl-9 pr-3 text-sm text-[#1A1A2E] placeholder:text-[#8A847C] focus:outline-none focus:border-[#1A1A2E]/40"
            />
          </div>

          <button
            type="submit"
            disabled={sending || !name.trim() || !phone.trim()}
            className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold disabled:opacity-60"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
            Send text invite
          </button>
          <OpenHouseInviteChannels disabled={sending || !name.trim()} sharing={sharing} onShare={handleShare} />
          <button
            type="button"
            onClick={onClose}
            className="w-full text-center text-xs text-[#8A847C] hover:text-[#6F6A63] py-1"
          >
            {item ? 'Close' : 'Skip — just open the workspace'}
          </button>
        </form>
      </div>
    </div>
  );
}