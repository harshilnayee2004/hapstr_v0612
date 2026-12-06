import { Component } from 'react';
import { Camera, Loader2, Check } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { reportCrash, submitFeedback } from '@/lib/feedbackApi';
import { detectFeedbackPortal } from '@/lib/feedbackPortal';

/**
 * Catches render errors so the UI shows a recoverable message instead of a blank screen.
 * Also auto-files a bug ticket so crashes surface to the team even if the user just leaves.
 */
export default class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, uploadingScreenshot: false, screenshotAttached: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('AppErrorBoundary caught:', error, info?.componentStack);
    const pagePath = window.location.pathname;
    if (typeof window !== 'undefined' && window.posthog?.captureException) {
      window.posthog.captureException(error, { extra: { componentStack: info?.componentStack, pagePath } });
    }
    base44.auth.me().catch(() => null).then((user) => {
      reportCrash({
        error,
        componentStack: info?.componentStack,
        pagePath,
        portal: detectFeedbackPortal(pagePath),
        user,
      }).catch(() => {});
    });
  }

  handleReload = () => {
    this.setState({ error: null, uploadingScreenshot: false, screenshotAttached: false });
    window.location.assign('/app');
  };

  handleHome = () => {
    this.setState({ error: null, uploadingScreenshot: false, screenshotAttached: false });
    window.location.assign('/');
  };

  handleAttachScreenshot = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    this.setState({ uploadingScreenshot: true });
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const pagePath = window.location.pathname;
      const user = await base44.auth.me().catch(() => null);
      await submitFeedback({
        user_name: user?.full_name || 'Anonymous user',
        user_email: user?.email || 'crash-reports@hapstr.app',
        category: 'bug',
        subject: 'Auto-detected app crash',
        message: `Screenshot attached for the crash on ${pagePath}`,
        portal: detectFeedbackPortal(pagePath),
        page_path: pagePath,
        media_url: file_url,
        media_type: 'image',
        image_url: file_url,
      });
      this.setState({ uploadingScreenshot: false, screenshotAttached: true });
    } catch {
      this.setState({ uploadingScreenshot: false });
    }
  };

  render() {
    const { error, uploadingScreenshot, screenshotAttached } = this.state;
    if (!error) return this.props.children;

    const message = error?.message || String(error);

    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background px-6">
        <div className="max-w-md w-full rounded-2xl border border-border/60 bg-card p-6 shadow-xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">Something went wrong</p>
          <h1 className="font-display text-xl font-bold text-foreground mb-2">Dashboard failed to load</h1>
          <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
            The app hit a render error. We've automatically flagged this for our team. Try reloading the dashboard, or return to the landing page.
          </p>
          <pre className="text-[11px] leading-relaxed text-red-300/90 bg-secondary/40 border border-border/50 rounded-lg p-3 overflow-auto max-h-40 mb-4 whitespace-pre-wrap break-words">
            {message}
          </pre>
          <div className="flex flex-wrap gap-2 mb-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90"
            >
              Reload dashboard
            </button>
            <button
              type="button"
              onClick={this.handleHome}
              className="px-4 py-2 rounded-lg border border-border bg-secondary text-sm font-semibold hover:bg-secondary/80"
            >
              Back to landing
            </button>
          </div>
          {screenshotAttached ? (
            <p className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium">
              <Check className="w-3.5 h-3.5" /> Screenshot attached — thank you!
            </p>
          ) : (
            <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer w-fit">
              {uploadingScreenshot ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              Attach a screenshot to help us fix this faster
              <input type="file" accept="image/*" className="hidden" onChange={this.handleAttachScreenshot} disabled={uploadingScreenshot} />
            </label>
          )}
        </div>
      </div>
    );
  }
}