import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Lock } from 'lucide-react';
import { createOpenHouseAlbum } from '@/lib/openHouseApi';
import { getStoredAlbum, openHouseAlbumPath, storeAlbum } from '@/lib/openHouseNavigation';
import { toast } from '@/components/ui/use-toast';

/**
 * Icon button linking to a buyer's private open-house album.
 * Uses the locally cached album token when available (set after visiting the
 * wall); otherwise fetches one on click, caches it, then navigates.
 */
export default function OpenHouseAlbumButton({ openHouseId, openHouseToken, albumAccessToken, className = '' }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const stored = albumAccessToken ? { access_token: albumAccessToken } : getStoredAlbum(openHouseId);

  const go = async () => {
    if (!openHouseId || !openHouseToken) return;
    setLoading(true);
    try {
      const data = await createOpenHouseAlbum(openHouseId);
      const album = data?.album || data;
      if (!album?.access_token) throw new Error('No album token returned');
      storeAlbum(openHouseId, album);
      navigate(openHouseAlbumPath(openHouseToken, album.access_token));
    } catch (err) {
      toast({
        title: 'Could not open album',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  if (stored?.access_token) {
    return (
      <Link
        to={openHouseAlbumPath(openHouseToken, stored.access_token)}
        className={className}
        title="My private album"
      >
        <Lock className="w-3.5 h-3.5" />
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={go}
      disabled={loading}
      className={className}
      title="My private album"
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
    </button>
  );
}