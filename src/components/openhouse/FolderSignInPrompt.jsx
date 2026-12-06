import { Link } from 'react-router-dom';
import { Cloud } from 'lucide-react';

/**
 * Calm prompt for guests who finished a folder. Signing in links the folder to their
 * account (see claimGuestFoldersForUser) and unlocks the share tools.
 */
export default function FolderSignInPrompt({ href, onDismiss }) {
  return (
    <section
      role="region"
      aria-label="Sign in to keep this folder"
      className="w-full rounded-2xl border border-[#E4DCD2] bg-white p-5 text-left shadow-sm"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F6F1EA] text-[#1A1A2E]">
          <Cloud className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-snug text-[#1A1A2E]">Sign in to keep this folder and share it</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#6F6A63]">
            Your photos and notes move to your account, so you can open them on any device and send the folder to someone.
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <Link
          to={href}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#1A1A2E] px-4 text-sm font-semibold text-[#F6F1EA] transition-opacity hover:opacity-95"
        >
          Sign in
        </Link>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-medium text-[#6F6A63] transition-colors hover:text-[#1A1A2E]"
        >
          Not now
        </button>
      </div>
    </section>
  );
}
