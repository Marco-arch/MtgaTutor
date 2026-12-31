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

/** Letras do placar: V/D/E em português, W/L/D em inglês. */
export const RESULT_LETTERS =
  APP_LANG === 'pt' ? { win: 'V', loss: 'D', draw: 'E' } : { win: 'W', loss: 'L', draw: 'D' };

/** Troca o idioma e recarrega: a tradução é aplicada desde a primeira renderização. */
export function setAppLang(lang: AppLang): void {
  try {
    localStorage.setItem(KEY, lang);
    // Avisa o App para reabrir a mesma aba depois do reload (ver consumeLangSwitchTab).
    sessionStorage.setItem(LANG_SWITCH_FLAG, '1');
  } catch { /* ignora */ }
  window.location.reload();
}

const LANG_SWITCH_FLAG = 'mtgatutor_lang_switch';
const LAST_TAB_KEY = 'mtgatutor_last_tab';

/** Guarda a aba aberta (só na sessão) para restaurá-la após trocar o idioma. */
export function rememberActiveTab(tab: string): void {
  try { sessionStorage.setItem(LAST_TAB_KEY, tab); } catch { /* ignora */ }
}

/** Aba a reabrir se este carregamento veio de uma troca de idioma; null no início normal. */
let langSwitchTab: string | null | undefined;
export function consumeLangSwitchTab(): string | null {
  // Memorizado: o StrictMode chama o inicializador do estado duas vezes.
  if (langSwitchTab !== undefined) return langSwitchTab;
  langSwitchTab = null;
  try {
    if (sessionStorage.getItem(LANG_SWITCH_FLAG) === '1') {
      sessionStorage.removeItem(LANG_SWITCH_FLAG);
      langSwitchTab = sessionStorage.getItem(LAST_TAB_KEY);
    }
  } catch { /* ignora */ }
  return langSwitchTab;
}
