import { useRef, useState } from 'react';
import { Download, Eye, FileText, Plus, Trash2, UploadCloud } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { DISCLOSURE_CATEGORIES } from '@/data/demoDisclosures';
import { formatFileSize, formatPages, validateFiles } from '@/lib/disclosureFormat';
import { formatLastSeen } from '@/lib/disclosureEngagement';

export const ACCEPTED_DISCLOSURE_FILES =
  '.pdf,.doc,.docx,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg';

const CATEGORY_TONE = {
  seller_disclosure: 'bg-indigo-50 text-indigo-600',
  lead_paint: 'bg-amber-50 text-amber-600',
  hoa: 'bg-emerald-50 text-emerald-600',
  inspection: 'bg-sky-50 text-sky-600',
  survey_title: 'bg-violet-50 text-violet-600',
  other: 'bg-slate-100 text-slate-500',
};

export default function PackageDocumentsTab({
  documents,
  viewCounts,
  uploading = false,
  onAddFiles,
  onRejectFiles,
  onView,
  onDownload,
  onDownloadAll,
  onRemove,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);

  const pickFiles = () => inputRef.current?.click();
  const handleFiles = (fileList) => {
    const { accepted, rejected } = validateFiles(Array.from(fileList || []));
    if (rejected.length > 0) onRejectFiles?.(rejected);
    if (accepted.length > 0) onAddFiles?.(accepted);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer?.files);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_DISCLOSURE_FILES}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={pickFiles}
          disabled={uploading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3B9BE8] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#2D8AD8] disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {uploading ? 'Uploading…' : 'Add documents'}
        </button>
        <button
          type="button"
          onClick={onDownloadAll}
          disabled={documents.length === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D7DEE7] bg-white px-3.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-[#F1F5F9] disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          Download all
        </button>
        <p className="ml-auto hidden text-[12px] text-slate-500 sm:block">
          PDF, Word, or image · drag files here to add
        </p>
      </div>

      {documents.length === 0 ? (
        <button
          type="button"
          onClick={pickFiles}
          className={`mt-4 flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-12 text-center transition-colors ${
            dragging ? 'border-slate-500 bg-slate-50' : 'border-[#C8D2DE] bg-[#F8FAFC] hover:bg-[#F1F5F9]'
          }`}
        >
          <UploadCloud className="h-7 w-7 text-slate-400" />
          <span className="text-[15px] font-semibold text-slate-900">Add your disclosures</span>
          <span className="max-w-sm text-[13px] leading-snug text-slate-500">
            Seller disclosure, lead-based paint form, HOA documents, inspection report, survey. Buyers can open
            them anytime from your link.
          </span>
        </button>
      ) : (
        <ul
          className={`mt-4 divide-y divide-[#EAEFF5] overflow-hidden rounded-2xl border bg-white transition-colors ${
            dragging ? 'border-slate-500 bg-slate-50' : 'border-[#D7DEE7]'
          }`}
        >
          {documents.map((doc) => {
            const category = DISCLOSURE_CATEGORIES[doc.category] || DISCLOSURE_CATEGORIES.other;
            const meta = [formatPages(doc.pages), formatFileSize(doc.sizeKb)].filter(Boolean).join(' · ');
            const views = viewCounts?.[doc.id] || 0;
            return (
              <li key={doc.id} className="flex items-center gap-3 px-3.5 py-3 sm:px-4">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    CATEGORY_TONE[doc.category] || CATEGORY_TONE.other
                  }`}
                >
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-slate-900">{doc.title}</p>
                  <p className="mt-0.5 truncate text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    {[category.label, meta].filter(Boolean).join(' | ')}
                    {doc.updatedAt ? ` | Updated ${formatLastSeen(doc.updatedAt).toLowerCase()}` : ''}
                  </p>
                </div>
                <span
                  className="hidden shrink-0 items-center gap-1 text-[12px] font-medium text-slate-500 sm:inline-flex"
                  title="Viewers who opened this document"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {views}
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <IconAction label={`View ${doc.title}`} onClick={() => onView?.(doc)}>
                    <Eye className="h-4 w-4" />
                  </IconAction>
                  <IconAction label={`Download ${doc.title}`} onClick={() => onDownload?.(doc)}>
                    <Download className="h-4 w-4" />
                  </IconAction>
                  <IconAction
                    label={`Remove ${doc.title}`}
                    onClick={() => setRemoveTarget(doc)}
                    className="hover:bg-[#F8E8EC] hover:text-[#9B4458]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </IconAction>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog open={Boolean(removeTarget)} onOpenChange={(open) => !open && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this document?</AlertDialogTitle>
            <AlertDialogDescription>
              “{removeTarget?.title}” will no longer be visible to buyers. Anyone who already downloaded it keeps
              their copy.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                onRemove?.(removeTarget);
                setRemoveTarget(null);
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function IconAction({ children, label, onClick, className = '' }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-[#EEF2F7] hover:text-slate-800 ${className}`}
    >
      {children}
    </button>
  );
}
