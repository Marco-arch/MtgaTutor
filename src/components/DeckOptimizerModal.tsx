import React, { useEffect, useMemo, useState } from 'react';
import type { Card, Deck, DeckCard, PlayerCollection } from '../types';
import { planDeckTrim, applyTrimCuts, loadDeckLocks, saveDeckLocks, cardKey, deckCommander, ROLE_LABEL } from '../services/deckTrimmer';
import { findSimilarCardSubstitutions, type CardSubstitutionSuggestion } from '../services/cardSubstitutions';
import { fetchCommanderCardStats, fetchDeckEdhrecSuggestions, type DeckEdhrecSuggestion, type EdhCardStat } from '../services/synergyService';
import type { RecommenderFormat } from '../services/deckLegality';
import { getOwnedCount } from '../services/collectionStorage';
import { CardImage } from './CardImage';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { countLoadedTags, getTagIndexProgress, getTagIndexVersion, loadAllTags, otagsForMechanic, subscribeTagIndex } from '../services/mechanicTagIndex';
import type { MechanicId } from '../services/cardMechanics';

/** Tags do Scryfall que o corte usa: funções (ramp, compra, remoção...) e temas do deck. */
const TRIM_OTAGS: string[] = Array.from(
  new Set(
    ([...Object.keys(ROLE_LABEL), 'tokens', 'sac_outlet', 'lifegain', 'recursion'] as MechanicId[]).flatMap(otagsForMechanic)
  )
);
import { benchRoleAvg, fetchCommanderBenchmark, pickAlternatives, readDeck, type CommanderBenchmark } from '../services/deckBenchmark';
import { X, Scissors, Sparkles, Check, Loader2, ArrowRight, Save, Lock, Unlock, Plus, Repeat, BarChart3 } from 'lucide-react';

interface DeckOptimizerModalProps {
  deck: Deck;
  collection: PlayerCollection | null;
  mode: 'trim_brawl' | 'improve_deck';
  onClose: () => void;
  onSaveDeck: (updated: Deck) => void;
  /** 'draft': o resultado vai para um rascunho (Forja), não grava o deck salvo. */
  applyTarget?: 'deck' | 'draft';
}

interface UpgradeSuggestion {
  original: DeckCard;
  replacement: CardSubstitutionSuggestion;
  selected: boolean;
}

export const DeckOptimizerModal: React.FC<DeckOptimizerModalProps> = ({
  deck,
  collection,
  mode,
  onClose,
  onSaveDeck,
  applyTarget = 'deck',
}) => {
  useModalScrollLock(true);
  const [ownedOnly, setOwnedOnly] = useState<boolean>(Boolean(collection));
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<UpgradeSuggestion[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Tags do Scryfall melhoram a leitura de função (remoção, ramp...); sem elas vale só o texto.
  const tagVersion = React.useSyncExternalStore(subscribeTagIndex, getTagIndexVersion);
  // Só o corte usa as tags; na substituição o download ocuparia a fila da Scryfall à toa.
  // As tags das funções e temas vão na frente da fila, e o corte espera por elas: sem isso os
  // números (tutores, compra...) mudavam conforme as tags chegavam.
  useEffect(() => {
    if (mode === 'trim_brawl') void loadAllTags(TRIM_OTAGS);
  }, [mode]);
  const trimTagsLoaded = useMemo(() => countLoadedTags(TRIM_OTAGS), [tagVersion]);
  const tagsStalled = useMemo(() => getTagIndexProgress().stalled, [tagVersion]);
  const trimReady = mode !== 'trim_brawl' || trimTagsLoaded >= TRIM_OTAGS.length || tagsStalled;
  const [locks, setLocks] = useState<Set<string>>(() => loadDeckLocks(deck.id));
  const [toSideboard, setToSideboard] = useState(false);
  // O que os decks do mesmo comandante jogam no EDHREC: diferencia as cartas do plano das avulsas.
  const commanderName = deckCommander(deck)?.name;
  const [edhStats, setEdhStats] = useState<Map<string, EdhCardStat> | undefined>(undefined);
  const [edhLoading, setEdhLoading] = useState(false);
  useEffect(() => {
    if (mode !== 'trim_brawl' || !commanderName) return;
    let cancelled = false;
    setEdhLoading(true);
    fetchCommanderCardStats(commanderName)
      .then((stats) => {
        if (!cancelled) setEdhStats(stats);
      })
      .finally(() => {
        if (!cancelled) setEdhLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, commanderName]);
  // Deck médio do comandante: metas de função/terrenos, leitura do deck e substitutas.
  const [bench, setBench] = useState<CommanderBenchmark | null>(null);
  const [benchLoading, setBenchLoading] = useState(false);
  useEffect(() => {
    if (mode !== 'trim_brawl' || !commanderName) return;
    let cancelled = false;
    setBenchLoading(true);
    fetchCommanderBenchmark(deck)
      .then((b) => {
        if (!cancelled) setBench(b);
      })
      .finally(() => {
        if (!cancelled) setBenchLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, commanderName, deck.format]);

  // Cartas que o jogador decidiu colocar (o corte tira outra no lugar).
  const [adds, setAdds] = useState<Card[]>([]);
  const addKeys = useMemo(() => new Set(adds.map(cardKey)), [adds]);
  const workDeck = useMemo<Deck>(
    () => (adds.length ? { ...deck, cards: [...deck.cards, ...adds.map((card) => ({ card, count: 1, section: 'main' as const }))] } : deck),
    [deck, adds]
  );
  const roleAvg = useMemo(
    () => (bench && bench.avgCards.length ? benchRoleAvg(bench) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bench, tagVersion]
  );
  const brawlTrim = useMemo(() => {
    if (mode !== 'trim_brawl') return null;
    const locked = addKeys.size ? new Set([...locks, ...addKeys]) : locks;
    return planDeckTrim(workDeck, locked, undefined, {
      stats: edhStats ?? bench?.stats,
      roleAvg,
      landAvg: bench?.landAvg,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workDeck, mode, locks, addKeys, tagVersion, edhStats, bench, roleAvg]);
  const reading = useMemo(
    () => (bench && mode === 'trim_brawl' ? readDeck(workDeck, bench, roleAvg ?? new Map(), collection) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bench, roleAvg, workDeck, mode, collection, tagVersion]
  );
  const alternatives = useMemo(() => {
    if (!bench || !brawlTrim) return null;
    const cutCards = brawlTrim.cuts
      .filter((c) => !c.forced)
      .map((c) => workDeck.cards.find((dc) => cardKey(dc.card) === c.key)?.card)
      .filter((c): c is Card => Boolean(c));
    return pickAlternatives(workDeck, cutCards, bench, reading, collection);
  }, [bench, brawlTrim, workDeck, reading, collection]);
  const addCard = (card: Card) => setAdds((prev) => (prev.some((c) => cardKey(c) === cardKey(card)) ? prev : [...prev, card]));
  const removeAdd = (key: string) => setAdds((prev) => prev.filter((c) => cardKey(c) !== key));
  const cmdShort = (commanderName || '').split(',')[0];

  const toggleLock = (key: string) => {
    setLocks((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      saveDeckLocks(deck.id, next);
      return next;
    });
  };

  // Resultados de rede guardados sem filtro: trocar "só as minhas / todas" refiltra na hora,
  // sem repetir as buscas (a Scryfall atende uma busca por vez).
  const edhCacheRef = React.useRef<{ deck: Deck; promise: Promise<DeckEdhrecSuggestion[]> } | null>(null);
  const subsCacheRef = React.useRef(new Map<string, Promise<CardSubstitutionSuggestion[]>>());

  useEffect(() => {
    if (mode !== 'improve_deck') return;
    let cancelled = false;

    if (edhCacheRef.current?.deck !== deck) {
      edhCacheRef.current = {
        deck,
        promise: fetchDeckEdhrecSuggestions({
          deck,
          collection,
          format: (deck.format || 'brawl') as RecommenderFormat,
          arenaOnly: true,
          // Para até 6 trocas, uma consulta em lote (75 nomes) basta.
          maxCandidates: 75,
        }).catch(() => []),
      };
      subsCacheRef.current.clear();
    }
    const getSubs = (card: Card) => {
      let p = subsCacheRef.current.get(card.id);
      if (!p) {
        p = findSimilarCardSubstitutions(card, deck, collection).catch(() => []);
        subsCacheRef.current.set(card.id, p);
      }
      return p;
    };
    // Mostra o parcial sem desfazer o que o usuário já desmarcou.
    const publish = (results: UpgradeSuggestion[]) =>
      setSuggestions((prev) =>
        results.map((r) => ({
          ...r,
          selected: prev.find((p) => p.original.card.id === r.original.card.id)?.selected ?? r.selected,
        }))
      );

    const loadSuggestions = async () => {
      setIsLoading(true);
      setError(null);
      setSuggestions([]);
      try {
        const mainNonLands = deck.cards.filter(
          (dc) =>
            dc.section === 'main' &&
            !(dc.card.type_line || '').toLowerCase().includes('land')
        );

        // Prioritize cards that are missing from collection (if collection exists) or highest CMC / common
        const sortedCandidates = [...mainNonLands].sort((a, b) => {
          if (collection) {
            const ownedA = getOwnedCount(a.card, collection) >= a.count ? 1 : 0;
            const ownedB = getOwnedCount(b.card, collection) >= b.count ? 1 : 0;
            if (ownedA !== ownedB) return ownedA - ownedB;
          }
          return (b.card.cmc ?? 0) - (a.card.cmc ?? 0);
        });

        const targets = sortedCandidates.slice(0, 6);
        const results: UpgradeSuggestion[] = [];
        const usedReplacements = new Set<string>(
          deck.cards.map((c) => c.card.name.toLowerCase())
        );

        const edhSuggestions = await edhCacheRef.current!.promise;
        if (cancelled) return;

        const filteredEdh = edhSuggestions.filter((s) => {
          if (usedReplacements.has(s.card.name.toLowerCase())) return false;
          if ((s.card.type_line || '').toLowerCase().includes('land')) return false;
          if (ownedOnly && collection) return s.ownedCount > 0;
          return true;
        });

        // 1ª passada: o que o EDHREC já resolve aparece de imediato.
        const pending: UpgradeSuggestion['original'][] = [];
        for (const target of targets) {
          const targetCmc = target.card.cmc ?? 3;
          const edhMatch = filteredEdh.find(
            (s) =>
              !usedReplacements.has(s.card.name.toLowerCase()) &&
              Math.abs((s.card.cmc ?? 3) - targetCmc) <= 1
          );
          if (edhMatch) {
            usedReplacements.add(edhMatch.card.name.toLowerCase());
            results.push({
              original: target,
              replacement: {
                card: edhMatch.card,
                ownedCount: edhMatch.ownedCount,
                reason: `EDHREC (${edhMatch.synergyPct ? `+${edhMatch.synergyPct}% sin.` : edhMatch.categoryLabel})${
                  edhMatch.ownedCount > 0 ? ` • Você tem ${edhMatch.ownedCount}×` : ''
                }`,
                score: 90 + (edhMatch.synergyPct || 0),
              },
              selected: true,
            });
            continue;
          }
          pending.push(target);
        }
        if (cancelled) return;
        publish(results);

        // 2ª passada: as buscas de cartas parecidas entram todas na fila de uma vez
        // e cada resultado aparece assim que chega.
        const subsPromises = pending.map((t) => getSubs(t.card));
        for (let i = 0; i < pending.length; i++) {
          const target = pending[i];
          const subs = await subsPromises[i];
          if (cancelled) return;
          const filtered = subs.filter((s) => {
            if (usedReplacements.has(s.card.name.toLowerCase())) return false;
            if (ownedOnly && collection) {
              return getOwnedCount(s.card, collection) > 0;
            }
            return true;
          });

          if (filtered.length > 0) {
            const best = filtered[0];
            usedReplacements.add(best.card.name.toLowerCase());
            results.push({
              original: target,
              replacement: best,
              selected: true,
            });
            publish(results);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erro ao buscar melhorias.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadSuggestions();
    return () => {
      cancelled = true;
    };
  }, [mode, deck, collection, ownedOnly]);

  const handleApplyBrawlTrim = () => {
    if (!brawlTrim) return;
    let cards = applyTrimCuts(workDeck, brawlTrim.cuts);
    if (toSideboard) {
      for (const cut of brawlTrim.cuts) {
        if (cut.forced) continue;
        const src = workDeck.cards.find((dc) => dc.section === 'main' && cardKey(dc.card) === cut.key);
        if (!src) continue;
        const sb = cards.find((dc) => dc.section === 'sideboard' && cardKey(dc.card) === cut.key);
        if (sb) sb.count += cut.qty;
        else cards = [...cards, { card: src.card, count: cut.qty, section: 'sideboard' }];
      }
    }
    onSaveDeck({
      ...deck,
      cards,
      updatedAt: Date.now(),
    });
    onClose();
  };

  const handleApplyUpgrades = () => {
    const selected = suggestions.filter((s) => s.selected);
    if (selected.length === 0) return;

    const replaceMap = new Map<string, Card>();
    for (const s of selected) {
      replaceMap.set(s.original.card.id, s.replacement.card);
    }

    const updatedCards = deck.cards.map((dc) => {
      const nextCard = replaceMap.get(dc.card.id);
      if (!nextCard || dc.section !== 'main') return dc;
      return { ...dc, card: nextCard };
    });

    onSaveDeck({
      ...deck,
      cards: updatedCards,
      updatedAt: Date.now(),
    });
    onClose();
  };

  const toggleSuggestion = (idx: number) => {
    setSuggestions((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, selected: !item.selected } : item))
    );
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 touch-none">
      <div onClick={e => e.stopPropagation()} className="bg-surface border border-white/[0.1] rounded-2xl w-full max-w-2xl h-[85vh] sm:h-auto max-h-[85vh] flex flex-col shadow-2xl overflow-hidden overscroll-contain touch-pan-y">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            {mode === 'trim_brawl' ? (
              <Scissors className="w-5 h-5 text-accent-400" />
            ) : (
              <Sparkles className="w-5 h-5 text-accent-400" />
            )}
            <div>
              <h3 className="text-sm font-bold text-white">
                {mode === 'trim_brawl'
                  ? `Cortar deck para ${brawlTrim?.target ?? 100} cartas`
                  : 'Melhorar / Otimizar Deck'}
              </h3>
              <p className="text-[11px] text-zinc-400">
                {mode === 'trim_brawl'
                  ? 'Corta as cartas que menos contribuem e explica cada corte. Trave as que devem ficar.'
                  : 'Sugestões de substituição mantendo sinergia e curva de mana.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {mode === 'trim_brawl' && !trimReady && (
            <div className="flex items-center gap-2 text-xs text-zinc-400 py-6 justify-center">
              <Loader2 className="w-4 h-4 animate-spin" /> Lendo as funções das cartas ({trimTagsLoaded}/{TRIM_OTAGS.length})...
            </div>
          )}
          {mode === 'trim_brawl' && trimReady && tagsStalled && trimTagsLoaded < TRIM_OTAGS.length && (
            <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
              A Scryfall limitou o acesso e parte das categorias não carregou: os números de funções podem estar incompletos. Abra de novo em alguns minutos.
            </div>
          )}
          {mode === 'trim_brawl' && brawlTrim && trimReady && (
            <>
              <div className="flex items-center justify-between bg-zinc-900/80 border border-white/[0.08] rounded-xl p-3 text-xs">
                <span className="text-zinc-300">
                  Total atual: <strong className="text-accent-300">{brawlTrim.total} cartas</strong>
                </span>
                <ArrowRight className="w-4 h-4 text-zinc-500" />
                <span className="text-zinc-300">
                  Após otimização: <strong className="text-emerald-400">{Math.min(brawlTrim.total, brawlTrim.target)} cartas</strong>
                </span>
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={toSideboard}
                  onChange={(e) => setToSideboard(e.target.checked)}
                  className="accent-amber-400"
                />
                Mandar os cortes para o sideboard (para reconsiderar depois)
              </label>

              {benchLoading && !reading && (
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <Loader2 className="w-3 h-3 animate-spin" /> Comparando com o deck médio de {cmdShort} no EDHREC...
                </div>
              )}
              {reading && (
                <div className="bg-zinc-900/60 border border-white/[0.08] rounded-xl p-3 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <BarChart3 className="w-4 h-4 text-accent-400" /> Leitura do deck
                  </div>
                  <ul className="space-y-1 text-[11px] text-zinc-300 list-disc pl-4">
                    {reading.summary.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1 text-[11px]">
                    <span className="text-zinc-500">Função</span>
                    <span className="text-zinc-500 text-right">Seu deck</span>
                    <span className="text-zinc-500 text-right">Média</span>
                    {reading.rows.map((r) => (
                      <React.Fragment key={r.id}>
                        <span className="text-zinc-300">{r.label}</span>
                        <span
                          className={`text-right font-semibold ${
                            r.status === 'low' ? 'text-rose-400' : r.status === 'high' ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {r.mine}
                        </span>
                        <span className="text-right text-zinc-400">{r.avg}</span>
                      </React.Fragment>
                    ))}
                  </div>
                  {reading.missing.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-zinc-300">
                        Populares com {cmdShort} que faltam no deck:
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {reading.missing.map((m) => {
                          const owned = Boolean(collection && getOwnedCount(m.card, collection) > 0);
                          return (
                            <div key={m.card.id} className="flex flex-col items-center gap-1 text-center">
                              <CardImage card={m.card} cardName={m.card.name} alt={m.card.name} className="w-full max-w-[96px] aspect-[63/88] rounded-md object-cover" />
                              <span className="text-[10px] text-zinc-300 leading-tight break-words">{m.card.name}</span>
                              <span className="text-[10px] text-zinc-500">
                                {m.inclusionPct}% dos decks{owned ? ' • você tem' : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() => addCard(m.card)}
                                className="flex items-center gap-1 px-2 py-0.5 rounded-md border border-white/[0.08] text-[10px] text-zinc-300 hover:text-white hover:bg-zinc-800"
                              >
                                <Plus className="w-3 h-3" /> Colocar
                              </button>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-zinc-500">Ao colocar uma carta, o corte tira outra no lugar.</p>
                    </div>
                  )}
                </div>
              )}

              {adds.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-zinc-300">Entrando no deck ({adds.length}):</div>
                  <div className="flex flex-wrap gap-1.5">
                    {adds.map((c) => (
                      <button
                        key={cardKey(c)}
                        type="button"
                        onClick={() => removeAdd(cardKey(c))}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 hover:bg-emerald-500/20"
                        title="Desfazer"
                      >
                        <Plus className="w-3 h-3" /> {c.name} <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-zinc-300">
                    Cortes sugeridos ({brawlTrim.cuts.reduce((s, c) => s + c.qty, 0)}):
                  </div>
                  {edhLoading && (
                    <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <Loader2 className="w-3 h-3 animate-spin" /> Consultando EDHREC...
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500">Segure (ou passe o mouse sobre) a imagem para ampliar.</p>
                {brawlTrim.cuts.length === 0 ? (
                  <p className="text-xs text-zinc-500">Nenhuma carta precisa sair.</p>
                ) : (
                  <div className="space-y-1.5">
                    {brawlTrim.cuts.map((item) => {
                      const cutCard = workDeck.cards.find((dc) => cardKey(dc.card) === item.key)?.card;
                      const alt = alternatives?.get(item.key);
                      return (
                      <div
                        key={item.key}
                        className="px-3 py-2 bg-zinc-900/60 border border-white/[0.06] rounded-xl text-xs"
                      >
                      <div className="flex items-center justify-between gap-3">
                        <CardImage
                          card={cutCard}
                          cardName={item.name}
                          alt={item.name}
                          className="w-16 h-[89px] rounded-md object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-zinc-200">
                            −{item.qty}× {item.name}
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-0.5 first-letter:uppercase">
                            {/* Um nó de texto por motivo, para o tradutor casar cada um com seu padrão. */}
                            {item.reason.split('; ').map((part, i) => (
                              <React.Fragment key={i}>
                                {i > 0 && '; '}
                                <span>{part}</span>
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                        {!item.forced && (
                          <button
                            type="button"
                            onClick={() => toggleLock(item.key)}
                            className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg border border-white/[0.08] text-[11px] text-zinc-300 hover:text-white hover:bg-zinc-800"
                            title="Travar: esta carta não sai, outra é cortada no lugar"
                            aria-label={`Manter ${item.name}`}
                          >
                            <Lock className="w-3 h-3" /> <span className="hidden sm:inline">Manter</span>
                          </button>
                        )}
                      </div>
                          {alt && (
                            <div className="mt-2 pt-2 border-t border-white/[0.06] flex items-center gap-2 text-[11px]">
                              <CardImage
                                card={alt.pool.card}
                                cardName={alt.pool.card.name}
                                alt={alt.pool.card.name}
                                className="w-9 h-[50px] rounded object-cover shrink-0"
                              />
                              <div className="min-w-0 flex-1 text-zinc-400">
                                No lugar: <span className="text-zinc-200">{alt.pool.card.name}</span>
                                {' '}({alt.role && <><span>{ROLE_LABEL[alt.role] || alt.role}</span>, </>}{alt.pool.inclusionPct}% dos decks de {cmdShort}
                                {alt.owned ? ', você tem' : ''})
                              </div>
                              <button
                                type="button"
                                onClick={() => addCard(alt.pool.card)}
                                className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg border border-white/[0.08] text-[11px] text-zinc-300 hover:text-white hover:bg-zinc-800"
                                title="Colocar esta carta no deck (o corte tira outra no lugar)"
                                aria-label={`Colocar ${alt.pool.card.name}`}
                              >
                                <Repeat className="w-3 h-3" /> <span className="hidden sm:inline">Trocar</span>
                              </button>
                            </div>
                          )}
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {locks.size > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-zinc-300">Travadas ({locks.size}):</div>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(locks).map((key) => {
                      const dc = deck.cards.find((c) => cardKey(c.card) === key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleLock(key)}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 hover:bg-amber-500/20"
                          title="Destravar"
                        >
                          <Unlock className="w-3 h-3" /> {dc?.card.name ?? key}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'improve_deck' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/70 border border-white/[0.08] rounded-xl p-2.5">
                <span className="text-xs text-zinc-300 font-medium">Fonte das cartas:</span>
                <div className="flex items-center gap-1 bg-zinc-950 border border-white/[0.08] rounded-lg p-0.5 text-xs">
                  <button
                    type="button"
                    disabled={!collection}
                    onClick={() => setOwnedOnly(true)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors disabled:opacity-40 ${
                      ownedOnly
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Apenas cartas que eu tenho
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnedOnly(false)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                      !ownedOnly
                        ? 'bg-accent-500/20 text-accent-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Todas as cartas
                  </button>
                </div>
              </div>

              {isLoading && suggestions.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
                  <Loader2 className="w-6 h-6 animate-spin text-accent-400" />
                  <span>Analisando sinergias e buscando substituições...</span>
                </div>
              ) : error ? (
                <div className="py-8 text-center text-xs text-rose-400">{error}</div>
              ) : suggestions.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  Nenhuma substituição melhor encontrada com o filtro atual. Tente alternar para &quot;Todas as cartas&quot;.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {suggestions.map((item, idx) => (
                    <div
                      key={item.original.card.id}
                      onClick={() => toggleSuggestion(idx)}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        item.selected
                          ? 'bg-accent-500/10 border-accent-500/40'
                          : 'bg-zinc-900/50 border-white/[0.06] opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`self-start sm:self-center w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                            item.selected
                              ? 'bg-accent-600 border-accent-500 text-white'
                              : 'border-zinc-600 bg-zinc-950'
                          }`}
                        >
                          {item.selected && <Check className="w-3.5 h-3.5" />}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0 sm:flex-1">
                          <CardImage
                            card={item.original.card}
                            alt={item.original.card.name}
                            className="w-14 h-[78px] rounded-md object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] text-zinc-400">Sai:</div>
                            <div className="text-xs font-semibold text-zinc-200 break-words">
                              {item.original.count}x {item.original.card.name}
                            </div>
                          </div>
                        </div>

                        <ArrowRight className="w-4 h-4 text-zinc-500 shrink-0 rotate-90 sm:rotate-0 ml-5 sm:ml-0" />

                        <div className="flex items-center gap-2 min-w-0 sm:flex-1">
                          <CardImage
                            card={item.replacement.card}
                            alt={item.replacement.card.name}
                            className="w-14 h-[78px] rounded-md object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] text-emerald-400">Entra:</div>
                            <div className="text-xs font-semibold text-white break-words">
                              {item.original.count}x {item.replacement.card.name}
                            </div>
                            <div className="text-[11px] text-zinc-400 break-words">
                              {item.replacement.reason}
                            </div>
                          </div>
                        </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex items-center justify-center gap-2 py-2 text-[11px] text-zinc-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-400" />
                      <span>Buscando mais substituições...</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-white/[0.08] bg-zinc-950/50">
          <button
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancelar
          </button>
          {mode === 'trim_brawl' ? (
            <button
              onClick={handleApplyBrawlTrim}
              disabled={!trimReady || !brawlTrim}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-accent-400 hover:bg-accent-300 disabled:opacity-40 text-zinc-950 flex items-center gap-1.5 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {applyTarget === 'draft' ? 'Aplicar ao rascunho' : 'Aplicar e Salvar'} ({brawlTrim?.target ?? 100} cartas)
              </span>
            </button>
          ) : (
            <button
              onClick={handleApplyUpgrades}
              disabled={isLoading || suggestions.filter((s) => s.selected).length === 0}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-accent-400 hover:bg-accent-300 disabled:opacity-40 text-zinc-950 flex items-center gap-1.5 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{applyTarget === 'draft' ? 'Aplicar trocas ao rascunho' : 'Salvar Deck Otimizado'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
