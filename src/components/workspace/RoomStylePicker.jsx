import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import * as LucideIcons from 'lucide-react';
import { Loader2, Sparkles, Wand2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import {
  ROOM_OPTIONS,
  ROOM_STYLE_PRESETS,
  STYLE_MOCK_IMAGES,
  roomLabel,
} from '@/lib/roomLabels';
import { recordRoomEngagement } from '@/lib/roomEngagement';

export default function RoomStylePicker({
  showcase,
  currentUser,
  selectedRoom = 'kitchen',
  sourcePhotoId = null,
  onRoomChange,
  onStyleApplied,
  compact = false,
}) {
  const [room, setRoom] = useState(selectedRoom);
  const [activeStyle, setActiveStyle] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);

  const handleRoom = (next) => {
    setRoom(next);
    onRoomChange?.(next);
    setPreviewUrl(null);
    setActiveStyle(null);
  };

  const handleGenerate = async (preset) => {
    setActiveStyle(preset.id);
    setGenerating(true);
    setPreviewUrl(null);

    const isDemo = showcase?.id?.startsWith('demo-showcase');
    let imageUrl = STYLE_MOCK_IMAGES[preset.id] || STYLE_MOCK_IMAGES.modern;

    if (!isDemo) {
      try {
        const { url } = await base44.integrations.Core.GenerateImage({
          prompt: `Interior design concept for ${roomLabel(room)} in a ${showcase?.sqft ? `${showcase.sqft} sqft` : 'modern'} home. ${preset.prompt}. Photorealistic, professional interior photography.`,
        });
        if (url) imageUrl = url;
      } catch {
        toast({
          title: 'Using preview style',
          description: 'AI generation unavailable — showing a style reference image.',
        });
      }
    }

    const ideaPayload = {
      showcase_id: showcase.id,
      author_id: currentUser?.id || '',
      author_name: currentUser?.full_name || 'Buyer',
      title: `AI: ${preset.label} ${roomLabel(room)}`,
      description: preset.prompt,
      room,
      image_url: imageUrl,
      type: 'ai_generated',
      ai_prompt: preset.prompt,
      ...(sourcePhotoId ? { source_photo_id: sourcePhotoId } : {}),
    };

    if (!isDemo) {
      try {
        await base44.entities.DesignIdea.create(ideaPayload);
        const leads = await base44.entities.BuyerLead.filter({ email: currentUser?.email });
        if (leads[0]) {
          await base44.entities.BuyerLead.update(leads[0].id, {
            interior_design_sessions: (leads[0].interior_design_sessions || 0) + 1,
            furniture_placements: (leads[0].furniture_placements || 0) + 1,
            buyer_intent_score: Math.min(100, (leads[0].buyer_intent_score || 50) + 8),
          });
        }
      } catch {
        // demo-style fallback still shows preview
      }
    }

    await recordRoomEngagement({
      showcaseId: showcase?.id,
      userEmail: currentUser?.email,
      room,
      seconds: 45,
    });

    setPreviewUrl(imageUrl);
    setGenerating(false);
    onStyleApplied?.({
      room,
      styleId: preset.id,
      styleLabel: preset.label,
      imageUrl,
      prompt: preset.prompt,
      sourcePhotoId,
    });

    toast({
      title: `${preset.label} style ready`,
      description: `Preview generated for ${roomLabel(room)}. Pin a note or send with your message.`,
    });
  };

  return (
    <div className={compact ? 'space-y-3' : 'p-4 space-y-4'}>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">Room</p>
        <div className="flex flex-wrap gap-1.5">
          {ROOM_OPTIONS.filter((r) => r.attachment !== 'general').map((r) => {
            const RoomIcon = LucideIcons[r.icon];
            return (
            <button
              key={r.attachment}
              type="button"
              onClick={() => handleRoom(r.attachment)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                room === r.attachment
                  ? 'bg-primary text-white'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              {RoomIcon ? <RoomIcon className="w-3 h-3 shrink-0 opacity-80" /> : null}
              {r.label}
            </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <Wand2 className="w-4 h-4 text-primary" />
          <p className="text-sm font-semibold text-foreground">Choose a style with AI</p>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          Pick a look for {roomLabel(room)} — then drop a pin or add a note to share with family and your agent.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {ROOM_STYLE_PRESETS.map((preset) => {
            const PresetIcon = LucideIcons[preset.icon];
            return (
            <button
              key={preset.id}
              type="button"
              disabled={generating}
              onClick={() => handleGenerate(preset)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all ${
                activeStyle === preset.id
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card hover:border-primary/40 text-foreground'
              }`}
            >
              {PresetIcon ? <PresetIcon className="w-4 h-4 shrink-0 opacity-80" /> : null}
              <span className="text-xs font-semibold">{preset.label}</span>
            </button>
            );
          })}
        </div>
      </div>

      {generating && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          Generating {activeStyle ? ROOM_STYLE_PRESETS.find((p) => p.id === activeStyle)?.label : ''} concept…
        </div>
      )}

      {previewUrl && !generating && (
        <div className="rounded-2xl overflow-hidden border border-primary/30 bg-card shadow-md">
          <img src={previewUrl} alt="AI style preview" className="w-full aspect-[4/3] object-cover" />
          <div className="p-3 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary shrink-0" />
            <p className="text-xs text-foreground">
              <span className="font-semibold">{ROOM_STYLE_PRESETS.find((p) => p.id === activeStyle)?.label}</span>
              {' '}style for {roomLabel(room)} — attach to a pin note or message.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
