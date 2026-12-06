import AdminFolderStatsCard from '@/features/admin/components/AdminFolderStatsCard';
import { AdminPageHeader } from '@/features/admin/components/AdminPrimitives';

export default function AdminFoldersPage() {
  return (
    <div>
      <AdminPageHeader
        title="Folders"
        description="Buyer open-house albums — pictures taken, account IDs, and place (listing city when known)."
      />
      <AdminFolderStatsCard />
    </div>
  );
}
