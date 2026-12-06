import { useEffect, useRef, useState } from 'react';
import { Building2, CreditCard, Loader2, Upload, User } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import {
  getRealtorProfileMedia,
  saveRealtorProfileMedia,
} from '@/lib/realtorProfile';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';

const SLOTS = [
  {
    key: 'avatar_url',
    label: 'Profile photo',
    hint: 'Your headshot for clients and the sidebar',
    accept: 'image/*',
    icon: User,
    objectFit: 'cover',
    shape: 'circle',
  },
  {
    key: 'business_card_url',
    label: 'Business card',
    hint: 'Attached to every listing you publish',
    accept: 'image/*',
    icon: CreditCard,
    objectFit: 'contain',
    shape: 'rect',
  },
  {
    key: 'company_logo_url',
    label: 'Company logo',
    hint: 'Brokerage or team brand mark',
    accept: 'image/*',
    icon: Building2,
    objectFit: 'contain',
    shape: 'rect',
  },
];

function MediaSlot({ slot, preview, uploading, onPick }) {
  const Icon = slot.icon;
  const inputRef = useRef(null);

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {slot.label}
        </label>
        {preview ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-[11px] text-primary hover:underline"
          >
            Replace
          </button>
        ) : null}
      </div>
      <p className="text-[11px] text-muted-foreground">{slot.hint}</p>
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className={`relative w-full flex items-center justify-center overflow-hidden border-2 border-dashed border-border hover:border-primary/40 hover:bg-secondary/50 transition-colors disabled:opacity-60 ${
          slot.shape === 'circle' ? 'rounded-full mx-auto max-w-[120px] aspect-square' : 'rounded-xl'
        }`}
        style={slot.shape === 'circle' ? undefined : { height: 104 }}
      >
        {preview ? (
          <>
            <img
              src={preview}
              alt={slot.label}
              className={`w-full h-full absolute inset-0 bg-secondary/30 ${
                slot.objectFit === 'cover' ? 'object-cover' : 'object-contain p-2'
              }`}
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
              <span className="text-white text-xs font-medium">
                {uploading ? 'Uploading…' : 'Change'}
              </span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 text-muted-foreground px-3 text-center py-4">
            {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon className="w-5 h-5" />}
            <span className="text-xs flex items-center gap-1">
              <Upload className="w-3 h-3" />
              {uploading ? 'Uploading…' : `Upload ${slot.label.toLowerCase()}`}
            </span>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={slot.accept}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onPick(slot.key, file);
          }}
        />
      </button>
    </div>
  );
}

/**
 * Shared realtor profile media editor — person photo, business card, company logo.
 */
export default function RealtorProfileMediaForm({
  user,
  onSaved,
  compact = false,
  autoSave = true,
}) {
  const { isDemo } = useWorkspaceMode();
  const [previews, setPreviews] = useState(() => getRealtorProfileMedia(user, { isDemo }));
  const [uploadingKey, setUploadingKey] = useState(null);

  useEffect(() => {
    setPreviews(getRealtorProfileMedia(user, { isDemo }));
  }, [user, isDemo, user?.avatar_url, user?.business_card_url, user?.company_logo_url]);

  const handlePick = async (key, file) => {
    if (!file) return;
    const localUrl = URL.createObjectURL(file);
    setPreviews((prev) => ({ ...prev, [key]: localUrl }));
    setUploadingKey(key);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await saveRealtorProfileMedia(
        { [key]: file_url },
        { isDemo, updateMe: (patch) => base44.auth.updateMe(patch) },
      );
      setPreviews((prev) => ({ ...prev, [key]: file_url }));
      toast({ title: 'Saved', description: `${SLOTS.find((s) => s.key === key)?.label} updated.` });
      onSaved?.({ ...previews, [key]: file_url });
    } catch (err) {
      console.error('Profile media upload failed:', err);
      setPreviews(getRealtorProfileMedia(user, { isDemo }));
      toast({
        title: 'Upload failed',
        description: err?.message || 'Could not upload this file. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setUploadingKey(null);
      URL.revokeObjectURL(localUrl);
    }
  };

  void autoSave;

  return (
    <div className={compact ? 'grid sm:grid-cols-3 gap-4' : 'grid sm:grid-cols-3 gap-5'}>
      {SLOTS.map((slot) => (
        <MediaSlot
          key={slot.key}
          slot={slot}
          preview={previews[slot.key]}
          uploading={uploadingKey === slot.key}
          onPick={handlePick}
        />
      ))}
    </div>
  );
}
