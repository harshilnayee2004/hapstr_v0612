import { Link } from 'react-router-dom';
import { FileSignature, Scale } from 'lucide-react';

export default function GenerateOffer() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div>
        <p className="mb-1 text-[12px] font-semibold text-slate-500">Step 4 of 4</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] font-bold tracking-tight text-slate-900">Offer</h1>
          <span className="inline-flex h-6 items-center rounded-full bg-slate-100 px-2.5 text-[12px] font-semibold text-slate-600">
            Coming soon
          </span>
        </div>
        <p className="mt-1.5 max-w-xl text-[15px] leading-snug text-slate-500">
          Soon you&apos;ll draft an offer here with your agent. For now, finish comparing your homes.
        </p>
      </div>

      <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm shadow-black/[0.02]">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
          <FileSignature className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-[18px] font-bold text-slate-900">Before you can draft an offer</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-slate-500">
          Offer drafts will use your compare shortlist, tour notes/photos, and AI questions — then
          your realtor reviews before anything is sent.
        </p>
        <ul className="mt-4 space-y-2 text-[14px] text-slate-600">
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-900" />
            Finish compare (up to 3 homes)
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-900" />
            Check monthly costs under Compare
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-900" />
            Come back here to draft with your agent
          </li>
        </ul>
        <div className="mt-6">
          <Link
            to="/my-properties/compare"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-5 sm:w-auto sm:min-w-[180px] text-[14px] font-bold text-white hover:bg-black"
          >
            <Scale className="h-4 w-4" />
            Compare homes
          </Link>
        </div>
      </section>
    </div>
  );
}
