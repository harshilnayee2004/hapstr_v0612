import { useMemo, useState } from 'react';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import DisclosurePackageView from '@/components/disclosures/DisclosurePackageView';
import DisclosureShell from '@/components/disclosures/DisclosureShell';
import { toast } from '@/components/ui/use-toast';
import { getDemoDisclosurePackage } from '@/data/demoDisclosures';
import { guessCategory } from '@/lib/disclosureFormat';
import { buildTaggedUrl } from '@/lib/trafficSource';

const RECENT_LISTINGS = [
  { id: 'elm', title: '789 Elm Street', photoUrl: null },
  { id: 'oak', title: '456 Oak Avenue', photoUrl: null },
  { id: 'maple-lane', title: '101 Maple Lane', photoUrl: null },
];

/**
 * Public sample of the realtor disclosure package. No login, no backend.
 * Everything is local state, so it is safe to show to anyone.
 */
export default function DemoDisclosures() {
  const initial = useMemo(() => getDemoDisclosurePackage(), []);
  const [documents, setDocuments] = useState(initial.documents);

  const shareUrl = `${window.location.origin}${buildTaggedUrl('/disclosures/sample', {
    source: 'email',
    medium: 'email',
    campaign: 'disclosure_package',
  })}`;

  const sampleNotice = (title, description) => toast({ title, description });

  return (
    <div className="min-h-screen bg-[#F4F6FA]">
      <div className="border-b border-[#D7DEE7] bg-white">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <HapstrLogo height={22} variant="ink" to={HAPSTR_HOME_PATH} />
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
            Sample workspace
          </span>
        </div>
      </div>

      <DisclosureShell current="disclosures" currentListing={initial.listing} recentListings={RECENT_LISTINGS}>
        <DisclosurePackageView
          sampleData
          backTo="/demo/disclosures"
          listing={initial.listing}
          documents={documents}
          events={initial.events}
          inspectionShares={initial.inspectionShares}
          sharedAt={initial.sharedAt}
          shareUrl={shareUrl}
          onEditInfo={() => sampleNotice('Edit info', 'Sample only. In your workspace you edit the listing here.')}
          onMessages={() => sampleNotice('Messages', 'Sample only. In your workspace you message buyers and agents here.')}
          onAddFiles={(files) => {
            const added = files.map((file, i) => ({
              id: `local-${Date.now()}-${i}`,
              title: file.name.replace(/\.[^.]+$/, ''),
              category: guessCategory(file.name),
              pages: 0,
              sizeKb: Math.max(1, Math.round(file.size / 1024)),
              updatedAt: new Date().toISOString(),
            }));
            setDocuments((current) => [...current, ...added]);
            sampleNotice(
              `${files.length} ${files.length === 1 ? 'document' : 'documents'} added`,
              'Sample only. Your real workspace saves them privately.',
            );
          }}
          onRejectFiles={(rejected) =>
            toast({
              title: `${rejected.length} ${rejected.length === 1 ? 'file' : 'files'} not added`,
              description: rejected.map((item) => `${item.name}: ${item.reason}`).join(' '),
              variant: 'destructive',
            })
          }
          onViewDocument={(doc) => sampleNotice(doc.title, 'Sample document. In your workspace this opens the real file.')}
          onDownloadDocument={(doc) =>
            sampleNotice(doc.title, 'Sample document. In your workspace this downloads the real file.')
          }
          onDownloadAll={() => sampleNotice('Download all', 'Sample only. In your workspace this downloads every document.')}
          onRemoveDocument={(doc) => {
            setDocuments((current) => current.filter((item) => item.id !== doc.id));
            sampleNotice('Document removed', doc.title);
          }}
          onCopied={(_, error) =>
            error
              ? toast({ title: 'Could not copy', description: 'Select the link and copy it manually.', variant: 'destructive' })
              : toast({ title: 'Link copied', description: 'Sample link. It does not open a real package.' })
          }
        />
      </DisclosureShell>
    </div>
  );
}
