import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { initAmplitude } from '@/lib/amplitude';
import { setupServiceWorker } from '@/lib/pwa';
import { isTelemetryAllowed } from '@/lib/localRuntime';

// Load Amplitude Unified CDN script using the env key (guaranteed substituted),
// then initialize once the global is available. Production only.
(function loadAmplitude() {
  if (!import.meta.env.PROD || !isTelemetryAllowed()) return;
  const key = import.meta.env.VITE_AMPLITUDE_KEY;
  if (!key) return;
  const s = document.createElement('script');
  s.src = `https://cdn.amplitude.com/script/${key}.js`;
  s.async = true;
  s.onload = initAmplitude;
  document.head.appendChild(s);
})();

// Init via PostHog's CDN snippet (index.html stub → array.js). Production only.
if (import.meta.env.PROD && isTelemetryAllowed() && window.posthog) {
  window.posthog.init(
    'phc_Ap7UN57yeDSeQVxNbwEBgTrrRLcfaT9URT65VhMK6ZZR',
    {
      api_host: 'https://us.i.posthog.com',
      ui_host: 'https://us.posthog.com',
      defaults: '2026-05-30',
      // TODO: create guest user in the backend so we can identify them,
      // plus separate each guest upload from each other
      // person_profiles: 'identified_only',
      person_profiles: 'always',
      disable_session_recording: false,
      enable_recording_console_log: false,
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: '[data-ph-mask]',
        recordCrossOriginIframes: false,
      },
    },
  );
  // Client locale/timezone for person context; country/city come from PostHog GeoIP server-side.
  try {
    window.posthog.register({
      app_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      app_locale: navigator.language || '',
    });
  } catch {
    /* ignore */
  }
}

// Service worker: production-only app-shell cache (never /api or data). Also removes
// any stale/foreign service workers, which this block used to do unconditionally.
setupServiceWorker();

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)