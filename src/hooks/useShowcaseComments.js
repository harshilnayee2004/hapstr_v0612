import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createClassicWorkspaceComment,
  isDemoShowcaseId,
  listClassicWorkspaceComments,
} from '@/lib/classicWorkspaceApi';

export function useClassicWorkspaceAccess(showcaseId, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['workspace-access', showcaseId],
    queryFn: async () => {
      const { access } = await listClassicWorkspaceComments({
        showcase_id: showcaseId,
        limit: 1,
      });
      return access;
    },
    enabled: Boolean(showcaseId) && enabled && !isDemoShowcaseId(showcaseId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useShowcaseComments(showcaseId, {
  workspaceId,
  attachment,
  limit = 200,
  sort = 'created_date',
  enabled = true,
  refetchInterval = false,
} = {}) {
  return useQuery({
    queryKey: ['showcase-comments', showcaseId, workspaceId, attachment, limit, sort],
    queryFn: async () => {
      const result = await listClassicWorkspaceComments({
        showcase_id: showcaseId,
        classicworkspace_id: workspaceId,
        attachment,
        limit,
        sort,
      });
      return result;
    },
    enabled: Boolean(showcaseId) && enabled,
    refetchInterval,
  });
}

export function useCreateClassicWorkspaceComment(showcaseId, options = {}) {
  const qc = useQueryClient();
  const { onSuccess } = options;

  return useMutation({
    mutationFn: (payload) => createClassicWorkspaceComment(payload),
    onSuccess: (data, variables) => {
      qc.invalidateQueries({ queryKey: ['showcase-comments', showcaseId] });
      qc.invalidateQueries({ queryKey: ['workspace-access', showcaseId] });
      qc.invalidateQueries({ queryKey: ['map-comments', showcaseId] });
      qc.invalidateQueries({ queryKey: ['buyer-comments'] });
      qc.invalidateQueries({ queryKey: ['workspace-summary-comments'] });
      qc.invalidateQueries({ queryKey: ['workspace-comments', showcaseId] });
      onSuccess?.(data, variables);
    },
  });
}
