import React from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ClipboardPaste,
  Compass,
  FolderOpen,
  Hammer,
  Link2,
  Loader2,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import type { Deck, MTGAFormat } from '../../types';
import { useModalScrollLock } from '../../hooks/useModalScrollLock';
import { loadSavedDecks } from '../../services/deckStorage';
import { META_DECKS_CATALOG } from '../../services/metaDecksCatalog';
import {
  fetchFullMoxfieldDeck,
  searchMoxfieldDecks,
  type MoxfieldDeckSummary,
} from '../../services/moxfieldSearch';
import { importFromMoxfieldUrl } from '../../services/moxfieldImporter';
import { parseAndBuildDeck } from '../../services/deckParser';
import { ColorIdentityDots } from '../ManaSymbols';
import { MoxfieldDeckCard } from '../MoxfieldDeckCard';
import { FORMAT_OPTIONS } from '../FormatPills';

interface ForgeLoadDeckModalProps {
  hasCurrentDraft: boolean;
  onClose: () => void;
  onLoadDeck: (deck: Deck) => Promise<void> | void;
}

type SourceTab = 'my_decks' | 'moxfield' | 'meta' | 'paste';

const FORMAT_BADGE: Record<string, string> = Object.fromEntries(
  FORMAT_OPTIONS.map((f) => [f.id, f.badge])
);

function deckColorsOf(deck: Deck): string[] {
  if (deck.commander?.color_identity?.length) return deck.commander.color_identity;
  const set = new Set<string>();
  for (const dc of deck.cards) {
    for (const c of dc.card.color_identity || []) set.add(c);
  }
  return ['W', 'U', 'B', 'R', 'G'].filter((c) => set.has(c));
}

function deckTotalCount(deck: Deck): number {
  return deck.cards.reduce((sum, dc) => sum + (dc.section === 'sideboard' ? 0 : dc.count || 1), 0);
}

export const ForgeLoadDeckModal: React.FC<ForgeLoadDeckModalProps> = ({
  hasCurrentDraft,
  onClose,
  onLoadDeck,
}) => {
  useModalScrollLock(true);

  const [tab, setTab] = React.useState<SourceTab>('my_decks');
  const [busyLabel, setBusyLabel] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingDeck, setPendingDeck] = React.useState<Deck | null>(null);

  React.useEffect(() => {
    const onBack = (e: Event) => {
      e.preventDefault();
      if (pendingDeck) setPendingDeck(null);
      else if (!busyLabel) onClose();
    };
    window.addEventListener('app:backButton', onBack);
    return () => window.removeEventListener('app:backButton', onBack);
  }, [onClose, pendingDeck, busyLabel]);

  // Meus Decks
  const savedDecks = React.useMemo(() => loadSavedDecks(), []);
  const [myQuery, setMyQuery] = React.useState('');
  const filteredMyDecks = React.useMemo(() => {
    const q = myQuery.trim().toLowerCase();
    if (!q) return savedDecks;
    return savedDecks.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.commander?.name || '').toLowerCase().includes(q)
    );
  }, [savedDecks, myQuery]);

  // Meta / Catálogo
  const [metaQuery, setMetaQuery] = React.useState('');
  const filteredMeta = React.useMemo(() => {
    const q = metaQuery.trim().toLowerCase();
    if (!q) return META_DECKS_CATALOG;
    return META_DECKS_CATALOG.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.commander?.name || '').toLowerCase().includes(q) ||
        (d.description || '').toLowerCase().includes(q)
    );
  }, [metaQuery]);

  // Moxfield
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const [moxUrl, setMoxUrl] = React.useState('');
  const [moxQuery, setMoxQuery] = React.useState('');
  const [moxFormat, setMoxFormat] = React.useState<MTGAFormat | 'all'>('brawl');
  const [moxResults, setMoxResults] = React.useState<MoxfieldDeckSummary[]>([]);
  const [moxLoading, setMoxLoading] = React.useState(false);
  const [moxSearched, setMoxSearched] = React.useState(false);
  const [loadingMoxId, setLoadingMoxId] = React.useState<string | null>(null);

  const runMoxSearch = React.useCallback(async (q: string, fmt: MTGAFormat | 'all') => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError('Sem conexão com a internet. A busca no Moxfield precisa de rede.');
      return;
    }
    setMoxLoading(true);
    setError(null);
    try {
      const res = await searchMoxfieldDecks({
        format: fmt,
        query: q.trim(),
        arenaOnly: true,
        sortType: 'likes',
        pageSize: 18,
        pageNumber: 1,
      });
      setMoxResults(res.decks || []);
      setMoxSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar decks no Moxfield.');
    } finally {
      setMoxLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (tab === 'moxfield' && !moxSearched && !moxLoading && !isOffline) {
      runMoxSearch(moxQuery, moxFormat);
    }
  }, [tab, moxSearched, moxLoading, isOffline, runMoxSearch, moxQuery, moxFormat]);

  // Colar lista
  const [pasteName, setPasteName] = React.useState('');
  const [pasteText, setPasteText] = React.useState('');

  const commitDeck = async (deck: Deck) => {
    setBusyLabel(`Carregando «${deck.name}» na Forja...`);
    setError(null);
    try {
      await onLoadDeck(deck);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar este deck.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleSelectDeck = (deck: Deck) => {
    if (hasCurrentDraft) {
      setPendingDeck(deck);
    } else {
      void commitDeck(deck);
    }
  };

  const handleImportMoxUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moxUrl.trim()) return;
    setBusyLabel('Importando deck do Moxfield...');
    setError(null);
    try {
      const deck = await importFromMoxfieldUrl(moxUrl.trim());
      setBusyLabel(null);
      handleSelectDeck(deck);
    } catch (err) {
      setBusyLabel(null);
      setError(err instanceof Error ? err.message : 'Erro ao importar URL do Moxfield.');
    }
  };

  const handleSelectMoxSummary = async (summary: MoxfieldDeckSummary) => {
    setLoadingMoxId(summary.publicId);
    setError(null);
    try {
      const fullDeck = await fetchFullMoxfieldDeck(summary.publicId);
      setLoadingMoxId(null);
      handleSelectDeck(fullDeck);
    } catch (err) {
      setLoadingMoxId(null);
      setError(err instanceof Error ? err.message : 'Erro ao baixar lista completa do Moxfield.');
    }
  };

  const handleParseText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) return;
    setBusyLabel('Identificando cartas da lista...');
    setError(null);
    try {
      const deck = await parseAndBuildDeck(
        pasteName.trim() || 'Deck Importado',
        pasteText.trim(),
        'brawl'
      );
      if (!deck.cards.length && !deck.commander) {
        throw new Error('Nenhuma carta reconhecida nessa lista.');
      }
      setBusyLabel(null);
      handleSelectDeck(deck);
    } catch (err) {
      setBusyLabel(null);
      setError(err instanceof Error ? err.message : 'Erro ao ler a lista de cartas.');
    }
  };

  const modal = (
    <div
      className="fixed inset-0 z-[1000] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => !busyLabel && onClose()}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[90vh] flex flex-col bg-zinc-900 border border-white/[0.1] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Hammer className="w-4 h-4 text-accent-400 shrink-0" />
              Carregar deck na Forja
            </h3>
            <p className="text-[11px] text-zinc-400 truncate">
              Escolha um deck seu, do Moxfield, do catálogo Meta ou cole uma lista para editar na Forja.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !busyLabel && onClose()}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] shrink-0"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Source tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-white/[0.06] flex items-center gap-1.5 overflow-x-auto">
          <TabBtn
            active={tab === 'my_decks'}
            onClick={() => { setTab('my_decks'); setError(null); }}
            icon={<FolderOpen className="w-3.5 h-3.5" />}
            label={`Meus Decks (${savedDecks.length})`}
          />
          <TabBtn
            active={tab === 'moxfield'}
            onClick={() => { setTab('moxfield'); setError(null); }}
            icon={<Compass className="w-3.5 h-3.5" />}
            label="Moxfield"
          />
          <TabBtn
            active={tab === 'meta'}
            onClick={() => { setTab('meta'); setError(null); }}
            icon={<Sparkles className="w-3.5 h-3.5" />}
            label={`Catálogo Meta (${META_DECKS_CATALOG.length})`}
          />
          <TabBtn
            active={tab === 'paste'}
            onClick={() => { setTab('paste'); setError(null); }}
            icon={<ClipboardPaste className="w-3.5 h-3.5" />}
            label="Colar lista"
          />
        </div>

        {/* Error banner */}
        {error && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="text-rose-300 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {busyLabel ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-7 h-7 text-accent-400 animate-spin" />
              <p className="text-xs font-semibold text-zinc-200">{busyLabel}</p>
            </div>
          ) : tab === 'my_decks' ? (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={myQuery}
                  onChange={(e) => setMyQuery(e.target.value)}
                  placeholder="Filtrar seus decks por nome ou comandante..."
                  className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-400/60"
                />
              </div>
              {filteredMyDecks.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-10">
                  {savedDecks.length === 0
                    ? 'Você ainda não tem decks salvos ou sincronizados.'
                    : 'Nenhum deck encontrado com esse filtro.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredMyDecks.map((d) => (
                    <DeckOptionCard key={d.id} deck={d} onClick={() => handleSelectDeck(d)} />
                  ))}
                </div>
              )}
            </>
          ) : tab === 'moxfield' ? (
            isOffline && moxResults.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2.5">
                <WifiOff className="w-7 h-7 text-amber-400 mx-auto" />
                <p className="text-xs font-semibold text-zinc-200">Você está sem internet</p>
                <p className="text-[11px] text-zinc-400 max-w-sm mx-auto">
                  A busca no Moxfield precisa de conexão, mas você pode carregar decks de Meus Decks, Catálogo Meta ou Colar lista normalmente offline.
                </p>
              </div>
            ) : (
            <>
              <form onSubmit={handleImportMoxUrl} className="flex flex-wrap sm:flex-nowrap gap-2">
                <div className="relative flex-1 min-w-[12rem]">
                  <Link2 className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={moxUrl}
                    onChange={(e) => setMoxUrl(e.target.value)}
                    placeholder="Cole a URL do Moxfield (https://www.moxfield.com/decks/...)"
                    className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-400/60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!moxUrl.trim()}
                  className="px-3.5 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 disabled:opacity-40 text-zinc-950 text-xs font-bold shrink-0"
                >
                  Importar URL
                </button>
              </form>

              <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runMoxSearch(moxQuery, moxFormat);
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <div className="relative flex-1 min-w-[10rem]">
                    <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={moxQuery}
                      onChange={(e) => setMoxQuery(e.target.value)}
                      placeholder="Buscar no Moxfield (comandante, tema, nome...)"
                      className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-400/60"
                    />
                  </div>
                  <select
                    value={moxFormat}
                    onChange={(e) => {
                      const next = e.target.value as MTGAFormat | 'all';
                      setMoxFormat(next);
                      void runMoxSearch(moxQuery, next);
                    }}
                    className="bg-zinc-950/80 border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-accent-400/60"
                  >
                    <option value="brawl">Brawl</option>
                    <option value="standard_brawl">Standard Brawl</option>
                    <option value="historic">Histórico</option>
                    <option value="standard">Standard</option>
                    <option value="explorer">Explorer</option>
                    <option value="timeless">Timeless</option>
                    <option value="all">Todos os formatos</option>
                  </select>
                  <button
                    type="submit"
                    disabled={moxLoading}
                    className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold shrink-0"
                  >
                    Buscar
                  </button>
                </form>

                {moxLoading ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-zinc-400">
                    <Loader2 className="w-4 h-4 animate-spin text-accent-400" />
                    Buscando decks no Moxfield...
                  </div>
                ) : moxResults.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center py-8">
                    Nenhum deck encontrado no Moxfield com esse filtro.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {moxResults.map((summary) => (
                      <MoxfieldDeckCard
                        key={summary.publicId}
                        deck={summary}
                        isLoading={loadingMoxId === summary.publicId}
                        onSelect={handleSelectMoxSummary}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
            )
          ) : tab === 'meta' ? (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={metaQuery}
                  onChange={(e) => setMetaQuery(e.target.value)}
                  placeholder="Filtrar decks do catálogo Meta..."
                  className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-400/60"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredMeta.map((d) => (
                  <DeckOptionCard key={d.id} deck={d} onClick={() => handleSelectDeck(d)} />
                ))}
              </div>
            </>
          ) : (
            <form onSubmit={handleParseText} className="space-y-3">
              <input
                value={pasteName}
                onChange={(e) => setPasteName(e.target.value)}
                placeholder="Nome do deck (opcional)"
                className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-400/60"
              />
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={9}
                placeholder={'Cole a lista exportada do MTG Arena ou texto simples:\nCommander\n1 Atraxa, Grand Unifier\n\nDeck\n1 Sol Ring\n...'}
                className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-accent-400/60"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!pasteText.trim()}
                  className="px-4 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 disabled:opacity-40 text-zinc-950 text-xs font-bold"
                >
                  Carregar na Forja
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Confirm overwrite if current Forge draft is non-empty */}
        {pendingDeck && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-10">
            <div className="w-full max-w-sm bg-zinc-900 border border-white/[0.12] rounded-2xl p-4 space-y-3 shadow-2xl">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-white">Substituir rascunho atual?</h4>
                  <p className="text-xs text-zinc-400">
                    O rascunho atual da Forja será substituído por <strong className="text-zinc-200">{pendingDeck.name}</strong>. Decks já salvos não são afetados.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingDeck(null)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const chosen = pendingDeck;
                    setPendingDeck(null);
                    void commitDeck(chosen);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-accent-400 hover:bg-accent-300 text-xs font-bold text-zinc-950"
                >
                  Carregar na Forja
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

const TabBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
      active
        ? 'bg-accent-400/15 text-accent-200 border border-accent-400/40'
        : 'bg-zinc-950/60 text-zinc-400 hover:text-zinc-100 border border-white/[0.06]'
    }`}
  >
    {icon}
    {label}
  </button>
);

const DeckOptionCard: React.FC<{ deck: Deck; onClick: () => void }> = ({ deck, onClick }) => {
  const colors = deckColorsOf(deck);
  const count = deckTotalCount(deck);
  const badge = FORMAT_BADGE[deck.format] || deck.format;
  const isArena = deck.id.startsWith('mtga_');
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left p-3 rounded-xl bg-zinc-950/70 hover:bg-zinc-950 border border-white/[0.07] hover:border-accent-400/50 transition-all space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-white truncate">{deck.name}</span>
        <ColorIdentityDots colors={colors} />
      </div>
      {deck.commander && (
        <p className="text-[11px] text-zinc-400 truncate">
          Comandante: {deck.commander.name.split(' // ')[0]}
        </p>
      )}
      <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-0.5">
        <div className="flex items-center gap-1.5">
          <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300 font-semibold">{badge}</span>
          {isArena && (
            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-semibold">Arena</span>
          )}
        </div>
        <span className="tabular-nums">{count} cartas</span>
      </div>
    </button>
  );
};
