import React from 'react';
import type { Card, Deck, PlayerCollection } from '../types';
import { analyzeDeck } from '../services/analysisEngine';
import { getPlayerCollection, compareDeckWithCollection } from '../services/collectionStorage';
import { recommendPacksForDeck } from '../services/packRecommender';
import { validateDeckHealth } from '../services/deckValidator';
import type { RecommenderFormat } from '../services/deckLegality';
import { findDeckCombos, type DeckComboScanResult } from '../services/commanderSpellbook';
import { computeDeckUpgradePath } from '../services/wildcardPlanner';
import { loadSavedDecks } from '../services/deckStorage';
import { analyzeManaBase, findOwnedManaUpgrades } from '../services/manaOptimizer';
import { buildMatchupGuide } from '../services/matchupGuide';
import { compareDecks } from '../services/deckDiff';
import { analyzeSynergyClusters } from '../services/synergyClusterEngine';
import { runMulliganAnalysis } from '../services/mulliganGuide';
import { auditDeckLegality } from '../services/legalityAuditor';
import { appendDeckChangelog, getDeckNotes, saveDeckNotesText, type DeckNotesRecord } from '../services/deckNotesStorage';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { CheckCircle2, AlertCircle, Sparkles, Package, Zap, Loader2, Plus, ShieldCheck, TrendingUp, Droplets, Swords, GitCompare, Cpu, Dice6, StickyNote } from 'lucide-react';
import { APP_LOCALE, RESULT_LETTERS } from '../i18n/lang';

interface DeckAnalysisProps {
  deck: Deck;
  collection?: PlayerCollection | null;
  isSaved?: boolean;
  arenaOnly?: boolean;
  onOpenCollection?: () => void;
  onAddCard?: (card: Card) => void;
}

const COLOR_NAMES: Record<string, { label: string; bg: string; dot: string }> = {
  W: { label: 'Branco', bg: 'bg-accent-100 text-accent-950', dot: 'bg-accent-200' },
  U: { label: 'Azul', bg: 'bg-blue-600 text-white', dot: 'bg-blue-400' },
  B: { label: 'Preto', bg: 'bg-zinc-800 text-zinc-100', dot: 'bg-zinc-400' },
  R: { label: 'Vermelho', bg: 'bg-red-600 text-white', dot: 'bg-red-400' },
  G: { label: 'Verde', bg: 'bg-emerald-600 text-white', dot: 'bg-emerald-400' },
  C: { label: 'Incolor', bg: 'bg-zinc-600 text-white', dot: 'bg-zinc-400' },
};

export const DeckAnalysis: React.FC<DeckAnalysisProps> = ({
  deck,
  collection: propCollection,
  isSaved = false,
  arenaOnly = true,
  onOpenCollection,
  onAddCard,
}) => {
  const [collection, setCollection] = React.useState<PlayerCollection | null>(() => {
    return propCollection !== undefined ? propCollection : getPlayerCollection();
  });
  const [comboScan, setComboScan] = React.useState<DeckComboScanResult | null>(null);
  const [isScanningCombos, setIsScanningCombos] = React.useState(false);
  const [analysisSubTab, setAnalysisSubTab] = React.useState<'overview' | 'mana' | 'matchups' | 'engines' | 'mulligan' | 'compare' | 'notes'>('overview');
  const [ownedLandUpgrades, setOwnedLandUpgrades] = React.useState<Card[]>([]);
  const [compareDeckId, setCompareDeckId] = React.useState<string>('');
  const [deckNotes, setDeckNotes] = React.useState<DeckNotesRecord>(() => getDeckNotes(deck.id));
  const [changeInput, setChangeInput] = React.useState('');

  React.useEffect(() => {
    setDeckNotes(getDeckNotes(deck.id));
  }, [deck.id]);

  React.useEffect(() => {
    setComboScan(null);
  }, [deck.id, deck.cards.length]);

  React.useEffect(() => {
    if (propCollection !== undefined) {
      setCollection(propCollection);
    }
  }, [propCollection]);

  React.useEffect(() => {
    const handler = (e: any) => {
      setCollection(e.detail);
    };
    window.addEventListener('mtga_collection_updated', handler);
    return () => window.removeEventListener('mtga_collection_updated', handler);
  }, []);

  const analysis = React.useMemo(() => analyzeDeck(deck), [deck]);
  const craftingReport = React.useMemo(() => {
    return collection ? compareDeckWithCollection(deck, collection) : null;
  }, [deck, collection]);
  const upgradePath = React.useMemo(() => {
    return collection ? computeDeckUpgradePath(deck, collection, loadSavedDecks()) : [];
  }, [deck, collection]);
  const packRecommendations = React.useMemo(() => {
    return recommendPacksForDeck(deck, collection);
  }, [deck, collection]);
  const health = React.useMemo(
    () => validateDeckHealth(deck, (deck.format || 'brawl') as RecommenderFormat, arenaOnly),
    [deck, arenaOnly]
  );
  const manaReport = React.useMemo(() => analyzeManaBase(deck), [deck]);
  const matchupGuide = React.useMemo(() => buildMatchupGuide(deck), [deck]);
  const legalityAudit = React.useMemo(() => auditDeckLegality(deck), [deck]);
  const synergyClusters = React.useMemo(
    () => (analysisSubTab === 'engines' ? analyzeSynergyClusters(deck) : null),
    [deck, analysisSubTab]
  );
  const mulliganStats = React.useMemo(
    () => (analysisSubTab === 'mulligan' ? runMulliganAnalysis(deck) : null),
    [deck, analysisSubTab]
  );
  const savedOtherDecks = React.useMemo(
    () => loadSavedDecks().filter((d) => d.id !== deck.id),
    [deck.id]
  );
  const compareTarget = React.useMemo(() => {
    const id = compareDeckId || savedOtherDecks[0]?.id;
    return savedOtherDecks.find((d) => d.id === id) || null;
  }, [compareDeckId, savedOtherDecks]);
  const deckDiff = React.useMemo(
    () => (analysisSubTab === 'compare' && compareTarget ? compareDecks(deck, compareTarget, collection) : null),
    [analysisSubTab, deck, compareTarget, collection]
  );

  React.useEffect(() => {
    if (analysisSubTab !== 'mana') return;
    const deficient = manaReport.colors
      .filter((c) => c.status !== 'ok')
      .map((c) => c.color);
    if (deficient.length === 0) {
      setOwnedLandUpgrades([]);
      return;
    }
    let cancelled = false;
    findOwnedManaUpgrades(deck, collection, deficient, arenaOnly).then((list) => {
      if (!cancelled) setOwnedLandUpgrades(list);
    });
    return () => {
      cancelled = true;
    };
  }, [analysisSubTab, deck, collection, arenaOnly, manaReport.colors]);

  const handleScanCombos = async () => {
    if (isScanningCombos) return;
    setIsScanningCombos(true);
    try {
      const res = await findDeckCombos(
        deck,
        collection,
        (deck.format || 'brawl') as RecommenderFormat,
        arenaOnly
      );
      setComboScan(res);
    } finally {
      setIsScanningCombos(false);
    }
  };

  const maxCurveCount = Math.max(...analysis.manaCurve.map(c => c.count), 1);

  return (
    <div className="space-y-4">
      {/* Analysis Sub-tabs (Single horizontal scrollable strip on mobile) */}
      <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap bg-[#111319] border border-white/[0.06] rounded-xl p-1">
        <button
          type="button"
          onClick={() => setAnalysisSubTab('overview')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
            analysisSubTab === 'overview'
              ? 'bg-accent-400 text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Visão Geral & Curva</span>
        </button>
        <button
          type="button"
          onClick={() => setAnalysisSubTab('mana')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
            analysisSubTab === 'mana'
              ? 'bg-sky-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Droplets className="w-3.5 h-3.5" />
          <span>Base de Mana (Karsten)</span>
          {manaReport.alerts.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-accent-500/20 text-accent-300 text-[11px] font-bold">
              {manaReport.alerts.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setAnalysisSubTab('matchups')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
            analysisSubTab === 'matchups'
              ? 'bg-accent-400 text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Swords className="w-3.5 h-3.5" />
          <span>Matchups & Sideboard</span>
        </button>
        <button
          type="button"
          onClick={() => setAnalysisSubTab('engines')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
            analysisSubTab === 'engines'
              ? 'bg-emerald-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Motores & Cortes</span>
        </button>
        <button
          type="button"
          onClick={() => setAnalysisSubTab('mulligan')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
            analysisSubTab === 'mulligan'
              ? 'bg-accent-400 text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Dice6 className="w-3.5 h-3.5" />
          <span>Guia de Mulligan</span>
        </button>
        <button
          type="button"
          onClick={() => setAnalysisSubTab('compare')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
            analysisSubTab === 'compare'
              ? 'bg-sky-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <GitCompare className="w-3.5 h-3.5" />
          <span>Comparar Decks</span>
        </button>
        <button
          type="button"
          onClick={() => setAnalysisSubTab('notes')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
            analysisSubTab === 'notes'
              ? 'bg-rose-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <StickyNote className="w-3.5 h-3.5" />
          <span>Notas & Ajustes</span>
        </button>
      </div>

      {analysisSubTab === 'notes' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-surface border border-white/[0.06] space-y-2.5">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Anotações do Deck
            </h3>
            <textarea
              value={deckNotes.notes}
              onChange={(e) => {
                const updated = saveDeckNotesText(deck.id, e.target.value);
                setDeckNotes(updated);
              }}
              rows={5}
              placeholder="Anote planos de jogo, cartas para testar, dicas de mulligan ou matchups..."
              className="w-full p-3 rounded-xl bg-zinc-950 border border-white/[0.08] text-xs text-zinc-200 focus:outline-hidden resize-y"
            />
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-white/[0.06] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Histórico de Alterações (Changelog)
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={changeInput}
                onChange={(e) => setChangeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && changeInput.trim()) {
                    setDeckNotes(appendDeckChangelog(deck.id, changeInput));
                    setChangeInput('');
                  }
                }}
                placeholder="Ex.: -1 Duress, +1 Thoughtseize (melhor contra Midrange)"
                className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-white/[0.08] text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!changeInput.trim()) return;
                  setDeckNotes(appendDeckChangelog(deck.id, changeInput));
                  setChangeInput('');
                }}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shrink-0"
              >
                Registrar
              </button>
            </div>
            {deckNotes.changes.length === 0 ? (
              <p className="text-xs text-zinc-500">Nenhuma alteração registrada ainda.</p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {deckNotes.changes.map((c, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-zinc-950/70 border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-zinc-200">{c.summary}</span>
                    <span className="text-[11px] text-zinc-500 shrink-0">
                      {new Date(c.at).toLocaleDateString(APP_LOCALE)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {analysisSubTab === 'engines' && synergyClusters && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-surface border border-white/[0.06] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Motores Internos de Sinergia
            </h3>
            {synergyClusters.clusters.length === 0 ? (
              <p className="text-xs text-zinc-400">
                Nenhum motor temático dominante (≥ 4 cartas) detectado — o deck atua como Midrange/Goodstuff.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {synergyClusters.clusters.map((cl) => (
                  <div
                    key={cl.id}
                    className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{cl.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          cl.strength === 'core'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        {cl.cards.length} cartas ({cl.strength === 'core' ? 'Principal' : 'Secundário'})
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      {cl.cards.slice(0, 8).join(', ')}
                      {cl.cards.length > 8 ? ` (+${cl.cards.length - 8})` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-white/[0.06] space-y-2.5">
            <h3 className="text-xs font-bold text-accent-300 uppercase tracking-wider">
              Cartas Isoladas (Candidatas a Corte)
            </h3>
            {synergyClusters.isolatedCards.length === 0 ? (
              <p className="text-xs text-emerald-300">
                Excelente coesão! Todas as cartas não-terreno participam dos motores ou são utilidades (ramp/remoção/compra).
              </p>
            ) : (
              <div className="space-y-1.5">
                {synergyClusters.isolatedCards.map((iso) => (
                  <div
                    key={iso.name}
                    className="p-2.5 rounded-xl bg-zinc-950/70 border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-white">{iso.name}</span>
                      <span className="text-[11px] text-zinc-400 block">{iso.reason}</span>
                    </div>
                    <span className="text-[11px] text-zinc-400 shrink-0">CMC {iso.cmc}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {analysisSubTab === 'mulligan' && mulliganStats && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
              <div className="text-[11px] uppercase text-zinc-500 font-semibold">Mãos Jogáveis (Bo1)</div>
              <div className="text-base font-bold text-emerald-300 mt-0.5">{mulliganStats.bo1PlayablePct}%</div>
              <div className="text-[11px] text-zinc-500">Bo3: {mulliganStats.bo3PlayablePct}%</div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
              <div className="text-[11px] uppercase text-zinc-500 font-semibold">Jogada no T1–T2</div>
              <div className="text-base font-bold text-sky-300 mt-0.5">{mulliganStats.bo1Turn2PlayPct}%</div>
              <div className="text-[11px] text-zinc-500">2+ terrenos + CMC ≤ 2</div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
              <div className="text-[11px] uppercase text-zinc-500 font-semibold">Risco de Screw (≤1 Land)</div>
              <div className="text-base font-bold text-accent-300 mt-0.5">{mulliganStats.bo1ScrewPct}%</div>
              <div className="text-[11px] text-zinc-500">Bo3: {mulliganStats.bo3ScrewPct}%</div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
              <div className="text-[11px] uppercase text-zinc-500 font-semibold">Risco de Flood (6+ Lands)</div>
              <div className="text-base font-bold text-rose-300 mt-0.5">{mulliganStats.bo1FloodPct}%</div>
              <div className="text-[11px] text-zinc-500">Bo3: {mulliganStats.bo3FloodPct}%</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-emerald-950/15 border border-emerald-500/25 space-y-2">
              <h4 className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                Checklist para Manter (Keep)
              </h4>
              {mulliganStats.keepChecklist.map((rule, i) => (
                <p key={i} className="text-xs text-emerald-100/90">
                  ✓ {rule}
                </p>
              ))}
            </div>
            <div className="p-4 rounded-2xl bg-rose-950/15 border border-rose-500/25 space-y-2">
              <h4 className="text-xs font-bold text-rose-300 uppercase tracking-wider">
                Quando Dar Mulligan
              </h4>
              {mulliganStats.mulliganRules.map((rule, i) => (
                <p key={i} className="text-xs text-rose-100/90">
                  ✕ {rule}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {analysisSubTab === 'compare' && (
        <div className="space-y-4">
          {savedOtherDecks.length === 0 ? (
            <div className="p-6 rounded-2xl bg-surface border border-white/[0.06] text-center text-xs text-zinc-400">
              Salve pelo menos mais 1 deck para comparar lado a lado.
            </div>
          ) : (
            <>
              <div className="p-3.5 rounded-2xl bg-surface border border-white/[0.06] flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-zinc-300">Comparar este deck com:</span>
                <select
                  value={compareTarget?.id || ''}
                  onChange={(e) => setCompareDeckId(e.target.value)}
                  className="flex-1 min-w-[200px] bg-zinc-950 border border-white/[0.1] rounded-xl px-3 py-1.5 text-xs text-white"
                >
                  {savedOtherDecks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.format})
                    </option>
                  ))}
                </select>
              </div>

              {deckDiff && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
                      <div className="text-[11px] uppercase text-zinc-500 font-semibold">Cartas em Comum</div>
                      <div className="text-base font-bold text-white mt-0.5">{deckDiff.unchangedCount}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
                      <div className="text-[11px] uppercase text-zinc-500 font-semibold">Delta CMC Médio</div>
                      <div className="text-base font-bold text-sky-300 mt-0.5">
                        {deckDiff.avgCmcDelta > 0 ? `+${deckDiff.avgCmcDelta}` : deckDiff.avgCmcDelta}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
                      <div className="text-[11px] uppercase text-zinc-500 font-semibold">Delta Terrenos</div>
                      <div className="text-base font-bold text-emerald-300 mt-0.5">
                        {deckDiff.landDelta > 0 ? `+${deckDiff.landDelta}` : deckDiff.landDelta}
                      </div>
                    </div>
                    {deckDiff.wildcardDelta && (
                      <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
                        <div className="text-[11px] uppercase text-zinc-500 font-semibold">Delta Raras/Míticas</div>
                        <div className="text-xs font-bold text-accent-300 mt-1">
                          {deckDiff.wildcardDelta.rare >= 0 ? `+${deckDiff.wildcardDelta.rare}` : deckDiff.wildcardDelta.rare}R •{' '}
                          {deckDiff.wildcardDelta.mythic >= 0 ? `+${deckDiff.wildcardDelta.mythic}` : deckDiff.wildcardDelta.mythic}M
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-surface border border-emerald-500/25 space-y-2">
                      <h4 className="text-xs font-bold text-emerald-300">
                        + Entram em {deckDiff.deckBName} ({deckDiff.added.length})
                      </h4>
                      <div className="max-h-64 overflow-y-auto space-y-1 text-xs">
                        {deckDiff.added.map((e) => (
                          <div key={e.name} className="flex justify-between text-zinc-200">
                            <span className="truncate">{e.name}</span>
                            <span className="text-emerald-400 font-mono shrink-0">+{e.delta}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-surface border border-rose-500/25 space-y-2">
                      <h4 className="text-xs font-bold text-rose-300">
                        - Saem de {deckDiff.deckAName} ({deckDiff.removed.length})
                      </h4>
                      <div className="max-h-64 overflow-y-auto space-y-1 text-xs">
                        {deckDiff.removed.map((e) => (
                          <div key={e.name} className="flex justify-between text-zinc-300">
                            <span className="truncate">{e.name}</span>
                            <span className="text-rose-400 font-mono shrink-0">-{e.delta}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {analysisSubTab === 'mana' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
              <div className="text-[11px] uppercase text-zinc-500 font-semibold">Terrenos</div>
              <div className="text-base font-bold text-white mt-0.5">
                {manaReport.totalLands}{' '}
                <span className="text-[11px] font-normal text-zinc-400">
                  (ideal {manaReport.recommendedLandRange[0]}–{manaReport.recommendedLandRange[1]})
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
              <div className="text-[11px] uppercase text-zinc-500 font-semibold">CMC Médio</div>
              <div className="text-base font-bold text-sky-300 mt-0.5">{manaReport.averageCmc}</div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
              <div className="text-[11px] uppercase text-zinc-500 font-semibold">Entram Virados</div>
              <div className="text-base font-bold text-accent-300 mt-0.5">
                {manaReport.tappedLands}{' '}
                <span className="text-[11px] font-normal text-zinc-400">
                  ({manaReport.tappedRatioPct}%)
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-white/[0.06]">
              <div className="text-[11px] uppercase text-zinc-500 font-semibold">Cores Ativas</div>
              <div className="text-base font-bold text-emerald-300 mt-0.5">
                {manaReport.colors.length}
              </div>
            </div>
          </div>

          {manaReport.alerts.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-accent-950/20 border border-accent-500/30 space-y-1.5">
              <div className="text-xs font-bold text-accent-300 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                <span>Diagnóstico da Base de Mana</span>
              </div>
              {manaReport.alerts.map((msg, i) => (
                <p key={i} className="text-xs text-accent-200/90">
                  • {msg}
                </p>
              ))}
            </div>
          )}

          <div className="p-4 rounded-2xl bg-surface border border-white/[0.06] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Chance de Ter a Cor na Curva (Karsten)
            </h3>
            <p className="text-[11px] text-zinc-400">
              Supõe que os terrenos vieram e mede só as cores. A quantidade de terrenos é avaliada acima.
            </p>
            <div className="space-y-2">
              {manaReport.colors.map((c) => {
                const badge = COLOR_NAMES[c.color];
                return (
                  <div
                    key={c.color}
                    className="p-2.5 rounded-xl bg-zinc-950/70 border border-white/[0.06] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${badge?.bg || 'bg-zinc-700 text-white'}`}
                      >
                        {c.color}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          {c.sources} fontes{' '}
                          <span className="text-zinc-400 font-normal">
                            (ideal ~{c.recommendedSources} • {c.pips} pips no deck)
                          </span>
                        </div>
                        {c.strictestRequirement && (
                          <div className="text-[11px] text-zinc-400 truncate">
                            Mais exigente: <strong className="text-zinc-200">{c.strictestRequirement.cardName}</strong>{' '}
                            ({c.strictestRequirement.pipsNeeded}×{c.color} no Turno {c.strictestRequirement.turnTarget})
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {c.strictestRequirement && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            c.status === 'ok'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : c.status === 'warn'
                              ? 'bg-accent-500/20 text-accent-300 border border-accent-500/30'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {c.strictestRequirement.probabilityPct}% no T{c.strictestRequirement.turnTarget}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {ownedLandUpgrades.length > 0 && (
            <div className="p-4 rounded-2xl bg-surface border border-sky-500/25 space-y-2.5">
              <div className="text-xs font-bold text-sky-300">
                Terrenos Duais na Sua Coleção (Base Offline) para Corrigir Cores
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ownedLandUpgrades.map((land) => (
                  <div
                    key={land.id}
                    className="p-2.5 rounded-xl bg-zinc-950/70 border border-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{land.name}</div>
                      <div className="text-[11px] text-zinc-400 truncate">{land.type_line}</div>
                    </div>
                    {onAddCard && (
                      <button
                        type="button"
                        onClick={() => onAddCard(land)}
                        className="px-2 py-1 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/40 text-sky-200 text-[11px] font-semibold shrink-0 flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Adicionar</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {analysisSubTab === 'matchups' && (
        <div className="space-y-4">
          {matchupGuide.weakestRealMatchup && (
            <div className="p-3.5 rounded-2xl bg-rose-950/25 border border-rose-500/30 flex items-center justify-between gap-3">
              <div className="text-xs text-rose-200">
                <strong className="text-rose-300">Alerta do seu Histórico (Player.log):</strong>{' '}
                Você tem <strong>{matchupGuide.weakestRealMatchup.winratePct}%</strong> de winrate contra{' '}
                <strong>{matchupGuide.weakestRealMatchup.colorIdentity || 'Oponentes'}</strong>{' '}
                ({matchupGuide.weakestRealMatchup.wins}{RESULT_LETTERS.win}–{matchupGuide.weakestRealMatchup.losses}{RESULT_LETTERS.loss}).
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matchupGuide.archetypes.map((arch) => (
              <div
                key={arch.id}
                className="p-4 rounded-2xl bg-surface border border-white/[0.06] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-white">{arch.title}</h4>
                    <p className="text-[11px] text-zinc-400">{arch.subtitle}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                      arch.readiness === 'strong'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : arch.readiness === 'moderate'
                        ? 'bg-accent-500/20 text-accent-300 border border-accent-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {arch.readiness === 'strong'
                      ? 'Preparado'
                      : arch.readiness === 'moderate'
                      ? 'Moderado'
                      : 'Vulnerável'}
                  </span>
                </div>

                {arch.toolsPresent.length > 0 && (
                  <div className="text-[11px] text-zinc-300">
                    <span className="text-zinc-500 font-semibold">Respostas no deck:</span>{' '}
                    {arch.toolsPresent.join(', ')}
                  </div>
                )}

                {arch.gaps.map((g, idx) => (
                  <div key={idx} className="text-[11px] text-accent-300/90">
                    • {g}
                  </div>
                ))}

                {matchupGuide.hasSideboard && (
                  <div className="pt-2 border-t border-white/[0.06] grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-emerald-400 font-bold block">+ Entram (Side)</span>
                      <span className="text-zinc-300">
                        {arch.sideboardIn.length > 0 ? arch.sideboardIn.join(', ') : 'Nenhuma específica'}
                      </span>
                    </div>
                    <div>
                      <span className="text-rose-400 font-bold block">- Saem (Main)</span>
                      <span className="text-zinc-400">
                        {arch.sideboardOut.length > 0 ? arch.sideboardOut.join(', ') : 'Ajuste livre'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {analysisSubTab === 'overview' && (
      <>
      {/* Legality & Ban Audit (Módulo 11) */}
      <div
        className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
          legalityAudit.isClean
            ? 'bg-emerald-950/15 border-emerald-500/25 text-emerald-300'
            : 'bg-rose-950/20 border-rose-500/30 text-rose-200'
        }`}
      >
        <div className="flex items-center gap-2 font-semibold">
          {legalityAudit.isClean ? (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Auditoria de Legalidade: 100% válido para {legalityAudit.format.toUpperCase()}</span>
            </>
          ) : (
            <>
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                {legalityAudit.issues.length} alerta(s) de legalidade/banimento em{' '}
                {legalityAudit.format.toUpperCase()}:{' '}
                {legalityAudit.issues
                  .slice(0, 2)
                  .map((i) => `${i.cardName} (${i.message})`)
                  .join(' • ')}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Crafting Diagnosis */}
      {!collection || !craftingReport ? (
        <div className="p-4 rounded-2xl bg-zinc-900/70 border border-white/[0.07] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-white block">
              Comparar com sua Coleção MTGA
            </span>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Sincronize seu acervo para calcular exatamente quantos curingas faltam e quais cartas você já possui.
            </p>
          </div>
          {onOpenCollection && (
            <button
              onClick={onOpenCollection}
              className="px-3.5 py-2 bg-accent-500 hover:bg-accent-400 text-zinc-950 rounded-xl text-xs font-bold shrink-0 transition-colors"
            >
              Sincronizar Coleção
            </button>
          )}
        </div>
      ) : !(isSaved && craftingReport.canCraft) ? (
        <div
          className={`p-4 rounded-2xl border transition-all ${
            craftingReport.canCraft
              ? 'bg-emerald-950/20 border-emerald-500/30'
              : 'bg-zinc-900/80 border-white/[0.08]'
          }`}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  craftingReport.canCraft
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-accent-500/20 text-accent-400 border border-accent-500/30'
                }`}
              >
                {craftingReport.canCraft ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertCircle className="w-4 h-4" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-zinc-400">
                    Seu Acervo MTGA
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      craftingReport.canCraft
                        ? 'bg-emerald-900/60 text-emerald-300'
                        : 'bg-zinc-800 text-accent-300'
                    }`}
                  >
                    {craftingReport.canCraft ? '100% Craftável' : 'Faltam Recursos'}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-white mt-0.5">
                  {craftingReport.canCraft
                    ? 'Você possui cartas e curingas suficientes para montar este deck.'
                    : `Faltam curingas no seu inventário para completar esta lista.`}
                </h3>

                <p className="text-xs text-zinc-400 mt-0.5">
                  Você já tem <strong className="text-zinc-200">{craftingReport.ownedDeckCards}</strong> de{' '}
                  <strong className="text-zinc-200">{craftingReport.totalDeckCards}</strong> cartas{' '}
                  ({craftingReport.totalDeckCards > 0
                    ? Math.round((craftingReport.ownedDeckCards / craftingReport.totalDeckCards) * 100)
                    : 100}% pronto).
                </p>
              </div>
            </div>

            {onOpenCollection && (
              <button
                onClick={onOpenCollection}
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/[0.06] rounded-xl text-xs font-medium shrink-0 transition-colors"
              >
                Ver Acervo
              </button>
            )}
          </div>

          {craftingReport.missingDeckCards > 0 && (
            <div className="mt-3 pt-3 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 bg-zinc-950/50 rounded-xl border border-white/[0.04]">
                <span className="text-[11px] text-accent-400 font-medium block">Míticas</span>
                <span className="text-zinc-200 font-semibold mt-0.5 block">
                  Precisa: {craftingReport.missingByRarity.mythic}
                </span>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.mythic}{' '}
                  {craftingReport.missingWildcards.mythic > 0 && (
                    <span className="text-red-400 font-bold">(Faltam {craftingReport.missingWildcards.mythic})</span>
                  )}
                </span>
              </div>

              <div className="p-2.5 bg-zinc-950/50 rounded-xl border border-white/[0.04]">
                <span className="text-[11px] text-accent-300 font-medium block">Raras</span>
                <span className="text-zinc-200 font-semibold mt-0.5 block">
                  Precisa: {craftingReport.missingByRarity.rare}
                </span>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.rare}{' '}
                  {craftingReport.missingWildcards.rare > 0 && (
                    <span className="text-red-400 font-bold">(Faltam {craftingReport.missingWildcards.rare})</span>
                  )}
                </span>
              </div>

              <div className="p-2.5 bg-zinc-950/50 rounded-xl border border-white/[0.04]">
                <span className="text-[11px] text-sky-400 font-medium block">Incomuns</span>
                <span className="text-zinc-200 font-semibold mt-0.5 block">
                  Precisa: {craftingReport.missingByRarity.uncommon}
                </span>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.uncommon}{' '}
                  {craftingReport.missingWildcards.uncommon > 0 && (
                    <span className="text-red-400 font-bold">(Faltam {craftingReport.missingWildcards.uncommon})</span>
                  )}
                </span>
              </div>

              <div className="p-2.5 bg-zinc-950/50 rounded-xl border border-white/[0.04]">
                <span className="text-[11px] text-zinc-400 font-medium block">Comuns</span>
                <span className="text-zinc-200 font-semibold mt-0.5 block">
                  Precisa: {craftingReport.missingByRarity.common}
                </span>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.common}{' '}
                  {craftingReport.missingWildcards.common > 0 && (
                    <span className="text-red-400 font-bold">(Faltam {craftingReport.missingWildcards.common})</span>
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Ordered Upgrade Path (Step-by-Step Craft Priority) */}
      {upgradePath.length > 0 && (
        <div className="bg-surface border border-white/[0.06] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-accent-400" />
                <span>Trilha de Upgrades Recomendada (Ordem de Craft)</span>
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Cartas faltantes deste deck ordenadas por impacto real na partida e compartilhamento com seus outros decks.
              </p>
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-accent-500/15 border border-accent-500/30 text-accent-300 font-semibold">
              {upgradePath.length} {upgradePath.length === 1 ? 'carta faltante' : 'cartas faltantes'}
            </span>
          </div>

          <div className="divide-y divide-white/[0.05] max-h-72 overflow-y-auto pr-1">
            {upgradePath.slice(0, 20).map((step, idx) => (
              <div
                key={`${step.card.name}-${idx}`}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-zinc-800 text-accent-300 shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="font-bold text-white truncate">{step.card.name}</span>
                    <span className="text-[11px] text-zinc-400 shrink-0">({step.missingCount}x)</span>
                    <MtgaRarityIcon rarity={step.rarity} className="w-3 h-3.5 shrink-0" />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`px-1.5 py-0.5 rounded font-semibold ${
                        step.tier === 'immediate'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : step.tier === 'high_impact'
                            ? 'bg-accent-500/15 text-accent-300 border border-accent-500/30'
                            : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {step.tierLabel}
                    </span>
                    <span className="text-zinc-400">{step.reason}</span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  {step.canCraftNow ? (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 font-bold text-[11px]">
                      Pronto p/ Craftar
                    </span>
                  ) : (
                    <span className="text-[11px] text-zinc-500">Aguardar curinga</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pack Recommendations for Missing Cards */}
      {packRecommendations.length > 0 && (
        <div className="bg-surface border border-white/[0.06] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-accent-400" />
              <span>
                {collection
                  ? 'Packs Recomendados para Completar o Deck'
                  : 'Principais Coleções / Packs deste Deck'}
              </span>
            </h3>
            <span className="text-[11px] text-zinc-500">Por maior densidade de R/M</span>
          </div>

          <div className="space-y-2">
            {packRecommendations.map((pack, idx) => (
              <div
                key={pack.setCode}
                className="p-2.5 rounded-xl bg-zinc-900/60 border border-white/[0.05] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                        idx === 0
                          ? 'bg-accent-400 text-zinc-950'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {pack.setCode}
                    </span>
                    <span className="text-xs font-semibold text-white truncate">
                      {pack.setName}
                    </span>
                  </div>
                  {pack.sampleCards.length > 0 && (
                    <p className="text-[11px] text-zinc-400 mt-1 truncate">
                      {pack.sampleCards.join(', ')}
                      {pack.bonusSheetNote ? ` • ${pack.bonusSheetNote}` : ''}
                    </p>
                  )}
                </div>

                <div className="text-right shrink-0 text-[11px]">
                  <span className="font-semibold text-zinc-200 block">
                    {pack.missingMythics > 0 && (
                      <span className="text-accent-400 mr-1.5">{pack.missingMythics}M</span>
                    )}
                    {pack.missingRares > 0 && (
                      <span className="text-accent-200">{pack.missingRares}R</span>
                    )}
                    {pack.missingMythics === 0 && pack.missingRares === 0 && (
                      <span className="text-zinc-400">{pack.totalMissingCards} cartas</span>
                    )}
                  </span>
                  <span className="text-[11px] text-zinc-500 block">
                    {pack.totalMissingCards} faltando
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Numbers Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-surface border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-400 block">CMC Médio</span>
          <div className="text-lg font-bold text-white mt-1">
            {analysis.averageCmcWithoutLands}
            <span className="text-xs font-normal text-zinc-500 ml-1">
              ({analysis.averageCmc} c/ terrenos)
            </span>
          </div>
        </div>

        <div className="bg-surface border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-400 block">Terrenos</span>
          <div className="text-lg font-bold text-emerald-400 mt-1">
            {analysis.landCount}
            <span className="text-xs font-normal text-zinc-500 ml-1">
              ({analysis.totalCards > 0 ? Math.round((analysis.landCount / analysis.totalCards) * 100) : 0}%)
            </span>
          </div>
        </div>

        <div className="bg-surface border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-400 block">Criaturas</span>
          <div className="text-lg font-bold text-sky-400 mt-1">
            {analysis.creatureCount}
          </div>
        </div>

        <div className="bg-surface border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-400 block">Não-Criaturas</span>
          <div className="text-lg font-bold text-accent-400 mt-1">
            {analysis.nonCreatureCount}
          </div>
        </div>
      </div>

      {/* Wildcards Total Card */}
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-accent-400" />
            <span>Curingas Necessários (Total do Deck)</span>
          </h3>
          <span className="text-xs text-zinc-400">
            {analysis.wildcards.rare + analysis.wildcards.mythic} Raras e Míticas
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
            <span className="text-[11px] font-semibold text-accent-400 block">Míticas</span>
            <span className="text-xl font-bold text-accent-300 mt-0.5 block">{analysis.wildcards.mythic}</span>
          </div>
          <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
            <span className="text-[11px] font-semibold text-accent-300 block">Raras</span>
            <span className="text-xl font-bold text-accent-200 mt-0.5 block">{analysis.wildcards.rare}</span>
          </div>
          <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
            <span className="text-[11px] font-semibold text-sky-400 block">Incomuns</span>
            <span className="text-xl font-bold text-sky-200 mt-0.5 block">{analysis.wildcards.uncommon}</span>
          </div>
          <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
            <span className="text-[11px] font-semibold text-zinc-400 block">Comuns</span>
            <span className="text-xl font-bold text-zinc-200 mt-0.5 block">{analysis.wildcards.common}</span>
          </div>
        </div>
      </div>

      {/* Mana Curve */}
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-zinc-300">
            Curva de Mana (Sem Terrenos)
          </h3>
          <span className="text-xs text-zinc-500">
            {analysis.totalCards - analysis.landCount} mágicas
          </span>
        </div>

        <div className="flex items-end justify-between gap-2 h-36 pt-4 px-1">
          {analysis.manaCurve.map(item => {
            const heightPercent = Math.max((item.count / maxCurveCount) * 100, item.count > 0 ? 14 : 2);
            return (
              <div key={item.cmc} className="flex-1 flex flex-col items-center h-full justify-end group">
                <span className="text-[11px] font-medium text-zinc-400 mb-1">
                  {item.count > 0 ? item.count : ''}
                </span>
                <div
                  className="w-full max-w-[32px] rounded-t-md bg-accent-600/80 group-hover:bg-accent-500 transition-colors"
                  style={{ height: `${heightPercent}%` }}
                />
                <span className="text-xs font-medium text-zinc-500 mt-2">
                  {item.cmc === 7 ? '7+' : item.cmc}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mana Sources vs Pips */}
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-zinc-300">
            Fontes de Mana vs. Custo das Mágicas
          </h3>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1 text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Fontes
            </span>
            <span className="flex items-center gap-1 text-accent-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-accent-400" /> Custo
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {['W', 'U', 'B', 'R', 'G', 'C'].map(col => {
            const pips = analysis.colorPips[col] || 0;
            const sources = analysis.manaSources[col] || 0;
            if (pips === 0 && sources === 0) return null;

            const config = COLOR_NAMES[col];
            const maxVal = Math.max(pips, sources, 1);

            return (
              <div key={col} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center font-bold text-[11px] ${config.bg}`}>
                      {col}
                    </span>
                    <span className="font-medium text-zinc-300">{config.label}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <span className="text-emerald-400">{sources} fontes</span>
                    <span className="text-zinc-600">/</span>
                    <span className="text-accent-400">{pips} símbolos</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 h-2">
                  <div className="bg-zinc-800/80 rounded-full overflow-hidden flex justify-end">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all"
                      style={{ width: `${(sources / maxVal) * 100}%` }}
                    />
                  </div>
                  <div className="bg-zinc-800/80 rounded-full overflow-hidden">
                    <div
                      className="bg-accent-500 h-full rounded-full transition-all"
                      style={{ width: `${(pips / maxVal) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* Structural Health Summary */}
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className={`w-4 h-4 ${health.isValid ? 'text-emerald-400' : 'text-accent-400'}`} />
            <h3 className="text-xs font-semibold text-zinc-200">
              Saúde Estrutural ({health.archetypeLabel})
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-accent-500/15 border border-accent-500/30 text-[11px] font-bold text-accent-300">
            Coesão {health.cohesionScore}/100
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2 text-center bg-zinc-950/60 rounded-xl p-2 border border-white/[0.05] text-[11px]">
          <div>
            <div className="font-bold text-white">{health.lands}</div>
            <div className="text-[11px] text-zinc-500">Terrenos</div>
          </div>
          <div>
            <div className="font-bold text-white">{health.ramp}</div>
            <div className="text-[11px] text-zinc-500">Ramp</div>
          </div>
          <div>
            <div className="font-bold text-white">{health.draw}</div>
            <div className="text-[11px] text-zinc-500">Compra</div>
          </div>
          <div>
            <div className="font-bold text-white">{health.removal + health.counters + health.wipes}</div>
            <div className="text-[11px] text-zinc-500">Interação</div>
          </div>
          <div>
            <div className="font-bold text-white">{health.avgCmc}</div>
            <div className="text-[11px] text-zinc-500">CMC Médio</div>
          </div>
        </div>

        {health.issues.length > 0 && (
          <div className="space-y-1">
            {health.issues.map((iss, idx) => (
              <div
                key={idx}
                className={`text-[11px] px-2.5 py-1 rounded-lg border ${
                  iss.severity === 'error'
                    ? 'bg-red-950/40 border-red-700/40 text-red-200'
                    : 'bg-accent-950/30 border-accent-700/30 text-accent-200'
                }`}
              >
                • {iss.message}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Commander Spellbook Combos */}
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-accent-400" />
              <span>Combos & Sinergias Infinitas (Commander Spellbook)</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Detecta combos fechados no deck e opções em que falta apenas 1 carta.
            </p>
          </div>
          <button
            type="button"
            onClick={handleScanCombos}
            disabled={isScanningCombos}
            className="px-3 py-1.5 rounded-xl bg-accent-600/20 hover:bg-accent-600/30 border border-accent-500/40 text-accent-200 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {isScanningCombos ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
            <span>{comboScan ? 'Reescanear Combos' : 'Detectar Combos'}</span>
          </button>
        </div>

        {comboScan && (
          <div className="space-y-3">
            {comboScan.included.length === 0 && comboScan.almostIncluded.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Nenhum combo catalogado encontrado neste deck para o formato selecionado.
              </p>
            ) : (
              <>
                {comboScan.included.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-emerald-300">
                      Combos Completos ({comboScan.included.length})
                    </div>
                    {comboScan.included.map((cb) => (
                      <div key={cb.id} className="p-2.5 rounded-xl bg-emerald-950/20 border border-emerald-500/25 space-y-1">
                        <div className="text-xs font-semibold text-white">
                          {cb.cards.map((c) => c.name).join(' + ')}
                        </div>
                        {cb.produces.length > 0 && (
                          <div className="text-[11px] text-emerald-300">
                            Gera: {cb.produces.slice(0, 3).join(' • ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {comboScan.almostIncluded.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-accent-300">
                      Quase-Combos (Falta só 1 carta)
                    </div>
                    {comboScan.almostIncluded.map((cb) => {
                      const missing = cb.missingCards[0];
                      return (
                        <div
                          key={cb.id}
                          className="p-2.5 rounded-xl bg-zinc-950/70 border border-white/[0.07] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-semibold text-zinc-100 truncate">
                              {cb.cards.map((c) => c.name).join(' + ')}
                            </div>
                            {missing && (
                              <div className="text-[11px] text-zinc-400">
                                Falta: <strong className="text-accent-300">{missing.name}</strong>{' '}
                                {missing.ownedCount > 0 ? (
                                  <span className="text-emerald-400 font-semibold">• Você tem {missing.ownedCount}×</span>
                                ) : (
                                  <span>• Não possuída</span>
                                )}
                              </div>
                            )}
                            {cb.produces.length > 0 && (
                              <div className="text-[11px] text-zinc-500 truncate">
                                {cb.produces.slice(0, 2).join(' • ')}
                              </div>
                            )}
                          </div>

                          {onAddCard && missing?.resolvedCard && (
                            <button
                              type="button"
                              onClick={() => onAddCard(missing.resolvedCard!)}
                              className="px-2.5 py-1.5 rounded-lg bg-accent-600/25 hover:bg-accent-600/35 border border-accent-500/40 text-accent-200 text-[11px] font-semibold shrink-0 flex items-center gap-1 transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Adicionar</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
};
