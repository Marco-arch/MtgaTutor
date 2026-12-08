/**
 * Higiene do localStorage (~5 MB no WebView do Android, compartilhado entre dados do
 * usuário e caches). Quando enche, gravar coleção/decks falha — então:
 *  - chaves de versões antigas que nenhum código lê mais são apagadas na abertura;
 *  - em QuotaExceededError, os caches descartáveis são liberados antes de tentar de novo.
 */

/** Versões antigas de caches, sem nenhum leitor no código atual. */
const OBSOLETE_KEYS = [
  'mtgatutor_scryfall_sets_v1',
  'mtgatutor_scryfall_sets_v2',
  'mtgatutor_scryfall_sets_v3',
  'mtgatutor_scryfall_mechanics_v1',
  'mtgatutor_scryfall_mechanics_v2',
  'mtgatutor_scryfall_mechanics_v3',
  'mtgatutor_scryfall_mechanics_v4',
  'mtgatutor_scryfall_mechanics_v5',
  'mtgatutor_scryfall_mechanics_v6',
  'mtgatutor_scryfall_img_cache_v1',
  'mtgatutor_scryfall_img_cache_v2',
  'mtgatutor_scryfall_img_cache_v3',
  'mtgatutor_scryfall_meta_v1',
  'mtgatutor_scryfall_meta_v2',
  'mtgatutor_scryfall_meta_v3',
  'mtgatutor_user_decks_v1',
  'mtgatutor_user_decks_v2',
  'mtgatutor_decks_v1',
];

/** Caches que podem ser refeitos pela rede; liberados quando a cota estoura. */
const DISPOSABLE_KEYS = [
  'mtgatutor_scryfall_img_cache_v4',
  'mtgatutor_scryfall_meta_v4',
  'mtgatutor_scryfall_meta_v5',
  'mtgatutor_craft_reports_v1',
  'mtgatutor_related_cards_v1',
  'mtgatutor_scryfall_mechanics_v7',
  'mtgatutor_scryfall_sets_v4',
];
const DISPOSABLE_PREFIXES = ['mtgatutor_set_roster_v1_', 'mtgatutor_vault_set_v1_'];

export function cleanObsoleteStorage(): void {
  try {
    for (const k of OBSOLETE_KEYS) localStorage.removeItem(k);
  } catch {
    // storage indisponível
  }
}

/** Remove caches descartáveis. Retorna quantos caracteres foram liberados. */
export function freeDisposableStorage(): number {
  let freed = 0;
  try {
    const keys = Object.keys(localStorage).filter(
      (k) => DISPOSABLE_KEYS.includes(k) || OBSOLETE_KEYS.includes(k) || DISPOSABLE_PREFIXES.some((p) => k.startsWith(p))
    );
    for (const k of keys) {
      freed += (localStorage.getItem(k) || '').length;
      localStorage.removeItem(k);
    }
  } catch {
    // storage indisponível
  }
  return freed;
}

/** setItem que, se a cota estourar, libera os caches descartáveis e tenta mais uma vez. */
export function setItemWithEviction(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    freeDisposableStorage();
    localStorage.setItem(key, value);
  }
}
