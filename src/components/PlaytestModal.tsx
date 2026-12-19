import React from 'react';
import type { Card, Deck } from '../types';
import {
  X,
  RefreshCw,
  PlusCircle,
  ShieldCheck,
  Dice6,
  SkipForward,
  Eye,
  Shuffle,
  Skull,
  Sparkles,
  Crown,
  ArrowDownToLine,
} from 'lucide-react';
import { ManaSymbols } from './ManaSymbols';
import { CardImage } from './CardImage';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import {
  adjustCounters,
  applyMulligan,
  castCommander,
  drawCard,
  getAvailableMana,
  hasBackFaceLand,
  initPlaytest,
  isFrontFaceLand,
  moveCardZone,
  nextTurn,
  peekTopForScry,
  playCardFromHand,
  resolveScry,
  returnCardToBottom,
  shuffleLibrary,
  toggleTap,
  type PlaytestCardInstance,
  type PlaytestState,
} from '../services/playtestEngine';

interface PlaytestModalProps {
  deck: Deck;
  onClose: () => void;
  onSelectCard: (card: Card) => void;
}

export const PlaytestModal: React.FC<PlaytestModalProps> = ({ deck, onClose, onSelectCard }) => {
  useModalScrollLock(true);
  const [isBo1Smoother, setIsBo1Smoother] = React.useState(true);
  const [state, setState] = React.useState<PlaytestState>(() => initPlaytest(deck, true));
  const [drawerZone, setDrawerZone] = React.useState<'graveyard' | 'exile' | null>(null);
  const [selectedPermUid, setSelectedPermUid] = React.useState<string | null>(null);

  React.useEffect(() => {
    setState(initPlaytest(deck, isBo1Smoother));
    setDrawerZone(null);
    setSelectedPermUid(null);
  }, [deck, isBo1Smoother]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const availableMana = getAvailableMana(state);
  const totalLands = state.battlefieldLands.length;

  const handleRestart = () => {
    setState(initPlaytest(deck, isBo1Smoother));
    setDrawerZone(null);
    setSelectedPermUid(null);
  };

  const handleMulligan = () => {
    setState((prev) => applyMulligan(deck, prev));
    setDrawerZone(null);
    setSelectedPermUid(null);
  };

  const handleCardInHandClick = (inst: PlaytestCardInstance) => {
    if (state.bottomPending > 0) {
      setState((prev) => returnCardToBottom(prev, inst.uid));
      return;
    }
    setState((prev) => playCardFromHand(prev, inst.uid));
  };

  const drawerCards = drawerZone === 'graveyard' ? state.graveyard : state.exile;

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-xs animate-in fade-in duration-150 touch-none">
      <div
        className="relative w-full max-w-6xl max-h-[95vh] flex flex-col bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-neutral-200 overscroll-contain touch-pan-y"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-neutral-950/90 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Dice6 className="w-5 h-5 text-accent-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
                Playtest Turno a Turno (Goldfish)
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-accent-600/20 border border-accent-500/40 text-accent-300 text-[11px] font-bold">
                Turno {state.turn}
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
              <strong className="text-neutral-200">{deck.name}</strong> • Terrenos no deck:{' '}
              {(state.deckLandRatio * 100).toFixed(1)}% • Grimório: {state.library.length} cartas
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 rounded-xl p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setIsBo1Smoother(true)}
                className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 transition-all ${
                  isBo1Smoother
                    ? 'bg-accent-400 text-zinc-950'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                Bo1
              </button>
              <button
                type="button"
                onClick={() => setIsBo1Smoother(false)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                  !isBo1Smoother
                    ? 'bg-accent-400 text-zinc-950'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Bo3
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-neutral-800/80 text-neutral-400 hover:text-white hover:bg-neutral-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Turn Controls & Resource Bar */}
        <div className="px-3 sm:px-4 py-2.5 bg-neutral-950/50 border-b border-neutral-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setState((prev) => nextTurn(prev))}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Próximo Turno
            </button>
            <button
              type="button"
              onClick={() => setState((prev) => drawCard(prev, 1))}
              disabled={state.library.length === 0}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-neutral-200 rounded-lg text-xs font-semibold border border-neutral-700 transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Comprar
            </button>
            <button
              type="button"
              onClick={() => setState((prev) => peekTopForScry(prev))}
              disabled={state.library.length === 0 || Boolean(state.scryCard)}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-sky-300 rounded-lg text-xs font-semibold border border-neutral-700 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Vidência 1
            </button>
            <button
              type="button"
              onClick={() => setState((prev) => shuffleLibrary(prev))}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs font-semibold border border-neutral-700 transition-colors"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Embaralhar
            </button>
            <button
              type="button"
              onClick={handleMulligan}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-accent-950/60 hover:bg-accent-900/60 text-accent-300 rounded-lg text-xs font-semibold border border-accent-800/60 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Mulligan
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="px-2.5 py-1.5 bg-accent-600/80 hover:bg-accent-400 text-zinc-950 rounded-lg text-xs font-semibold transition-colors"
            >
              Nova Partida
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-700/50 text-emerald-300 font-semibold">
              Mana Livre: {availableMana}/{totalLands}
            </span>
            <span
              className={`px-2 py-1 rounded-lg border font-semibold ${
                state.landDropsRemaining > 0
                  ? 'bg-teal-950/50 border-teal-700/50 text-teal-300'
                  : 'bg-neutral-800/80 border-neutral-700 text-neutral-400'
              }`}
            >
              Land Drop: {state.landDropsRemaining > 0 ? 'Disponível' : 'Usado'}
            </span>
            <button
              type="button"
              onClick={() => setDrawerZone((z) => (z === 'graveyard' ? null : 'graveyard'))}
              className={`px-2 py-1 rounded-lg border font-semibold flex items-center gap-1 transition-colors ${
                drawerZone === 'graveyard'
                  ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                  : 'bg-neutral-800/80 border-neutral-700 text-neutral-300 hover:border-neutral-500'
              }`}
            >
              <Skull className="w-3 h-3" />
              Cemitério ({state.graveyard.length})
            </button>
            <button
              type="button"
              onClick={() => setDrawerZone((z) => (z === 'exile' ? null : 'exile'))}
              className={`px-2 py-1 rounded-lg border font-semibold flex items-center gap-1 transition-colors ${
                drawerZone === 'exile'
                  ? 'bg-accent-950/80 border-accent-500 text-accent-200'
                  : 'bg-neutral-800/80 border-neutral-700 text-neutral-300 hover:border-neutral-500'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              Exílio ({state.exile.length})
            </button>
          </div>
        </div>

        {/* Mulligan bottom prompt */}
        {state.bottomPending > 0 && (
          <div className="px-4 py-2 bg-accent-950/60 border-b border-accent-700/50 flex items-center justify-between gap-2 text-xs text-accent-200">
            <span className="flex items-center gap-2 font-medium">
              <ArrowDownToLine className="w-4 h-4 text-accent-400 shrink-0" />
              London Mulligan: toque em <strong>{state.bottomPending}</strong> carta(s) da sua mão para devolver ao fundo do grimório.
            </span>
          </div>
        )}

        {/* Scry 1 Prompt */}
        {state.scryCard && (
          <div className="px-4 py-3 bg-sky-950/50 border-b border-sky-700/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 aspect-[5/7] rounded-md overflow-hidden border border-sky-500/50 shrink-0">
                <CardImage
                  card={state.scryCard.card}
                  src={state.scryCard.card.image_uris?.small || state.scryCard.card.image_uris?.normal}
                  alt={state.scryCard.card.name}
                  version="small"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-sky-200">
                  Vidência 1 (Scry): {state.scryCard.card.name}
                </p>
                <p className="text-[11px] text-sky-300/80">
                  Escolha se deseja manter esta carta no topo ou enviá-la para o fundo do grimório.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectCard(state.scryCard!.card)}
                className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold"
              >
                Ver
              </button>
              <button
                type="button"
                onClick={() => setState((prev) => resolveScry(prev, false))}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
              >
                Manter no Topo
              </button>
              <button
                type="button"
                onClick={() => setState((prev) => resolveScry(prev, true))}
                className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-sky-500/40 text-sky-200 text-xs font-bold"
              >
                Enviar ao Fundo
              </button>
            </div>
          </div>
        )}

        {/* Main Interactive Table */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {/* Graveyard / Exile Drawer */}
          {drawerZone && (
            <div className="p-3 rounded-xl bg-neutral-950/90 border border-neutral-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                  {drawerZone === 'graveyard' ? 'Cemitério' : 'Exílio'} ({drawerCards.length})
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerZone(null)}
                  className="text-xs text-neutral-400 hover:text-white"
                >
                  Fechar
                </button>
              </div>
              {drawerCards.length === 0 ? (
                <p className="text-xs text-neutral-500">Nenhuma carta nesta zona.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                  {drawerCards.map((inst) => (
                    <div
                      key={inst.uid}
                      className="rounded-lg bg-neutral-900 border border-neutral-800 p-1.5 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-white truncate flex-1">
                          {inst.card.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectCard(inst.card)}
                          className="text-[11px] text-accent-300 hover:underline shrink-0"
                        >
                          Ver
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setState((prev) => moveCardZone(prev, inst.uid, 'hand'))
                          }
                          className="px-1.5 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-[11px] text-neutral-200"
                        >
                          Mão
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setState((prev) =>
                              moveCardZone(
                                prev,
                                inst.uid,
                                isFrontFaceLand(inst.card)
                                  ? 'battlefieldLands'
                                  : 'battlefieldPermanents'
                              )
                            )
                          }
                          className="px-1.5 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900 text-[11px] text-emerald-300"
                        >
                          Campo
                        </button>
                        {inst.isCommander && (
                          <button
                            type="button"
                            onClick={() =>
                              setState((prev) => moveCardZone(prev, inst.uid, 'commandZone'))
                            }
                            className="px-1.5 py-0.5 rounded bg-accent-950/70 hover:bg-accent-900 text-[11px] text-accent-300"
                          >
                            Cmd
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Command Zone + Battlefield Permanents */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {state.commandZone.length > 0 && (
              <div className="lg:col-span-3 p-3 rounded-xl bg-accent-950/20 border border-accent-700/30 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-300">
                  <span className="flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5" />
                    Zona de Comando
                  </span>
                  <span>Taxa +{state.commanderTax}</span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                  {state.commandZone.map((inst) => (
                    <div
                      key={inst.uid}
                      className="flex items-center gap-2.5 p-2 rounded-lg bg-neutral-950/80 border border-accent-700/40"
                    >
                      <div
                        className="w-12 aspect-[5/7] rounded overflow-hidden shrink-0 cursor-pointer"
                        onClick={() => onSelectCard(inst.card)}
                      >
                        <CardImage
                          card={inst.card}
                          src={inst.card.image_uris?.small || inst.card.image_uris?.normal}
                          alt={inst.card.name}
                          version="small"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-bold text-white truncate">{inst.card.name}</p>
                        <p className="text-[11px] text-accent-300/90">
                          Custo total: {(inst.card.cmc || 0) + state.commanderTax}
                        </p>
                        <button
                          type="button"
                          onClick={() => setState((prev) => castCommander(prev, inst.uid))}
                          className="w-full py-1 rounded bg-accent-400 hover:bg-accent-300 text-zinc-950 text-[11px] font-bold transition-colors"
                        >
                          Conjurar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`${
                state.commandZone.length > 0 ? 'lg:col-span-9' : 'lg:col-span-12'
              } p-3 rounded-xl bg-neutral-950/50 border border-neutral-800 space-y-2`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                <span>Campo de Batalha — Permanentes ({state.battlefieldPermanents.length})</span>
                <span className="text-[11px] font-normal normal-case tracking-normal text-neutral-500">
                  Toque na carta para virar/desvirar • Toque em "Ações" para mover/marcadores
                </span>
              </div>
              {state.battlefieldPermanents.length === 0 ? (
                <div className="py-6 text-center text-xs text-neutral-600 border border-dashed border-neutral-800 rounded-lg">
                  Nenhuma criatura, artefato, encantamento ou planeswalker em campo.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2.5">
                  {state.battlefieldPermanents.map((inst) => {
                    const showActions = selectedPermUid === inst.uid;
                    return (
                      <div key={inst.uid} className="flex flex-col gap-1">
                        <div
                          onClick={() => setState((prev) => toggleTap(prev, inst.uid))}
                          className={`group relative aspect-[5/7] rounded-lg overflow-hidden border cursor-pointer transition-all duration-150 ${
                            inst.tapped
                              ? 'rotate-6 opacity-65 border-accent-500/60'
                              : 'border-accent-500/40 hover:border-accent-400'
                          }`}
                        >
                          <CardImage
                            card={inst.card}
                            src={inst.card.image_uris?.normal || inst.card.image_uris?.small}
                            alt={inst.card.name}
                            version="normal"
                            className="w-full h-full object-cover"
                          />
                          {inst.counters > 0 && (
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-bold shadow">
                              +{inst.counters}
                            </span>
                          )}
                          {inst.tapped && (
                            <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/80 text-accent-300 text-[11px] font-bold">
                              Virado
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectCard(inst.card);
                            }}
                            className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[11px] opacity-90 hover:bg-black"
                          >
                            Ver
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setSelectedPermUid((prev) => (prev === inst.uid ? null : inst.uid))
                          }
                          className="text-[11px] py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 truncate px-1"
                        >
                          {showActions ? 'Fechar ações' : 'Ações'}
                        </button>

                        {showActions && (
                          <div className="p-1.5 rounded-lg bg-neutral-900 border border-neutral-700 flex flex-wrap gap-1 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setState((prev) => adjustCounters(prev, inst.uid, 1))}
                              className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300"
                            >
                              +1
                            </button>
                            <button
                              type="button"
                              onClick={() => setState((prev) => adjustCounters(prev, inst.uid, -1))}
                              className="px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setState((prev) => moveCardZone(prev, inst.uid, 'graveyard'))
                              }
                              className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300"
                            >
                              Cem.
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setState((prev) => moveCardZone(prev, inst.uid, 'exile'))
                              }
                              className="px-1.5 py-0.5 rounded bg-accent-950 text-accent-300"
                            >
                              Exíl.
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setState((prev) => moveCardZone(prev, inst.uid, 'hand'))
                              }
                              className="px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-200"
                            >
                              Mão
                            </button>
                            {inst.isCommander && (
                              <button
                                type="button"
                                onClick={() =>
                                  setState((prev) => moveCardZone(prev, inst.uid, 'commandZone'))
                                }
                                className="px-1.5 py-0.5 rounded bg-accent-950 text-accent-300"
                              >
                                Cmd
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Battlefield Lands */}
          <div className="p-3 rounded-xl bg-emerald-950/15 border border-emerald-800/30 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <span>Terrenos ({state.battlefieldLands.length})</span>
              <span className="text-[11px] font-normal normal-case tracking-normal text-emerald-400/80">
                Toque no terreno para virar/desvirar mana
              </span>
            </div>
            {state.battlefieldLands.length === 0 ? (
              <p className="text-xs text-neutral-500">Nenhum terreno em campo ainda.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {state.battlefieldLands.map((inst) => (
                  <div
                    key={inst.uid}
                    onClick={() => setState((prev) => toggleTap(prev, inst.uid))}
                    className={`group relative w-20 sm:w-24 rounded-lg overflow-hidden border cursor-pointer transition-all duration-150 ${
                      inst.tapped
                        ? 'rotate-6 opacity-60 border-accent-500/60'
                        : 'border-emerald-600/60 hover:border-emerald-400'
                    }`}
                  >
                    <div className="aspect-[5/7] relative">
                      <CardImage
                        card={inst.card}
                        src={inst.card.image_uris?.small || inst.card.image_uris?.normal}
                        alt={inst.card.name}
                        version="small"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setState((prev) => moveCardZone(prev, inst.uid, 'graveyard'));
                        }}
                        title="Enviar para o cemitério (Fetch/Sacrifício)"
                        className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-rose-300 text-[11px] opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        Cem.
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Player Hand */}
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                Sua Mão ({state.hand.length})
              </span>
              <span className="text-[11px] text-neutral-500">
                {state.bottomPending > 0
                  ? `Devolva ${state.bottomPending} carta(s) ao fundo`
                  : 'Toque na carta para baixar no campo / conjurar'}
              </span>
            </div>

            {state.hand.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4 text-center">
                Mão vazia — clique em <strong>Comprar</strong> ou <strong>Próximo Turno</strong>.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
                {state.hand.map((inst) => {
                  const isLand = isFrontFaceLand(inst.card);
                  const mdfcLand = !isLand && hasBackFaceLand(inst.card);
                  const canCastWithMana = isLand
                    ? state.landDropsRemaining > 0
                    : (inst.card.cmc || 0) <= availableMana;
                  const imgUrl = inst.card.image_uris?.normal || inst.card.image_uris?.small;

                  return (
                    <div
                      key={inst.uid}
                      onClick={() => handleCardInHandClick(inst)}
                      className={`group relative flex flex-col rounded-xl overflow-hidden border transition-all duration-150 cursor-pointer ${
                        state.bottomPending > 0
                          ? 'border-accent-500/70 hover:border-accent-300'
                          : isLand
                          ? canCastWithMana
                            ? 'border-emerald-500/80 hover:border-emerald-300 shadow-md shadow-emerald-950/40'
                            : 'border-emerald-900/50 opacity-85'
                          : canCastWithMana
                          ? 'border-accent-500/80 hover:border-accent-300 shadow-md shadow-accent-950/40'
                          : 'border-neutral-800 hover:border-neutral-600'
                      }`}
                    >
                      <div className="aspect-[5/7] bg-neutral-950 relative overflow-hidden">
                        <CardImage
                          card={inst.card}
                          src={imgUrl}
                          alt={inst.card.name}
                          version="normal"
                          className="w-full h-full object-cover"
                          loading="eager"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCard(inst.card);
                          }}
                          className="absolute top-1 right-1 px-1.5 py-0.5 bg-black/75 hover:bg-black text-white rounded text-[11px] opacity-90"
                        >
                          Ver
                        </button>
                        {mdfcLand && state.bottomPending === 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setState((prev) => playCardFromHand(prev, inst.uid, true));
                            }}
                            className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-emerald-700/90 hover:bg-emerald-600 text-white rounded text-[11px] font-bold"
                          >
                            Como Terreno
                          </button>
                        )}
                      </div>

                      <div className="p-1.5 bg-neutral-900 flex flex-col gap-0.5">
                        <span
                          className="text-[11px] font-bold text-white truncate"
                          title={inst.card.name}
                        >
                          {inst.card.name}
                        </span>
                        <div className="flex items-center justify-between gap-1 text-[11px] text-neutral-400">
                          <div className="truncate">
                            <ManaSymbols
                              manaCost={(inst.card.mana_cost || '').split('//')[0].trim()}
                              size="sm"
                            />
                          </div>
                          <span
                            className={`shrink-0 ${
                              isLand ? 'text-emerald-400 font-semibold' : 'text-neutral-400'
                            }`}
                          >
                            {isLand ? 'Terreno' : `CMC ${inst.card.cmc}`}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Compact Action Log Footer */}
        <div className="px-4 py-2 bg-neutral-950 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
          <span className="truncate">
            <strong className="text-neutral-300">Última ação:</strong> {state.log[0] || '—'}
          </span>
          {state.log.length > 1 && (
            <span className="hidden sm:inline text-neutral-500 truncate max-w-md">
              Anterior: {state.log[1]}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
