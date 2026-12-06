import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { trackUserInApp } from '@/lib/analytics';
import { captureFirstTouch, recordPageViewTraffic, startSessionDurationTracking } from '@/lib/trafficTracking';

export default function AnalyticsTracker() {
  const location = useLocation();
  const lastPath = useRef('');
  const bootstrapped = useRef(false);

  useEffect(() => {
    if (!bootstrapped.current) {
      bootstrapped.current = true;
      captureFirstTouch();
      startSessionDurationTracking();
    }
  }, []);

  useEffect(() => {
    if (location.pathname === lastPath.current) return;
    lastPath.current = location.pathname;
    trackUserInApp(location.pathname);
    recordPageViewTraffic(location.pathname);
  }, [location.pathname]);

  return null;
}