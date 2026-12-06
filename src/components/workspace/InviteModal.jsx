import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { track } from '@/lib/analytics';
import {
  buildInviteMessage,
  buildInviteUrl,
  INVITE_SHARE_CHANNELS,
  shareChannelAction,
} from '@/lib/inviteShare';
import { mentionTokenFromName } from '@/lib/workspaceRecipients';
import {
  X, UserPlus, Loader2, Check, Palette, Heart, User, UsersRound, Briefcase, Handshake,
} from 'lucide-react';

const ALL_ROLES = ['Spouse', 'Mom', 'Dad', 'Son', 'Daughter', 'Family Member', 'Interior Designer', 'Buyer Agent', 'Seller Agent', 'Other'];

const ROLE_ICONS = {
  Spouse: Heart,
  Mom: User,
  Dad: User,
  Son: User,
  Daughter: User,
  'Family Member': UsersRound,
  'Interior Designer': Palette,
  'Buyer Agent': Briefcase,
  'Seller Agent': Handshake,
  Other: User,
};

function genToken() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function roleLabel(role) {
  if (role === 'Family Member') return 'Family';
  if (role === 'Interior Designer') return 'Designer';
  return role;
}

export default function InviteModal({ showcase, onClose, currentUser, defaultRole = '', onInvited }) {
  const [role, setRole] = useState(defaultRole);
  const [name, setName] = useState('');
  const [customRole, setCustomRole] = useState('');
  const [sharingChannel, setSharingChannel] = useState(null);
  const [sentChannel, setSentChannel] = useState(null);

  const isDemo = showcase?.id?.startsWith('demo-showcase');

  const sellerAgent = {
    name: showcase?.realtor_name || '',
    photo: showcase?.realtor_photo_url || '',
    email: showcase?.realtor_email || '',
    phone: showcase?.realtor_phone || '',
    license: showcase?.realtor_license_info || '',
  };
  const hasSellerAgent = Boolean(sellerAgent.name || sellerAgent.photo || sellerAgent.email);
  // Listing already has a seller-agent host — they are taggable immediately.
  // Don't ask users to invite them again via the role picker.
  const ROLES = hasSellerAgent
    ? ALL_ROLES.filter((r) => r !== 'Seller Agent')
    : ALL_ROLES;

  const persistInvite = async (channelId, token) => {
    const inviteeEmail = `${channelId}.${token}@share.pending`;
    if (isDemo) return;

    await base44.entities.ClassicWorkspaceInvite.create({
      showcase_id: showcase.id,
      inviter_id: currentUser?.id || '',
      inviter_name: currentUser?.full_name || 'Your agent',
      invitee_email: inviteeEmail,
      invitee_name: name,
      role,
      custom_role: role === 'Other' ? customRole : '',
      invite_token: token,
      status: 'pending',
    });

    const now = new Date().toISOString();
    try {
      const inviterLeads = await base44.entities.BuyerLead.filter({
        email: currentUser?.email,
        showcase_id: showcase.id,
      });
      if (inviterLeads.length > 0) {
        const lead = inviterLeads[0];
        const isDesigner = role === 'Interior Designer';
        const shared = Array.isArray(lead.shared_properties) ? [...lead.shared_properties] : [];
        if (showcase.id && !shared.includes(showcase.id)) shared.push(showcase.id);
        await base44.entities.BuyerLead.update(lead.id, {
          collaborators_count: (lead.collaborators_count || 0) + 1,
          listing_shares: (lead.listing_shares || 0) + 1,
          shared_properties: shared,
          buyer_intent_score: Math.min(100, (lead.buyer_intent_score || 50) + (isDesigner ? 8 : 5)),
        });
      }
    } catch {
      // non-blocking
    }

    try {
      if (showcase?.id) {
        await base44.entities.Showcase.update(showcase.id, {
          buyer_share_count: (showcase.buyer_share_count || 0) + 1,
        });
      }
    } catch {
      // non-blocking
    }

    track('workspace_invite_sent', { showcase_id: showcase.id, role, channel: channelId });
  };

  const handleShare = async (channelId) => {
    if (!role || sharingChannel) return;
    setSharingChannel(channelId);

    try {
      const token = genToken();
      const inviteUrl = buildInviteUrl(showcase.share_token, token);
      const subject = `Family Workspace invite — ${showcase?.title || 'Property'}`;
      const message = buildInviteMessage({
        showcase,
        role: role === 'Other' && customRole ? customRole : role,
        inviterName: currentUser?.full_name || 'Your agent',
        inviteUrl,
        inviteeName: name,
      });

      await persistInvite(channelId, token);
      await shareChannelAction(channelId, { subject, message, url: inviteUrl });

      if (onInvited) {
        const displayName = name || roleLabel(role);
        const mentionToken = mentionTokenFromName(name) || mentionTokenFromName(role) || 'invitee';
        onInvited({
          id: `invite-${token}`,
          type: 'invite',
          label: displayName,
          role: role === 'Other' && customRole ? customRole : role,
          mentionToken,
          mention: `@${mentionToken}`,
        });
      }

      setSentChannel(channelId);
    } catch {
      // clipboard / share may still partially succeed
    } finally {
      setSharingChannel(null);
    }
  };

  const resetForm = () => {
    setSentChannel(null);
    setName('');
    setRole('');
    setCustomRole('');
  };

  const sentLabel = INVITE_SHARE_CHANNELS.find((c) => c.id === sentChannel)?.label;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">Invite to Family Workspace</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {sentChannel ? (
          <div className="p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3">
              <Check className="w-7 h-7 text-emerald-400" />
            </div>
            <h3 className="font-bold text-foreground">Invite ready!</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {sentLabel === 'Copy Link' || sentLabel === 'Instagram'
                ? 'The invite link was copied — paste it in your message.'
                : `Share via ${sentLabel} to invite your ${roleLabel(role).toLowerCase()}.`}
            </p>
            <button
              type="button"
              onClick={resetForm}
              className="mt-4 px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold"
            >
              Invite Another
            </button>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <p className="text-sm text-muted-foreground">
              Invite family or professionals to collaborate on this property together.
            </p>

            {hasSellerAgent && (
              <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-secondary/40">
                {sellerAgent.photo ? (
                  <img
                    src={sellerAgent.photo}
                    alt={sellerAgent.name || 'Seller Agent'}
                    className="w-11 h-11 rounded-full object-cover border border-border shrink-0"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                    <UserPlus className="w-5 h-5 text-primary" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Seller Agent</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground truncate">
                    {sellerAgent.name || 'Listing Agent'}
                  </p>
                  {sellerAgent.license && (
                    <p className="text-[11px] text-muted-foreground truncate">{sellerAgent.license}</p>
                  )}
                </div>
                <span className="text-[10px] font-medium text-emerald-600 bg-emerald-500/10 px-2 py-1 rounded-full shrink-0">
                  Host
                </span>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-2 block">Their Role</label>
              <div className="grid grid-cols-4 gap-2">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl border text-xs font-medium transition-all ${
                      role === r
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground hover:border-primary/50'
                    }`}
                  >
                    {(() => {
                      const RoleIcon = ROLE_ICONS[r];
                      return RoleIcon ? <RoleIcon className="w-5 h-5" /> : null;
                    })()}
                    <span className="leading-tight text-center">{roleLabel(r)}</span>
                  </button>
                ))}
              </div>
            </div>

            {role === 'Other' && (
              <input
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder="Custom role..."
                className="w-full px-3 py-2 text-sm bg-secondary border border-border rounded-xl text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            )}

            {role === 'Interior Designer' && (
              <div className="flex items-center gap-2 px-3 py-2 bg-purple-500/10 border border-purple-500/20 rounded-xl">
                <Palette className="w-4 h-4 text-purple-400 shrink-0" />
                <p className="text-xs text-purple-800">
                  Designers can view the property, join discussions, upload ideas, and generate AI furniture layouts.
                </p>
              </div>
            )}

            {role && (
              <>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Their name (optional)"
                  className="w-full px-3 py-2 text-sm bg-secondary border border-border rounded-xl text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />

                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-3 block">
                    Send invite via
                  </label>
                  <div className="grid grid-cols-4 gap-3">
                    {INVITE_SHARE_CHANNELS.map((channel) => {
                      const busy = sharingChannel === channel.id;
                      return (
                        <button
                          key={channel.id}
                          type="button"
                          disabled={Boolean(sharingChannel)}
                          onClick={() => handleShare(channel.id)}
                          className="flex flex-col items-center gap-2 disabled:opacity-60"
                        >
                          <span
                            className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${channel.tone} text-white shadow-md flex items-center justify-center text-sm font-bold`}
                          >
                            {busy ? (
                              <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                              <span className={channel.id === 'whatsapp' ? 'text-[11px] font-extrabold' : ''}>
                                {channel.glyph}
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] font-medium text-foreground text-center leading-tight">
                            {channel.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-muted-foreground text-center mt-3 leading-relaxed">
                    Choose how to send the secure workspace link — just like sharing photos on iPhone.
                  </p>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}