import { Globe } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

const LAST_LANG_KEY = 'hapstr_lang_last';

/**
 * English language toggle.
 * - Non-English users click to switch to English.
 * - English users click to switch back to their previous language.
 * The last non-English language is remembered in localStorage so the
 * toggle can restore it on any page.
 */
export default function LanguageToggle({ variant = 'nav', collapsed = false }) {
  const { lang, setLang } = useI18n();
  const isEnglish = lang === 'en';

  const toggle = () => {
    if (isEnglish) {
      let last = null;
      try { last = localStorage.getItem(LAST_LANG_KEY); } catch { /* ignore */ }
      if (last) setLang(last);
    } else {
      try { localStorage.setItem(LAST_LANG_KEY, lang); } catch { /* ignore */ }
      setLang('en');
    }
  };

  const title = isEnglish ? 'Switch back to your language' : 'Switch to English';

  // Hide the toggle when the current language is already English.
  if (isEnglish) return null;

  if (variant === 'nav') {
    return (
      <button
        type="button"
        onClick={toggle}
        title={title}
        aria-label={title}
        className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-full border text-xs font-semibold transition-all whitespace-nowrap ${
          isEnglish
            ? 'bg-primary text-white border-transparent'
            : 'border-black/15 text-[#4a4a6a] hover:bg-black/5'
        }`}
      >
        <Globe className="w-3.5 h-3.5 shrink-0" />
        <span>EN</span>
      </button>
    );
  }

  const rowBase = 'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all';

  if (variant === 'sidebar-light') {
    return (
      <button
        type="button"
        onClick={toggle}
        title={title}
        className={`${rowBase} ${collapsed ? 'justify-center' : ''} ${
          isEnglish
            ? 'text-primary bg-primary/10'
            : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
        }`}
      >
        <Globe className="shrink-0" style={{ width: 18, height: 18 }} />
        {!collapsed && <span>English</span>}
      </button>
    );
  }

  // dark sidebar (realtor / seller)
  return (
    <button
      type="button"
      onClick={toggle}
      title={title}
      className={`${rowBase} ${collapsed ? 'justify-center' : ''} ${
        isEnglish
          ? 'bg-primary/15 text-primary'
          : 'text-sidebar-foreground hover:text-foreground hover:bg-sidebar-accent'
      }`}
    >
      <Globe className="shrink-0" style={{ width: 18, height: 18 }} />
      {!collapsed && <span>English</span>}
    </button>
  );
}