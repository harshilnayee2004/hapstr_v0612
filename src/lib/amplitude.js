import { isTelemetryAllowed } from '@/lib/localRuntime';

let initialized = false;

function getKey() {
  return import.meta.env.VITE_AMPLITUDE_KEY;
}

export function isAmplitudeEnabled() {
  return Boolean(import.meta.env.PROD && getKey() && isTelemetryAllowed());
}

function getAmp() {
  return typeof window !== 'undefined' ? window.amplitude : undefined;
}

export function initAmplitude() {
  if (initialized || !isAmplitudeEnabled()) return;
  const amp = getAmp();
  if (!amp) return;
  amp.init(getKey(), {
    autocapture: true,
    fetchRemoteConfig: true,
    defaultTracking: true,
  });
  // Enable Session Replay via the plugin attached to the global.
  if (window.sessionReplay?.plugin) {
    amp.add(window.sessionReplay.plugin({ sampleRate: 1 }));
  }
  initialized = true;
}

export function trackAmplitude(event, properties = {}) {
  if (!isAmplitudeEnabled()) return;
  initAmplitude();
  const amp = getAmp();
  if (!amp) return;
  amp.track(event, properties);
}

export function identifyAmplitudeUser(user) {
  if (!isAmplitudeEnabled() || !user) return;
  initAmplitude();
  const amp = getAmp();
  if (!amp) return;
  const id = user.id || user.email;
  if (!id) return;
  amp.setUserId(id);
  const Identify = window.amplitude.Identify || amp.Identify;
  if (Identify) {
    const identify = new Identify();
    if (user.email) identify.set('email', user.email);
    if (user.full_name) identify.set('name', user.full_name);
    if (user.role) identify.set('role', user.role);
    amp.identify(identify);
  }
}

export function resetAmplitudeUser() {
  if (!isAmplitudeEnabled() || !initialized) return;
  const amp = getAmp();
  if (!amp) return;
  amp.reset();
}