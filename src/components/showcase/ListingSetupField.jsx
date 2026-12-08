import { AlertCircle } from 'lucide-react';

function displayValue(raw) {
  if (raw == null) return '';
  const s = String(raw).trim();
  if (!s || /^null$/i.test(s) || /^undefined$/i.test(s)) return '';
  return String(raw);
}

export default function ListingSetupField({ label, name, form, onChange, type = 'text', placeholder, half, inputMode, autofilled = false, hint = '' }) {
  return <div className={half ? 'min-w-0 flex-1' : ''}>
    <label htmlFor={`listing-${name}`} className="mb-1 block text-xs font-medium text-muted-foreground">{label}{autofilled ? <span className="ml-1.5 font-normal text-primary">· Autofilled</span> : null}</label>
    <input id={`listing-${name}`} aria-describedby={hint ? `listing-${name}-hint` : undefined} type={type} inputMode={inputMode} value={displayValue(form[name])} onChange={e => onChange(name, e.target.value)} placeholder={placeholder} className={`w-full rounded-lg border bg-secondary px-3 py-2 text-sm text-foreground transition-colors duration-150 placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary motion-reduce:transition-none ${hint ? 'border-[#D9A066]' : 'border-border'}`} />
    {/* Daisy polish: non-blocking hint in the shared .hk-hint look (12px, #8A4B08, small icon). */}
    {hint ? <p id={`listing-${name}-hint`} className="hk-hint"><AlertCircle aria-hidden="true" /><span>{hint}</span></p> : null}
  </div>;
}