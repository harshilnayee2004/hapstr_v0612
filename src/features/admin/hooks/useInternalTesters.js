import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { normalizeEmail, PLATFORM_ADMIN_EMAIL } from '@/lib/adminAuth';
import { useAuth } from '@/lib/AuthContext';

export default function useInternalTesters() {
  const { user } = useAuth();
  const canManage = normalizeEmail(user?.email) === PLATFORM_ADMIN_EMAIL;
  const queryKey = ['internal-testers', user?.id];
  const client = useQueryClient();
  const testers = useInfiniteQuery({
    queryKey,
    enabled: canManage,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) => base44.entities.InternalTester.list({ sort: 'email', limit: 25, cursor: pageParam }),
    getNextPageParam: (page) => page.has_more ? page.next_cursor : undefined,
  });
  const change = useMutation({
    mutationFn: async ({ email, id }) => {
      if (!canManage) throw new Error('Owner access is required.');
      if (id) return base44.entities.InternalTester.delete(id);
      const normalized = normalizeEmail(email);
      const { items } = await base44.entities.InternalTester.filter({ email: normalized }, { limit: 1 });
      if (items.length) throw new Error('This email is already on the tester list.');
      return base44.entities.InternalTester.create({ email: normalized });
    },
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  return { canManage, testers, change };
}