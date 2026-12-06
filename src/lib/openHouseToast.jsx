import { toast } from '@/components/ui/use-toast';

/**
 * Toast shown after a buyer saves a photo or video on the open house.
 */
export function toastPrivateAlbumAdded({
  title = 'Photo saved',
  description = 'It is on this open house tour.',
} = {}) {
  toast({ title, description });
}
