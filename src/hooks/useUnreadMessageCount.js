import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';

/** Unread inbound messages for the realtor Messages tab badge. */
export function useRealtorUnreadCount() {
  const { user, isAuthenticated } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['realtor-messages-unread', user?.id],
    queryFn: async () => {
      const rows = await base44.entities.Message.filter(
        { realtor_id: user.id, read_by_realtor: false, sender_role: 'buyer' },
        '-created_date',
        200,
      ).catch(() => []);
      return Array.isArray(rows) ? rows.length : 0;
    },
    enabled: Boolean(isAuthenticated && user?.id),
    refetchInterval: 15_000,
    staleTime: 5_000,
  });

  useEffect(() => {
    if (!user?.id) return undefined;
    return base44.entities.Message.subscribe(() => {
      qc.invalidateQueries({ queryKey: ['realtor-messages-unread', user.id] });
    });
  }, [user?.id, qc]);

  return query.data || 0;
}

/** Unread inbound messages for the buyer Messages tab badge. */
export function useBuyerUnreadCount() {
  const { user, isAuthenticated } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['buyer-messages-unread', user?.email],
    queryFn: async () => {
      const rows = await base44.entities.Message.filter(
        { buyer_email: user.email, read_by_buyer: false, sender_role: 'realtor' },
        '-created_date',
        200,
      ).catch(() => []);
      return Array.isArray(rows) ? rows.length : 0;
    },
    enabled: Boolean(isAuthenticated && user?.email),
    refetchInterval: 15_000,
    staleTime: 5_000,
  });

  useEffect(() => {
    if (!user?.email) return undefined;
    return base44.entities.Message.subscribe(() => {
      qc.invalidateQueries({ queryKey: ['buyer-messages-unread', user.email] });
    });
  }, [user?.email, qc]);

  return query.data || 0;
}
