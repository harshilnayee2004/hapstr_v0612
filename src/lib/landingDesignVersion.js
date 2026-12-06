export const LANDING_DESIGN_KEY = 'hapstr_landing_design';
export const LANDING_DESIGN_EVENT = 'hapstr-landing-design-change';

/** @typedef {'merged' | 'separate-problem'} LandingDesignVersion */

/** @returns {LandingDesignVersion} */
export function getLandingDesignVersion() {
  if (typeof window === 'undefined') return 'merged';
  const stored = window.localStorage.getItem(LANDING_DESIGN_KEY);
  return stored === 'separate-problem' ? 'separate-problem' : 'merged';
}

/** @param {LandingDesignVersion} version */
export function setLandingDesignVersion(version) {
  window.localStorage.setItem(LANDING_DESIGN_KEY, version);
  window.dispatchEvent(new CustomEvent(LANDING_DESIGN_EVENT, { detail: { version } }));
}

export const LANDING_DESIGN_LABELS = {
  merged: 'Merged — problem context inside Decision Journey',
  'separate-problem': 'Separate — standalone Problem slide before journey',
};
