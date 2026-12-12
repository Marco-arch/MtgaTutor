export type AppLang = 'pt' | 'en';

const KEY = 'mtgatutor.lang';

function detect(): AppLang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'pt' || saved === 'en') return saved;
  } catch { /* storage indisponível */ }
  const nav = typeof navigator !== 'undefined' ? navigator.languages?.[0] || navigator.language || '' : '';
  return nav.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

export const APP_LANG: AppLang = detect();

/** Locale para números e datas (toLocaleString / toLocaleDateString). */
export const APP_LOCALE = APP_LANG === 'pt' ? 'pt-BR' : 'en-US';

/** Troca o idioma e recarrega: a tradução é aplicada desde a primeira renderização. */
export function setAppLang(lang: AppLang): void {
  try { localStorage.setItem(KEY, lang); } catch { /* ignora */ }
  window.location.reload();
}
