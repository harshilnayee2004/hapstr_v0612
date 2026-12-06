export const ASK_AI_RAINBOW_CSS = `
  .ask-ai-rainbow-wrap {
    padding: 2px;
    border-radius: 9999px;
    background: conic-gradient(from 0deg, #1A1A2E, #ff6b35, #ffd700, #00e5ff, #7c3aed, #1A1A2E);
    animation: askAiHue 3s linear infinite;
  }
  .ask-ai-rainbow-panel {
    padding: 2px;
    border-radius: 1.25rem;
    background: conic-gradient(from 0deg, #1A1A2E, #ff6b35, #ffd700, #00e5ff, #7c3aed, #1A1A2E);
    animation: askAiHue 4s linear infinite;
  }
  @keyframes askAiHue {
    0%   { filter: hue-rotate(0deg); }
    100% { filter: hue-rotate(360deg); }
  }
  @keyframes askAiPulse {
    0%, 100% { box-shadow: 0 0 20px rgba(255,61,139,0.35), 0 8px 32px rgba(255,61,139,0.2); }
    50% { box-shadow: 0 0 28px rgba(255,61,139,0.55), 0 12px 40px rgba(124,58,237,0.25); }
  }
  .ask-ai-fab-glow {
    animation: askAiPulse 2.5s ease-in-out infinite;
  }
`;

export const QUICK_PROMPTS = [
  { label: 'Report a bug', icon: 'Bug', category: 'bug' },
  { label: 'Workflow question', icon: 'GitBranch', category: 'workflow' },
  { label: 'Request a feature', icon: 'Sparkles', category: 'feature_add' },
  { label: 'Remove a feature', icon: 'Trash2', category: 'feature_remove' },
  { label: 'General question', icon: 'MessageCircle', category: 'general' },
];