import AdminFolderStatsCard from '@/features/admin/components/AdminFolderStatsCard';
import { AdminPageHeader } from '@/features/admin/components/AdminPrimitives';

export default function AdminFoldersPage() {
  return (
    <div>
      <AdminPageHeader
        title="Folders"
        description="Buyer open-house albums: when they were created, where, and which ones people actually used."
      />
      <AdminFolderStatsCard showHeading={false} />
    </div>
  );
}
