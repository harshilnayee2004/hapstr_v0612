import { Loader2 } from 'lucide-react';

export default function SignInTransition({ onCancel }) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-foreground px-6" aria-busy="true">
      <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
      <p className="text-sm text-muted-foreground" role="status">Completing sign-in…</p>
      {onCancel && (
        <button type="button" onClick={onCancel} className="text-xs text-muted-foreground underline underline-offset-4">
          Cancel sign-in
        </button>
      )}
    </main>
  );
}