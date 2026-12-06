/**
 * When a signed-in buyer starts the realtor workspace flow, we force logout
 * (buyer ≠ realtor account) then show an optional realtor login prompt and
 * let them continue pasting/publishing as a guest via "Skip for now".
 */

export const RESUME_REALTOR_WORKSPACE_KEY = 'hapstr_resume_realtor_workspace';

/** After logout (or realtor login), land on the optional login prompt. */
export const RESUME_SHOW_LOGIN_PROMPT = 'login_prompt';
/** After realtor login, skip the prompt and open the workspace intro. */
export const RESUME_OPEN_INTRO = 'open_intro';

export function markResumeRealtorWorkspace(mode = RESUME_SHOW_LOGIN_PROMPT) {
  try {
    sessionStorage.setItem(RESUME_REALTOR_WORKSPACE_KEY, mode);
  } catch {
    // ignore private mode / quota
  }
}

/**
 * @returns {null | typeof RESUME_SHOW_LOGIN_PROMPT | typeof RESUME_OPEN_INTRO}
 */
export function consumeResumeRealtorWorkspace() {
  try {
    const value = sessionStorage.getItem(RESUME_REALTOR_WORKSPACE_KEY);
    if (!value) return null;
    sessionStorage.removeItem(RESUME_REALTOR_WORKSPACE_KEY);
    if (value === RESUME_OPEN_INTRO) return RESUME_OPEN_INTRO;
    // Legacy '1' and login_prompt both mean show the optional login prompt.
    return RESUME_SHOW_LOGIN_PROMPT;
  } catch {
    return null;
  }
}
