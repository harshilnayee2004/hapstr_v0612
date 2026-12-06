import { useEffect } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import folderChatApi from '@/components/openhouse/folderChatApi';

export default function useFolderChat(albumId, inviteToken) {
  const client = useQueryClient();
  const queryKey = ['tour-folder-chat', albumId, inviteToken];
  const query = useInfiniteQuery({
    queryKey, initialPageParam: null,
    queryFn: ({ pageParam }) => folderChatApi(albumId, { action: 'list', invite_token: inviteToken || undefined, cursor: pageParam || undefined }),
    getNextPageParam: (page) => page.has_more ? page.next_cursor : undefined,
    retry: false,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['tour-folder-chat', albumId] });
  useEffect(() => {
    if (!query.isSuccess) return;
    return base44.entities.TourChatMessage.subscribe((event) => {
      if (event.data?.album_id === albumId) client.invalidateQueries({ queryKey: ['tour-folder-chat', albumId] });
    });
  }, [albumId, client, query.isSuccess]);
  return { ...query, refresh };
}