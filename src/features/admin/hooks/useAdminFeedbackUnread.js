import { useQuery } from '@tanstack/react-query';
import { listAllFeedback } from '@/lib/feedbackApi';
import { countUnreadFeedback } from '@/lib/adminFeedbackBadge';

/**
 * Open Ask AI tickets awaiting admin attention — polled for the sidebar badge and bell.
 * Returns null until the first successful response (and after a failed first load),
 * so the badge never flashes 0 before the real count arrives.
 */
export function useAdminFeedbackUnread() {
  const { data } = useQuery({
    queryKey: ['admin-feedback', 'unread-badge'],
    queryFn: () => listAllFeedback({ status: 'all' }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 0,
    retry: 1,
  });

  return countUnreadFeedback(data);
}
