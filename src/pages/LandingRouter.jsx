import { useEffect, useState } from 'react';
import LandingPage from './LandingPage';
import { getLandingDesignVersion, LANDING_DESIGN_EVENT } from '@/lib/landingDesignVersion';

export default function LandingRouter() {
  const [design, setDesign] = useState(getLandingDesignVersion);

  useEffect(() => {
    const sync = () => setDesign(getLandingDesignVersion());
    window.addEventListener(LANDING_DESIGN_EVENT, sync);
    return () => window.removeEventListener(LANDING_DESIGN_EVENT, sync);
  }, []);

  return <LandingPage design={design} />;
}
