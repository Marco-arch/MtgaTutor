import React from 'react';
import type { Card } from '../types';
import { ManaSymbols, ManaText } from './ManaSymbols';
import { hideCardHoverPreview } from './CardHoverPreview';
import { CardImage } from './CardImage';
import { getCardByName } from '../services/scryfall';
import { getOfflineCardByArenaId, getOfflineCardByName } from '../services/offlineDb';
import { isCardFavorite, toggleFavoriteCard } from '../services/favoritesStorage';
import { getOwnedCount, getPlayerCollection } from '../services/collectionStorage';
import { useDeckBuilder, getCardCountInDeck } from '../services/deckBuilderStore';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import {
  fetchCardSynergies,
  isDigitalOnlyCard,
  type CardSynergySection,
  type SynergyCardItem,
} from '../services/synergyService';
import { fetchCardCombos, type SpellbookCombo } from '../services/commanderSpellbook';
import {
  fetchRelatedCardsForCard,
  fetchCardByScryfallId,
  type RelatedCardItem,
} from '../services/relatedCards';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { OwnershipBadge } from './OwnershipBadge';
import { findLorePlaneswalkerByCardName } from '../data/loreData';
import {
  X,
  ExternalLink,
  Copy,
  Check,
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  ArrowLeft,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Heart,
  Zap,
  Scale,
  Compass,
  BookOpen,
  EyeOff,
  Hammer,
} from 'lucide-react';
import {
  FORGE_DECK_SIZE,
  FORGE_DRAFT_EVENT,
  addCardToStoredDraft,
  basicColorOf,
  draftHas,
  draftTotal,
  loadForgeDraft,
  removeCardFromStoredDraft,
} from '../services/deckForge';
import { poolKey } from '../services/collectionCardPool';
import { scryfallFetch } from '../services/scryfallClient';
import { getHiddenCardInfo } from '../services/hiddenCardInfo';

const COLOR_NAMES_PT: Record<string, string> = {
  W: 'Branco',
  U: 'Azul',
  B: 'Preto',
  R: 'Vermelho',
  G: 'Verde',
};

/** "Especialização · Vermelho": a cor que a versão especializada acrescenta à carta base. */
function specializeLabel(base: Card, version?: Card): string {
  const baseIds = new Set(base.color_identity || []);
  let added = (version?.color_identity || []).filter((c) => !baseIds.has(c));
  // Especializar na própria cor da carta base não acrescenta cor nova.
  if (version && added.length === 0 && baseIds.size === 1) added = [...baseIds];
  return added.length === 1 && COLOR_NAMES_PT[added[0]]
    ? `Especialização · ${COLOR_NAMES_PT[added[0]]}`
    : 'Especialização';
}

const SYNERGY_OWNED_ONLY_KEY = 'mtgatutor_synergy_owned_only';

interface CardDetailModalProps {
  card: Card | null;
  onClose: () => void;
  arenaOnly?: boolean;
  onAddCard?: (card: Card) => void;
  onRemoveCard?: (card: Card) => void;
  countInDeck?: number;
  onPrevCard?: () => void;
  onNextCard?: () => void;
  cardIndex?: number;
  totalCards?: number;
  onFindSubstitutions?: (card: Card) => void;
  onOpenCommanderHub?: (commanderName: string) => void;
  onOpenLore?: (planeswalkerId: string) => void;
  /** Aberto de dentro da Forja (ela já tem os próprios botões de adicionar/remover). */
  inForge?: boolean;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card: initialCard,
  onClose,
  arenaOnly = true,
  onAddCard,
  onRemoveCard,
  countInDeck = 0,
  onPrevCard,
  onNextCard,
  cardIndex,
  totalCards,
  onFindSubstitutions,
  onOpenCommanderHub,
  onOpenLore,
  inForge = false,
}) => {
  const [history, setHistory] = React.useState<Card[]>([]);
  const [currentCard, setCurrentCard] = React.useState<Card | null>(initialCard);
  const [copied, setCopied] = React.useState(false);
  const [faceIdx, setFaceIdx] = React.useState<0 | 1>(0);
  const [isZoomed, setIsZoomed] = React.useState(false);
  const [isFav, setIsFav] = React.useState(() => (initialCard ? isCardFavorite(initialCard.name) : false));
  const builder = useDeckBuilder();
  const [forgeDraft, setForgeDraft] = React.useState(() => loadForgeDraft());
  const [forgeMsg, setForgeMsg] = React.useState<{ ok: boolean; text: string; card: string } | null>(null);
  React.useEffect(() => {
    const reload = () => setForgeDraft(loadForgeDraft());
    window.addEventListener(FORGE_DRAFT_EVENT, reload);
    return () => window.removeEventListener(FORGE_DRAFT_EVENT, reload);
  }, []);

  const [detailTab, setDetailTab] = React.useState<'synergies' | 'combos' | 'rulings'>('synergies');
  const [cardCombos, setCardCombos] = React.useState<SpellbookCombo[]>([]);
  const [isLoadingCombos, setIsLoadingCombos] = React.useState(false);
  const [rulings, setRulings] = React.useState<{ published_at: string; comment: string }[]>([]);
  const [isLoadingRulings, setIsLoadingRulings] = React.useState(false);

  useModalScrollLock(Boolean(currentCard));

  React.useEffect(() => {
    if (!currentCard) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      if (isZoomed) {
        setIsZoomed(false);
      } else if (history.length > 0) {
        const prevCard = history[history.length - 1];
        setHistory(prev => prev.slice(0, -1));
        setCurrentCard(prevCard);
      } else {
        onClose();
      }
    };
    window.addEventListener('app:backButton', handleBack);
    return () => window.removeEventListener('app:backButton', handleBack);
  }, [currentCard, isZoomed, history, onClose]);

  React.useEffect(() => {
    setIsFav(currentCard ? isCardFavorite(currentCard.name) : false);
    setIsZoomed(false);
    setDetailTab('synergies');
    setCardCombos([]);
    setRulings([]);
  }, [currentCard]);

  const [synergySections, setSynergySections] = React.useState<CardSynergySection[]>([]);
  const [activeSectionIdx, setActiveSectionIdx] = React.useState(0);
  const [isLoadingSynergy, setIsLoadingSynergy] = React.useState(false);
  // Sinergias: por padrão só cartas da coleção; a preferência fica salva.
  const [synergyOwnedOnly, setSynergyOwnedOnly] = React.useState(
    () => localStorage.getItem(SYNERGY_OWNED_ONLY_KEY) !== '0'
  );
  const toggleSynergyOwnedOnly = () =>
    setSynergyOwnedOnly((v) => {
      localStorage.setItem(SYNERGY_OWNED_ONLY_KEY, v ? '0' : '1');
      return !v;
    });
  const [loadingSynergyCardName, setLoadingSynergyCardName] = React.useState<string | null>(null);
  const [relatedCards, setRelatedCards] = React.useState<RelatedCardItem[]>([]);
  const [isLoadingRelated, setIsLoadingRelated] = React.useState(false);

  React.useEffect(() => {
    setCurrentCard(initialCard);
    setHistory([]);
    setFaceIdx(0);
    if (!initialCard) return;
    // Dupla face sem imagem por face (ex.: vindo da coleção/Moxfield) não consegue virar: busca a versão completa.
    const missingFaces = (c: Card | null) =>
      Boolean(c && c.name.includes(' // ') && !(c.card_faces?.[0]?.image_uris && c.card_faces?.[1]?.image_uris));
    const needsEnrich =
      !initialCard.oracle_text || !initialCard.legalities || !initialCard.type_line || missingFaces(initialCard);
    if (!needsEnrich) return;
    let cancelled = false;
    (async () => {
      const offline =
        (initialCard.arena_id ? await getOfflineCardByArenaId(Number(initialCard.arena_id)) : null) ||
        (await getOfflineCardByName(initialCard.name));
      if (!cancelled && offline && !missingFaces(offline)) {
        setCurrentCard((prev) => (prev ? { ...offline, arena_id: prev.arena_id ?? offline.arena_id } : offline));
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const remote = await getCardByName(initialCard.name).catch(() => null);
      if (!cancelled && remote) {
        setCurrentCard((prev) => (prev ? { ...remote, arena_id: prev.arena_id ?? remote.arena_id } : remote));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialCard]);

  React.useEffect(() => {
    setFaceIdx(0);
    if (!currentCard) return;
    let cancelled = false;
    setIsLoadingSynergy(true);
    setSynergySections([]);
    setActiveSectionIdx(0);

    const typeLine = (currentCard.type_line || '').toLowerCase();
    const isCommanderCandidate =
      typeLine.includes('legendary') &&
      (typeLine.includes('creature') || typeLine.includes('planeswalker'));

    if (isDigitalOnlyCard(currentCard)) {
      setIsLoadingSynergy(false);
      return;
    }

    fetchCardSynergies(currentCard.name, isCommanderCandidate, { arenaOnly })
      .then(sections => {
        if (!cancelled) {
          setSynergySections(sections);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSynergy(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentCard?.name, arenaOnly]);

  React.useEffect(() => {
    if (!currentCard) {
      setRelatedCards([]);
      return;
    }
    let cancelled = false;
    setIsLoadingRelated(true);
    fetchRelatedCardsForCard(currentCard)
      .then((items) => {
        if (!cancelled) setRelatedCards(items);
      })
      .catch(() => {
        if (!cancelled) setRelatedCards([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRelated(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentCard]);

  React.useEffect(() => {
    if (detailTab !== 'combos' || !currentCard) return;
    let cancelled = false;
    setIsLoadingCombos(true);
    const col = getPlayerCollection();
    fetchCardCombos(currentCard.name, col, 'brawl', arenaOnly)
      .then(res => {
        if (!cancelled) setCardCombos(res);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCombos(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detailTab, currentCard?.name, arenaOnly]);

  React.useEffect(() => {
    if (detailTab !== 'rulings' || !currentCard) return;
    let cancelled = false;
    setIsLoadingRulings(true);
    (async () => {
      try {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        let cardId = uuidRegex.test(currentCard.id || '') ? currentCard.id : '';
        if (!cardId) {
          const resolved = await getCardByName(currentCard.name);
          if (resolved && uuidRegex.test(resolved.id || '')) cardId = resolved.id;
        }
        if (!cardId) return [];
        const res = await scryfallFetch(`https://api.scryfall.com/cards/${cardId}/rulings`, {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json.data) ? json.data : [];
      } catch {
        return [];
      }
    })()
      .then(list => {
        if (!cancelled) setRulings(list);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRulings(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detailTab, currentCard]);

  // Preload back face image immediately for transform/DFC cards to eliminate flip delay
  React.useEffect(() => {
    if (currentCard) hideCardHoverPreview();
    const f = currentCard?.card_faces;
    if (!currentCard || !f || f.length < 2) return;
    const isSplit =
      ((currentCard as any).layout || '').toLowerCase() === 'split' ||
      (currentCard.type_line || '').toLowerCase().includes('room');
    if (isSplit || !f[0]?.image_uris || !f[1]?.image_uris) return;
    const backUrl = f[1].image_uris.large || f[1].image_uris.normal || f[1].image_uris.small;
    if (!backUrl) return;
    const preload = new Image();
    preload.src = backUrl;
  }, [currentCard]);

  if (!currentCard) return null;

  const handleCopyName = () => {
    navigator.clipboard.writeText(currentCard.name);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInspectSynergyCard = async (item: SynergyCardItem) => {
    setLoadingSynergyCardName(item.name);
    try {
      const resolved = await getCardByName(item.name);
      if (resolved) {
        setHistory(prev => [...prev, currentCard]);
        setCurrentCard(resolved);
      }
    } finally {
      setLoadingSynergyCardName(null);
    }
  };

  const handleBackHistory = () => {
    if (history.length === 0) return;
    const prevCard = history[history.length - 1];
    setHistory(prev => prev.slice(0, -1));
    setCurrentCard(prevCard);
  };

  const faces = currentCard.card_faces;
  const isSplitOrRoom =
    ((currentCard as any).layout || '').toLowerCase() === 'split' ||
    (currentCard.type_line || '').toLowerCase().includes('room');
  const hasTwoFaces = Boolean(
    !isSplitOrRoom && faces && faces.length >= 2 && faces[0]?.image_uris && faces[1]?.image_uris
  );
  const activeFace = hasTwoFaces ? faces![faceIdx] : null;
  const displayImg =
    activeFace?.image_uris?.large ||
    activeFace?.image_uris?.normal ||
    activeFace?.image_uris?.small ||
    currentCard.image_uris?.large ||
    currentCard.image_uris?.normal ||
    currentCard.image_uris?.small;
  const displayName = activeFace?.name || currentCard.name;
  const displayManaCost = activeFace?.mana_cost ?? currentCard.mana_cost;
  const displayTypeLine = activeFace?.type_line || currentCard.type_line;
  const displayOracle =
    isSplitOrRoom && faces && faces.length >= 2
      ? faces.map(f => `${f.name || ''}${f.mana_cost ? ` ${f.mana_cost}` : ''}\n${f.oracle_text || ''}`).join('\n\n//\n\n')
      : activeFace?.oracle_text ?? currentCard.oracle_text;

  const legalities = currentCard.legalities || {};
  const isOriginalCard = history.length === 0;
  const activeSection = synergySections[activeSectionIdx] || synergySections[0];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150 touch-none"
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto overscroll-contain touch-pan-y bg-surface border border-white/[0.1] rounded-2xl shadow-2xl p-4 sm:p-5 text-zinc-200 space-y-5"
        onClick={e => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          {history.length > 0 ? (
            <button
              onClick={handleBackHistory}
              className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar para {history[history.length - 1].name}</span>
            </button>
          ) : (onPrevCard || onNextCard) ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={onPrevCard}
                disabled={!onPrevCard}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-zinc-200 flex items-center gap-1 transition-colors"
                title="Carta anterior"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Anterior</span>
              </button>
              {typeof cardIndex === 'number' && typeof totalCards === 'number' && totalCards > 0 && (
                <span className="text-xs text-zinc-400 font-medium px-1.5">
                  {cardIndex + 1} / {totalCards}
                </span>
              )}
              <button
                onClick={onNextCard}
                disabled={!onNextCard}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-zinc-200 flex items-center gap-1 transition-colors"
                title="Próxima carta"
              >
                <span className="hidden sm:inline">Próxima</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {currentCard && (
              <button
                onClick={() => {
                  const res = toggleFavoriteCard(currentCard);
                  setIsFav(res.isFavorite);
                }}
                className={`p-1.5 rounded-full border transition-colors ${
                  isFav
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                    : 'bg-zinc-800/80 border-transparent text-zinc-400 hover:text-rose-300 hover:bg-zinc-700'
                }`}
                title={isFav ? 'Remover dos Favoritos' : 'Favoritar carta / comandante'}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
              </button>
            )}
            {onFindSubstitutions && currentCard && (
              <button
                onClick={() => onFindSubstitutions(currentCard)}
                className="px-2.5 py-1 rounded-lg bg-accent-600/20 hover:bg-accent-600/30 border border-accent-500/30 text-accent-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                title="Ver boas substituições para esta carta"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Substituições</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Card Details */}
        <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div
              onClick={() => setIsZoomed(true)}
              style={{
                transform: faceIdx === 1 ? 'perspective(900px) rotateY(360deg)' : 'perspective(900px) rotateY(0deg)',
                transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className={`${
                isSplitOrRoom ? 'w-64 sm:w-72 aspect-[7/5]' : 'w-48 sm:w-52 aspect-[5/7]'
              } rounded-xl overflow-hidden shadow-lg border border-white/[0.08] bg-zinc-950 flex items-center justify-center cursor-zoom-in active:scale-95`}
              title="Toque para ampliar"
            >
              <CardImage
                // No verso não passa o card: o CardImage priorizaria o cache da frente (arena_id/nome) sobre o src.
                card={hasTwoFaces && faceIdx === 1 ? undefined : currentCard}
                src={displayImg}
                alt={displayName}
                cardName={displayName}
                version="large"
                className={
                  isSplitOrRoom
                    ? 'w-[71.4%] h-[140%] rotate-90 object-cover select-none shrink-0'
                    : 'w-full h-full object-cover select-none'
                }
                loading="eager"
              />
            </div>
            {hasTwoFaces && (
              <button
                type="button"
                onClick={() => setFaceIdx(prev => (prev === 0 ? 1 : 0))}
                className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/[0.08] text-[11px] font-semibold text-zinc-200 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3 h-3 text-accent-400" />
                <span>Virar carta ({faceIdx === 0 ? 'Frente' : 'Verso'})</span>
              </button>
            )}
          </div>

          <div className="flex-1 w-full space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-white tracking-tight">{displayName}</h3>
                <ManaSymbols manaCost={displayManaCost} size="md" />
              </div>
              <p className="text-xs text-zinc-400 font-medium mt-0.5">{displayTypeLine}</p>
            </div>

            {displayOracle && (
              <div className="p-3 bg-black/40 border border-white/[0.06] rounded-xl text-xs leading-relaxed text-zinc-300 whitespace-pre-line font-serif">
                {displayOracle}
              </div>
            )}

            {(() => {
              const hidden = getHiddenCardInfo(currentCard);
              if (hidden.lists.length === 0 && hidden.mechanics.length === 0) return null;
              return (
                <div className="p-3 bg-violet-950/30 border border-violet-400/25 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-200">
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>O que a carta não mostra</span>
                  </div>
                  {hidden.lists.map((list) => (
                    <div key={list.title} className="space-y-1">
                      <p className="text-xs font-semibold text-violet-100">{list.title}</p>
                      {list.note && <p className="text-[11px] text-violet-300/80">{list.note}</p>}
                      <ol className="list-decimal pl-5 space-y-0.5 text-xs text-zinc-300 leading-relaxed">
                        {list.items.map((it) => (
                          <li key={it}>
                            <ManaText text={it} />
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                  {hidden.mechanics.map((m) => (
                    <div key={m.key} className="text-xs leading-relaxed">
                      <span className="font-semibold text-violet-100">{m.label}: </span>
                      <span className="text-zinc-300">
                        <ManaText text={m.description} />
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}

            {(currentCard.power || currentCard.loyalty) && (
              <div className="flex items-center gap-3 text-xs font-semibold text-zinc-300">
                {currentCard.power && (
                  <span className="px-2.5 py-1 bg-zinc-800 rounded-lg border border-white/[0.08]">
                    {currentCard.power}/{currentCard.toughness}
                  </span>
                )}
                {currentCard.loyalty && (
                  <span className="px-2.5 py-1 bg-accent-950/70 text-accent-300 rounded-lg border border-accent-800">
                    Lealdade: {currentCard.loyalty}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-zinc-400 pt-1 border-t border-white/[0.06]">
              <span>
                Coleção: <strong className="text-zinc-200">{currentCard.set}</strong>{' '}
                {currentCard.collector_number ? `#${currentCard.collector_number}` : ''}
              </span>
              <span className="capitalize px-2 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-800 text-zinc-300 border border-white/[0.08]">
                {currentCard.rarity}
              </span>
            </div>

            {(() => {
              const col = getPlayerCollection();
              if (!col) return null;
              const owned = getOwnedCount(currentCard, col);
              const r = (currentCard.rarity || 'common').toLowerCase();
              const wcAvail =
                r === 'mythic'
                  ? col.inventory.wcMythic
                  : r === 'rare'
                  ? col.inventory.wcRare
                  : r === 'uncommon'
                  ? col.inventory.wcUncommon
                  : col.inventory.wcCommon;
              const rLabel =
                r === 'mythic' ? 'Mítica' : r === 'rare' ? 'Rara' : r === 'uncommon' ? 'Incomum' : 'Comum';
              return (
                <div
                  className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    owned > 0
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : wcAvail > 0
                      ? 'bg-accent-500/10 border-accent-500/30 text-accent-200'
                      : 'bg-red-500/10 border-red-500/30 text-red-200'
                  }`}
                >
                  <span className="font-semibold">
                    {owned > 0
                      ? `Na sua coleção: ${owned}x`
                      : wcAvail > 0
                      ? `Falta na coleção — Você pode craftar (${wcAvail} coringa ${rLabel})`
                      : `Falta na coleção — Sem coringa ${rLabel} disponível`}
                  </span>
                  <MtgaRarityIcon rarity={r} className="w-3.5 h-4.5" />
                </div>
              );
            })()}

            {Object.keys(legalities).length > 0 && (
              <div className="pt-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 block mb-1.5">
                  Legalidade MTGA
                </span>
                <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                  {[
                    { name: 'Comp. Brawl', key: 'competitivebrawl' },
                    { name: 'Std Brawl', key: 'standardbrawl' },
                    { name: 'Brawl', key: 'brawl' },
                    { name: 'Standard', key: 'standard' },
                    { name: 'Historic', key: 'historic' },
                    { name: 'Explorer', key: 'pioneer' },
                    { name: 'Timeless', key: 'timeless' },
                    { name: 'Alchemy', key: 'alchemy' },
                  ].map(fmt => {
                    const status = legalities[fmt.key] || 'not_legal';
                    const isLegal = status === 'legal' || status === 'restricted';
                    return (
                      <div
                        key={fmt.key}
                        className={`px-1.5 py-1 rounded-md text-center border font-medium truncate ${
                          isLegal
                            ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800/50'
                            : 'bg-zinc-950/60 text-zinc-500 border-zinc-800/80'
                        }`}
                      >
                        {fmt.name}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              {isOriginalCard && onAddCard && (
                <button
                  onClick={() => onAddCard(currentCard)}
                  className="flex-1 py-2 px-3 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar ({countInDeck})</span>
                </button>
              )}

              {isOriginalCard && onRemoveCard && countInDeck > 0 && (
                <button
                  onClick={() => onRemoveCard(currentCard)}
                  className="py-2 px-3 bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-800/50 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={handleCopyName}
                className="py-2 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copiado' : 'Copiar'}</span>
              </button>

              <a
                href={`https://scryfall.com/search?q=${encodeURIComponent(`!"${currentCard.name}"`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Scryfall</span>
              </a>
            </div>

            {/* Deck em montagem na Forja: adicionar/remover de qualquer tela */}
            {!inForge && forgeDraft.commander && (() => {
              const cmd = forgeDraft.commander;
              const isCmd = poolKey(cmd.name) === poolKey(currentCard.name);
              const basic = basicColorOf(currentCard);
              const basicCount = basic ? forgeDraft.basics[basic] || 0 : 0;
              const inDraft = basic ? false : draftHas(forgeDraft, currentCard);
              const deckName = forgeDraft.name || cmd.name.split(' // ')[0];
              return (
                <div className="p-3 rounded-xl bg-sky-950/25 border border-sky-500/25 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                      <Hammer className="w-3.5 h-3.5" /> Forja
                    </span>
                    <span className="text-[11px] text-zinc-400 truncate">
                      {deckName} · {draftTotal(forgeDraft)}/{FORGE_DECK_SIZE}
                    </span>
                  </div>
                  {isCmd ? (
                    <p className="text-[11px] text-zinc-400">É o comandante do deck da Forja.</p>
                  ) : basic ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const res = addCardToStoredDraft(currentCard);
                          setForgeDraft(loadForgeDraft());
                          setForgeMsg({ ok: res.ok, text: res.message, card: currentCard.name });
                        }}
                        className="flex-1 py-2 px-3 bg-sky-500/90 hover:bg-sky-400 text-zinc-950 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Adicionar 1 ({basicCount} no deck)</span>
                      </button>
                      {basicCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            removeCardFromStoredDraft(currentCard);
                            setForgeDraft(loadForgeDraft());
                            setForgeMsg({ ok: true, text: 'Removido 1 do deck da Forja', card: currentCard.name });
                          }}
                          aria-label="Remover 1 do deck da Forja"
                          className="py-2 px-3 bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-800/50 rounded-lg text-xs font-semibold"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : inDraft ? (
                    <button
                      type="button"
                      onClick={() => {
                        removeCardFromStoredDraft(currentCard);
                        setForgeDraft(loadForgeDraft());
                        setForgeMsg({ ok: true, text: 'Removida do deck da Forja', card: currentCard.name });
                      }}
                      className="w-full py-2 px-3 bg-emerald-500/15 hover:bg-rose-500/15 text-emerald-200 hover:text-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Check className="w-4 h-4" />
                      <span>No deck da Forja — remover</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const res = addCardToStoredDraft(currentCard);
                        setForgeDraft(loadForgeDraft());
                        setForgeMsg({ ok: res.ok, text: res.message, card: currentCard.name });
                      }}
                      className="w-full py-2 px-3 bg-sky-500/90 hover:bg-sky-400 text-zinc-950 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Adicionar ao deck da Forja</span>
                    </button>
                  )}
                  {forgeMsg && forgeMsg.card === currentCard.name && (
                    <p className={`text-[11px] ${forgeMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{forgeMsg.text}</p>
                  )}
                </div>
              );
            })()}

            {/* Global Quick Deck Builder (available anywhere outside DeckView) */}
            {!onAddCard && (
              <div className="p-3 rounded-xl bg-accent-950/25 border border-accent-500/25 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-accent-300">
                    Montando Deck
                  </span>
                  <button
                    type="button"
                    onClick={() => builder.createDeck()}
                    className="px-2 py-0.5 rounded-md bg-accent-500/20 hover:bg-accent-500/35 border border-accent-400/40 text-[11px] font-semibold text-accent-200 transition-colors"
                  >
                    + Novo Deck
                  </button>
                </div>

                {builder.decks.length > 0 && (
                  <select
                    value={builder.activeDeck?.id || builder.decks[0]?.id || ''}
                    onChange={(e) => builder.setActiveDeckId(e.target.value || null)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/[0.1] text-xs text-white focus:outline-none focus:border-accent-400"
                  >
                    {builder.decks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.cards.reduce((s, c) => s + c.count, 0)} cartas)
                      </option>
                    ))}
                  </select>
                )}

                {(() => {
                  const targetDeck = builder.activeDeck || builder.decks[0] || null;
                  const countInTarget = getCardCountInDeck(targetDeck, currentCard.name);
                  const tl = (currentCard.type_line || '').toLowerCase();
                  const canBeCommander =
                    tl.includes('legendary') &&
                    (tl.includes('creature') || tl.includes('planeswalker') || tl.includes('vehicle'));

                  return (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          builder.addCard(currentCard, { deckId: targetDeck?.id })
                        }
                        className="flex-1 py-2 px-3 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>
                          {targetDeck
                            ? `Adicionar (${countInTarget}x)`
                            : 'Criar Deck e Adicionar'}
                        </span>
                      </button>

                      {countInTarget > 0 && targetDeck && (
                        <button
                          type="button"
                          onClick={() => builder.removeCard(currentCard, targetDeck.id)}
                          className="py-2 px-2.5 bg-red-950/60 hover:bg-red-900/70 text-red-300 border border-red-900/70 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors"
                          title="Remover 1 cópia do deck"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canBeCommander && (
                        <button
                          type="button"
                          onClick={() =>
                            builder.addCard(currentCard, {
                              deckId: targetDeck?.id,
                              asCommander: true,
                            })
                          }
                          className="py-2 px-2.5 bg-accent-500/20 hover:bg-accent-500/30 text-accent-200 border border-accent-400/40 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                          title="Definir como Comandante deste deck"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Comandante</span>
                        </button>
                      )}

                      {targetDeck && targetDeck.cards.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            builder.exportDeck(targetDeck);
                          }}
                          className="py-2 px-2.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                          title="Exportar deck para MTGA"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Exportar MTGA</span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {onOpenCommanderHub &&
                ((currentCard.type_line || '').toLowerCase().includes('legendary') &&
                  ((currentCard.type_line || '').toLowerCase().includes('creature') ||
                    (currentCard.oracle_text || '').toLowerCase().includes('can be your commander'))) && (
                  <button
                    onClick={() => onOpenCommanderHub(currentCard.name)}
                    className="py-2 px-3 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Hub EDHREC</span>
                  </button>
                )}
              {onOpenLore && (() => {
                const lorePw = findLorePlaneswalkerByCardName(currentCard.name);
                if (!lorePw) return null;
                return (
                  <button
                    type="button"
                    onClick={() => onOpenLore(lorePw.id)}
                    className="py-2 px-3 bg-accent-500/20 hover:bg-accent-500/30 border border-accent-400/40 text-accent-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Lore: {lorePw.name}</span>
                  </button>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Spellbook, Conjure & Related Cards */}
        {(isLoadingRelated || relatedCards.length > 0) && (
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-accent-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-accent-200">
                  Spellbook, Conjure & Cartas Mencionadas
                </h4>
                {relatedCards.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-accent-500/15 border border-accent-400/30 text-[11px] font-bold text-accent-300">
                    {relatedCards.length}
                  </span>
                )}
              </div>
              {isLoadingRelated && (
                <Loader2 className="w-3.5 h-3.5 text-accent-400 animate-spin" />
              )}
            </div>

            {relatedCards.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {relatedCards.map((rel) => {
                  const col = getPlayerCollection();
                  const owned = rel.card && col ? getOwnedCount(rel.card, col) : 0;
                  const catLabel =
                    rel.category === 'spellbook'
                      ? 'Spellbook'
                      : rel.category === 'conjure'
                        ? 'Conjure'
                        : rel.category === 'specialize'
                          ? specializeLabel(currentCard, rel.card)
                          : rel.category === 'dungeon'
                          ? 'Masmorra'
                          : rel.category === 'meld'
                          ? 'Meld'
                          : rel.category === 'token'
                            ? 'Token'
                            : 'Mencionada';
                  return (
                    <button
                      key={`${rel.category}-${rel.name}`}
                      type="button"
                      onClick={async () => {
                        if (rel.card) {
                          setHistory((prev) => [...prev, currentCard]);
                          setCurrentCard(rel.card);
                        } else if (rel.scryfallId) {
                          setLoadingSynergyCardName(rel.name);
                          const byId = await fetchCardByScryfallId(rel.scryfallId);
                          setLoadingSynergyCardName(null);
                          if (byId) {
                            setHistory((prev) => [...prev, currentCard]);
                            setCurrentCard(byId);
                          }
                        } else {
                          handleInspectSynergyCard({
                            id: rel.name,
                            slug: '',
                            name: rel.name,
                            imageUrl: '',
                            artCropUrl: '',
                            synergyPct: 0,
                            inclusionPct: 0,
                          });
                        }
                      }}
                      className="group text-left bg-zinc-900/80 hover:bg-zinc-800/90 border border-white/[0.08] hover:border-accent-400/40 rounded-xl overflow-hidden transition-all flex flex-col"
                    >
                      <div className="relative aspect-[5/7] w-full bg-zinc-950 overflow-hidden">
                        <CardImage
                          card={rel.card}
                          cardName={rel.name}
                          scryfallId={rel.scryfallId}
                          alt={rel.name}
                          version="normal"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                        />
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-accent-500/90 text-zinc-950 shadow">
                          {catLabel}
                        </span>
                        {col && rel.category !== 'token' && (
                          <OwnershipBadge
                            ownedCount={owned}
                            rarity={rel.card?.rarity || 'unknown'}
                            showMissing={true}
                            className="absolute top-1.5 right-1.5"
                          />
                        )}
                      </div>
                      <div className="p-2 w-full">
                        <p className="text-[11px] font-semibold text-zinc-100 truncate">
                          {rel.name}
                        </p>
                        {rel.typeLine && (
                          <p className="text-[11px] text-zinc-400 truncate">{rel.typeLine}</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Synergy, Combos & Official Rulings Expansion Tabs */}
        <div className="pt-4 border-t border-white/[0.08] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 bg-zinc-950/80 p-1 rounded-xl border border-white/[0.06] text-xs">
              <button
                type="button"
                onClick={() => setDetailTab('synergies')}
                className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-colors ${
                  detailTab === 'synergies'
                    ? 'bg-accent-400 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-accent-300" />
                <span>Sinergias (EDHREC)</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('combos')}
                className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-colors ${
                  detailTab === 'combos'
                    ? 'bg-accent-600/30 text-accent-100 border border-accent-500/40'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-accent-400" />
                <span>Combos</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('rulings')}
                className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-colors ${
                  detailTab === 'rulings'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Scale className="w-3.5 h-3.5 text-sky-400" />
                <span>Regras (Rulings)</span>
              </button>
            </div>
            <span className="text-[11px] text-zinc-500">
              {detailTab === 'synergies'
                ? arenaOnly ? 'EDHREC • Filtrado MTGA' : 'EDHREC • Geral'
                : detailTab === 'combos'
                  ? 'Commander Spellbook'
                  : 'Regras Oficiais Scryfall'}
            </span>
          </div>

          {detailTab === 'synergies' ? (
            isLoadingSynergy ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin text-accent-400" />
                <span>Buscando cartas com maior sinergia...</span>
              </div>
            ) : synergySections.length > 0 ? (
              <div className="space-y-3">
                {synergySections.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {synergySections.map((sec, idx) => (
                      <button
                        key={sec.title}
                        onClick={() => setActiveSectionIdx(idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors ${
                          activeSectionIdx === idx
                            ? 'bg-accent-400 text-zinc-950 font-semibold'
                            : 'bg-zinc-900 border border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {sec.title}
                      </button>
                    ))}
                  </div>
                )}

                {activeSection?.description && (
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    {activeSection.description}
                  </p>
                )}

                {activeSection && (() => {
                  const col = getPlayerCollection();
                  const withOwned = activeSection.cards.map(item => ({
                    item,
                    ownedQty: col ? getOwnedCount({ name: item.name } as Card, col) : 0,
                  }));
                  const filterOwned = Boolean(col) && synergyOwnedOnly;
                  const shown = filterOwned ? withOwned.filter(x => x.ownedQty > 0) : withOwned;
                  const hiddenCount = withOwned.length - shown.length;
                  return (
                    <>
                    {col && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                        <span>
                          {filterOwned
                            ? `${shown.length} da sua coleção${hiddenCount ? ` · ${hiddenCount} que você não tem ocultas` : ''}`
                            : `${withOwned.length} cartas · ${withOwned.length - withOwned.filter(x => x.ownedQty > 0).length} você não tem`}
                        </span>
                        <button
                          type="button"
                          onClick={toggleSynergyOwnedOnly}
                          aria-pressed={!synergyOwnedOnly}
                          className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
                            synergyOwnedOnly
                              ? 'border-white/[0.08] text-zinc-300 hover:text-zinc-100'
                              : 'bg-accent-500/15 border-accent-400/50 text-accent-200'
                          }`}
                        >
                          {synergyOwnedOnly ? 'Mostrar todas' : 'Só da minha coleção'}
                        </button>
                      </div>
                    )}
                    {shown.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-2">
                        Nenhuma carta desta lista na sua coleção. Toque em "Mostrar todas" para ver as que você não tem.
                      </p>
                    ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {shown.map(({ item, ownedQty }) => {
                        return (
                          <button
                            key={item.id + item.name}
                            onClick={() => handleInspectSynergyCard(item)}
                            disabled={loadingSynergyCardName === item.name}
                            className="rounded-xl bg-zinc-900/70 hover:bg-zinc-800 border border-white/[0.07] hover:border-accent-500/50 overflow-hidden flex flex-col text-left transition-all group"
                          >
                            <div className="w-full aspect-[5/7] bg-zinc-950 relative overflow-hidden">
                              <CardImage
                                src={item.imageUrl}
                                alt={item.name}
                                cardName={item.name}
                                scryfallId={item.id}
                                version="normal"
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                              />
                              {ownedQty > 0 ? (
                                <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[11px] font-bold shadow">
                                  {ownedQty}× posse
                                </div>
                              ) : col ? (
                                <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-rose-600/90 text-white text-[11px] font-bold shadow">
                                  Não tenho
                                </div>
                              ) : null}
                              {loadingSynergyCardName === item.name && (
                                <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                                  <Loader2 className="w-5 h-5 text-accent-400 animate-spin" />
                                </div>
                              )}
                            </div>
                            <div className="p-2 w-full space-y-1">
                              <span className="text-xs font-semibold text-zinc-100 group-hover:text-accent-300 line-clamp-1 block">
                                {item.name}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                {item.synergyPct !== undefined && item.synergyPct > 0 && (
                                  <span className="px-1.5 py-0.5 bg-accent-500/15 text-accent-300 border border-accent-500/25 rounded font-semibold">
                                    +{item.synergyPct}% sinergia
                                  </span>
                                )}
                                {item.inclusionPct !== undefined && (
                                  <span className="text-zinc-400">
                                    em {item.inclusionPct}% dos decks
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    )}
                    </>
                  );
                })()}
              </div>
            ) : (
              <p className="text-xs text-zinc-500 py-2">
                {currentCard && isDigitalOnlyCard(currentCard)
                  ? 'Carta só do digital (Arena/Alchemy): o EDHREC cobre apenas Commander de papel, então não há estatísticas de sinergia para ela.'
                  : 'Nenhuma sinergia estatística encontrada para esta carta.'}
              </p>
            )
          ) : detailTab === 'combos' ? (
            isLoadingCombos ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin text-accent-400" />
                <span>Buscando combos no Commander Spellbook...</span>
              </div>
            ) : cardCombos.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">
                Nenhum combo catalogado com esta carta{arenaOnly ? ' para o MTG Arena' : ''}.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {cardCombos.map(combo => (
                  <div key={combo.id} className="p-3 rounded-xl bg-zinc-950/75 border border-white/[0.07] space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {combo.cards.map(piece => (
                        <span
                          key={piece.name}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            piece.ownedCount > 0
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                              : 'bg-zinc-900 border-white/[0.08] text-zinc-300'
                          }`}
                          title={piece.ownedCount > 0 ? `Você possui ${piece.ownedCount}×` : 'Não possuída'}
                        >
                          {piece.name}{piece.ownedCount > 0 ? ` (${piece.ownedCount}×)` : ''}
                        </span>
                      ))}
                    </div>
                    {combo.produces.length > 0 && (
                      <div className="text-[11px] text-accent-300 font-medium">
                        Resultado: {combo.produces.join(' • ')}
                      </div>
                    )}
                    {combo.steps && (
                      <p className="text-[11px] text-zinc-400 leading-relaxed whitespace-pre-line">
                        {combo.steps}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : isLoadingRulings ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              <span>Carregando regras oficiais no Scryfall...</span>
            </div>
          ) : rulings.length === 0 ? (
            <p className="text-xs text-zinc-500 py-2">
              Nenhuma nota oficial adicional de regras registrada para esta carta.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {rulings.map((r, i) => (
                <div key={i} className="p-2.5 rounded-xl bg-zinc-950/75 border border-white/[0.06] space-y-1">
                  <div className="text-[11px] font-semibold text-sky-400">{r.published_at}</div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Zoom Lightbox */}
      {isZoomed && (
        <div
          onClick={e => {
            e.stopPropagation();
            setIsZoomed(false);
          }}
          className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in duration-150"
        >
          <div className="w-full max-w-sm aspect-[5/7] rounded-2xl overflow-hidden shadow-2xl border border-white/10">
            <CardImage
              card={hasTwoFaces && faceIdx === 1 ? undefined : currentCard}
              src={displayImg}
              alt={displayName}
              cardName={displayName}
              version="large"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
