function displayValue(raw) {
  if (raw == null) return '';
  const s = String(raw).trim();
  if (!s || /^null$/i.test(s) || /^undefined$/i.test(s)) return '';
  return String(raw);
}

export default function ListingSetupField({ label, name, form, onChange, type = 'text', placeholder, half, inputMode, autofilled = false }) {
  return <div className={half ? 'min-w-0 flex-1' : ''}>
    <label htmlFor={`listing-${name}`} className="mb-1 block text-xs font-medium text-muted-foreground">{label}{autofilled ? <span className="ml-1.5 font-normal text-primary">· Autofilled</span> : null}</label>
    <input id={`listing-${name}`} type={type} inputMode={inputMode} value={displayValue(form[name])} onChange={e => onChange(name, e.target.value)} placeholder={placeholder} className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
  </div>;
}