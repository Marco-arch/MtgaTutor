import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Globe, Loader2 } from 'lucide-react';
import { APP_LANG, setAppLang, type AppLang } from '../i18n/lang';

const OPTIONS: { value: AppLang; short: string; label: string }[] = [
  { value: 'en', short: 'EN', label: 'English' },
  { value: 'pt', short: 'PT', label: 'Português' },
];

/** Troca o idioma mostrando um aviso antes do reload (que pode demorar no Android). */
function useSwitchLang() {
  const [switching, setSwitching] = useState<AppLang | null>(null);
  const choose = (lang: AppLang) => {
    if (lang === APP_LANG || switching) return;
    setSwitching(lang);
    // deixa o overlay pintar antes do reload
    requestAnimationFrame(() => setTimeout(() => setAppLang(lang), 60));
  };
  return { switching, choose };
}

// portal: o header tem backdrop-blur, que prenderia um `fixed` dentro dele
const SwitchingOverlay: React.FC<{ lang: AppLang }> = ({ lang }) => createPortal(
  <div
    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm notranslate"
    translate="no"
    role="status"
    aria-live="polite"
  >
    <div className="flex items-center gap-3 px-5 py-4 rounded-2xl bg-zinc-950 border border-white/10 shadow-2xl">
      <Loader2 className="w-5 h-5 text-accent-400 animate-spin" />
      <span className="text-sm font-semibold text-zinc-100">
        {lang === 'en' ? 'Switching to English…' : 'Mudando para português…'}
      </span>
    </div>
  </div>,
  document.body,
);

/** Botão do header: mostra o idioma atual e abre um menu com as opções. */
export const LanguageMenu: React.FC = () => {
  const [open, setOpen] = useState(false);
  const { switching, choose } = useSwitchLang();
  const ref = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.value === APP_LANG)!;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative notranslate" translate="no">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Language: ${current.label}`}
        title="Language / Idioma"
        className={`h-9 min-w-9 px-2 sm:px-2.5 rounded-xl border flex items-center justify-center gap-1 text-xs font-bold transition-colors ${
          open
            ? 'bg-zinc-800 border-accent-400/40 text-white'
            : 'bg-zinc-900/80 hover:bg-zinc-800 border-white/[0.08] text-zinc-200'
        }`}
      >
        <Globe className="w-4 h-4 text-zinc-400 shrink-0" />
        <span>{current.short}</span>
        <ChevronDown className={`hidden sm:block w-3.5 h-3.5 text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-1/2 -translate-x-1/2 sm:left-auto sm:right-0 sm:translate-x-0 top-full mt-2 w-44 p-1.5 rounded-2xl bg-zinc-950 border border-white/10 shadow-2xl z-50"
        >
          <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Language / Idioma
          </p>
          {OPTIONS.map((o) => {
            const active = o.value === APP_LANG;
            return (
              <button
                key={o.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setOpen(false);
                  choose(o.value);
                }}
                className={`w-full h-10 px-2.5 rounded-xl flex items-center gap-2.5 text-sm text-left transition-colors ${
                  active ? 'bg-accent-400/10 text-accent-200 font-semibold' : 'text-zinc-200 hover:bg-white/[0.06]'
                }`}
              >
                <span className="w-7 text-[11px] font-bold text-zinc-500">{o.short}</span>
                <span className="flex-1">{o.label}</span>
                {active && <Check className="w-4 h-4 text-accent-400" />}
              </button>
            );
          })}
        </div>
      )}
      {switching && <SwitchingOverlay lang={switching} />}
    </div>
  );
};

/** Seletor segmentado, sempre visível (usado no tour de boas-vindas). */
export const LanguageSegmented: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { switching, choose } = useSwitchLang();
  return (
    <div
      role="radiogroup"
      aria-label="Language / Idioma"
      className={`inline-flex p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] notranslate ${className}`}
      translate="no"
    >
      {OPTIONS.map((o) => {
        const active = o.value === APP_LANG;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => choose(o.value)}
            className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors ${
              active ? 'bg-accent-400 text-zinc-950' : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {o.label}
          </button>
        );
      })}
      {switching && <SwitchingOverlay lang={switching} />}
    </div>
  );
};
