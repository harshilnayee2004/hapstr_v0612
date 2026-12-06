import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export const INK = '#1A1A2E';
export const MUTED = '#5B6577';
export const BORDER = '#E4DCD2';
export const TRACK = '#F3EEE6';

const digitsOnly = (s) => s.replace(/\D/g, '');
const withCommas = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/**
 * Text input for numbers. `kind="money"` shows thousands separators while typing and keeps the caret
 * in place; `kind="decimal"` allows one dot (6.9, 1.25). While focused it edits its own draft text,
 * so a half-typed "6." is never rewritten. Emits a Number, or '' when empty.
 */
function NumberInput({ id, value, onChange, kind, max, ariaLabel, describedBy, invalid }) {
  const [draft, setDraft] = useState(null);
  const ref = useRef(null);
  const caret = useRef(null);
  const asText = (n) => {
    if (n === '' || n == null || !Number.isFinite(Number(n))) return '';
    if (kind === 'money') return withCommas(String(Math.round(Number(n))));
    return String(Number(Number(n).toFixed(3)));
  };
  // A draft only wins while it still matches the real value. If something else changed the value
  // (a quick-pick chip, the other down-payment field) the draft is stale, so show the real one.
  const parsed = draft == null ? 0 : Number(kind === 'money' ? digitsOnly(draft) : draft) || 0;
  const stale = draft != null && Math.abs(parsed - (Number(value) || 0)) > (kind === 'money' ? 0.5 : 1e-9);
  const shown = draft != null && !stale ? draft : asText(value);

  useLayoutEffect(() => {
    if (caret.current != null && ref.current && document.activeElement === ref.current) {
      ref.current.setSelectionRange(caret.current, caret.current);
    }
    caret.current = null;
  });

  const handle = (e) => {
    const raw = e.target.value;
    const pos = e.target.selectionStart ?? raw.length;
    if (kind === 'money') {
      const digitsBefore = digitsOnly(raw.slice(0, pos)).length;
      const digits = digitsOnly(raw).replace(/^0+(?=\d)/, '').slice(0, 10);
      const text = withCommas(digits);
      let seen = 0;
      let at = text.length;
      if (digitsBefore === 0) at = 0;
      else for (let i = 0; i < text.length; i += 1) { if (/\d/.test(text[i])) seen += 1; if (seen === digitsBefore) { at = i + 1; break; } }
      caret.current = at;
      setDraft(text);
      onChange(digits === '' ? '' : Number(digits));
      return;
    }
    let text = raw.replace(/[^\d.]/g, '');
    const firstDot = text.indexOf('.');
    if (firstDot !== -1) text = text.slice(0, firstDot + 1) + text.slice(firstDot + 1).replace(/\./g, '');
    text = text.replace(/^0+(?=\d)/, '');
    const n = text === '' || text === '.' ? '' : Number(text);
    if (n !== '' && max != null && n > max) { setDraft(String(max)); onChange(max); return; }
    setDraft(text);
    onChange(n);
  };

  return (
    <input
      ref={ref}
      id={id}
      type="text"
      inputMode={kind === 'money' ? 'numeric' : 'decimal'}
      autoComplete="off"
      value={shown}
      onChange={handle}
      onFocus={(e) => { setDraft(asText(value)); e.target.select(); }}
      onBlur={() => setDraft(null)}
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      className="min-w-0 flex-1 bg-transparent py-3 text-base/[1.5] font-medium tabular-nums text-[#1A1A2E] placeholder:text-[#5B6577] focus:outline-none focus-visible:outline-none"
    />
  );
}

/** Label + input shell with an inside prefix/suffix, helper text and an optional error. */
export function Field({ label, hint, helper, error, prefix, suffix, kind = 'decimal', value, onChange, max, className = '' }) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error || helper;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm/[1.5] font-semibold text-[#1A1A2E]">
        {label}
        {hint ? <span className="ml-1 font-medium text-[#5B6577]">{hint}</span> : null}
      </label>
      <div
        className={`mt-1.5 flex min-h-12 items-center gap-2 rounded-xl border bg-white px-3.5 transition-[border-color,box-shadow] duration-200 motion-reduce:transition-none focus-within:border-[#1A1A2E] focus-within:ring-4 focus-within:ring-[#1A1A2E]/10 ${error ? 'border-[#B42318]' : 'border-[#E4DCD2] hover:border-[#C9BFB1]'}`}
      >
        {prefix ? <span aria-hidden className="text-base/[1.5] font-medium text-[#5B6577]">{prefix}</span> : null}
        <NumberInput id={id} kind={kind} value={value} onChange={onChange} max={max} describedBy={note ? noteId : undefined} invalid={Boolean(error)} />
        {suffix ? <span aria-hidden className="text-sm/[1.5] font-medium text-[#5B6577]">{suffix}</span> : null}
      </div>
      {note ? (
        <p id={noteId} role={error ? 'alert' : undefined} className={`mt-1.5 text-xs/[1.5] ${error ? 'font-medium text-[#B42318]' : 'text-[#5B6577]'}`}>
          {note}
        </p>
      ) : null}
    </div>
  );
}

/** Radio-style segmented control (arrow keys move the choice). */
export function Segmented({ label, options, value, onChange, className = '' }) {
  const refs = useRef([]);
  const labelId = useId();
  const activeIndex = options.findIndex((o) => o.value === value);
  const move = (i, dir) => {
    const next = (i + dir + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div className={className}>
      <span id={labelId} className="block text-sm/[1.5] font-semibold text-[#1A1A2E]">{label}</span>
      <div role="radiogroup" aria-labelledby={labelId} className="mt-1.5 flex gap-1 rounded-xl bg-[#F3EEE6] p-1">
        {options.map((o, i) => {
          const on = i === activeIndex;
          return (
            <button
              key={o.value}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on || (activeIndex === -1 && i === 0) ? 0 : -1}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(i, 1); }
                if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(i, -1); }
              }}
              className={`min-h-10 flex-1 rounded-lg px-3 text-sm/[1.5] font-semibold transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${on ? 'bg-[#1A1A2E] text-white shadow-[0_1px_2px_rgba(26,26,46,0.25)]' : 'text-[#1A1A2E] hover:bg-white'}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A white section. Static, or a disclosure when `collapsible`. One level only: no nested cards. */
export function Section({ title, summary, collapsible = false, defaultOpen = true, children, style, className = '' }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const shell = `ds-enter rounded-2xl border border-[#E4DCD2] bg-white shadow-[0_1px_2px_rgba(26,26,46,0.06)] ${className}`;
  if (!collapsible) {
    return (
      <section className={`${shell} p-5 sm:p-6`} style={style}>
        <h2 className="text-xl/[1.2] font-semibold tracking-tight text-[#1A1A2E]">{title}</h2>
        <div className="mt-5">{children}</div>
      </section>
    );
  }
  return (
    <section className={shell} style={style}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-16 w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left transition-colors duration-200 hover:bg-[#FFFDF9] sm:px-6"
        >
          <span className="min-w-0">
            <span className="block text-xl/[1.2] font-semibold tracking-tight text-[#1A1A2E]">{title}</span>
            {summary ? <span className="mt-1 block truncate text-sm/[1.5] font-normal text-[#5B6577]">{summary}</span> : null}
          </span>
          <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-[#5B6577] transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      {open ? (
        <div id={id} className="ds-fade px-5 pb-6 pt-1 sm:px-6">{children}</div>
      ) : null}
    </section>
  );
}
