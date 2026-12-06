import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { getGuestClaimToken } from '@/lib/guestClaim';
import { getTourTiming } from '@/lib/tourTiming';

export default function useTourTimer(tour, accessToken) {
  const [now, setNow] = useState(Date.now());
  const [savedStop, setSavedStop] = useState(null);
  const pending = useRef(null);
  const cleanupTimer = useRef(null);
  const timing = getTourTiming({ ...tour, tour_stopped_at: savedStop || tour?.tour_stopped_at }, now);
  const stop = useCallback(() => {
    if (!tour?.can_manage_timer || !tour?.tour_started_at) return Promise.resolve();
    if (pending.current) return pending.current;
    const stoppedAt = new Date(Math.min(Date.now(), Date.parse(tour.tour_started_at) + 3600000)).toISOString();
    setSavedStop(stoppedAt);
    if (!accessToken) return Promise.resolve();
    pending.current = base44.functions.invoke('openhouse/updateAlbum', {
      access_token: accessToken, claim_token: getGuestClaimToken(), stop_timer: true,
    }).then(({ data }) => { setSavedStop(data.album.tour_stopped_at); return data; }).catch(error => {
      pending.current = null;
      setSavedStop(null);
      throw error;
    });
    return pending.current;
  }, [accessToken, tour?.can_manage_timer, tour?.tour_started_at]);
  useEffect(() => {
    if (!timing || timing.stopped) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [Boolean(timing), timing?.stopped]);
  useEffect(() => {
    clearTimeout(cleanupTimer.current);
    const leave = () => { stop(); };
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      cleanupTimer.current = setTimeout(leave, 0);
    };
  }, [stop]);
  return { timing, stop };
}