import React from 'react';
import type { Deck, PlayerCollection } from '../types';
import { analyzeDeck } from '../services/analysisEngine';
import { getPlayerCollection, compareDeckWithCollection } from '../services/collectionStorage';
import { CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

interface DeckAnalysisProps {
  deck: Deck;
  collection?: PlayerCollection | null;
  onOpenCollection?: () => void;
}

const COLOR_NAMES: Record<string, { label: string; bg: string; dot: string }> = {
  W: { label: 'Branco', bg: 'bg-amber-100 text-amber-950', dot: 'bg-amber-200' },
  U: { label: 'Azul', bg: 'bg-blue-600 text-white', dot: 'bg-blue-400' },
  B: { label: 'Preto', bg: 'bg-zinc-800 text-zinc-100', dot: 'bg-zinc-400' },
  R: { label: 'Vermelho', bg: 'bg-red-600 text-white', dot: 'bg-red-400' },
  G: { label: 'Verde', bg: 'bg-emerald-600 text-white', dot: 'bg-emerald-400' },
  C: { label: 'Incolor', bg: 'bg-zinc-600 text-white', dot: 'bg-zinc-400' },
};

export const DeckAnalysis: React.FC<DeckAnalysisProps> = ({
  deck,
  collection: propCollection,
  onOpenCollection,
}) => {
  const [collection, setCollection] = React.useState<PlayerCollection | null>(() => {
    return propCollection !== undefined ? propCollection : getPlayerCollection();
  });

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

  const maxCurveCount = Math.max(...analysis.manaCurve.map(c => c.count), 1);

  return (
    <div className="space-y-4">
      {/* Crafting Diagnosis */}
      {collection && craftingReport ? (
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
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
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
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      craftingReport.canCraft
                        ? 'bg-emerald-900/60 text-emerald-300'
                        : 'bg-zinc-800 text-amber-300'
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
                <span className="text-[10px] text-amber-400 font-medium block">Míticas</span>
                <span className="text-zinc-200 font-semibold mt-0.5 block">
                  Precisa: {craftingReport.missingByRarity.mythic}
                </span>
                <span className="text-[10px] text-zinc-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.mythic}{' '}
                  {craftingReport.missingWildcards.mythic > 0 && (
                    <span className="text-red-400 font-bold">(Faltam {craftingReport.missingWildcards.mythic})</span>
                  )}
                </span>
              </div>

              <div className="p-2.5 bg-zinc-950/50 rounded-xl border border-white/[0.04]">
                <span className="text-[10px] text-amber-300 font-medium block">Raras</span>
                <span className="text-zinc-200 font-semibold mt-0.5 block">
                  Precisa: {craftingReport.missingByRarity.rare}
                </span>
                <span className="text-[10px] text-zinc-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.rare}{' '}
                  {craftingReport.missingWildcards.rare > 0 && (
                    <span className="text-red-400 font-bold">(Faltam {craftingReport.missingWildcards.rare})</span>
                  )}
                </span>
              </div>

              <div className="p-2.5 bg-zinc-950/50 rounded-xl border border-white/[0.04]">
                <span className="text-[10px] text-sky-400 font-medium block">Incomuns</span>
                <span className="text-zinc-200 font-semibold mt-0.5 block">
                  Precisa: {craftingReport.missingByRarity.uncommon}
                </span>
                <span className="text-[10px] text-zinc-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.uncommon}{' '}
                  {craftingReport.missingWildcards.uncommon > 0 && (
                    <span className="text-red-400 font-bold">(Faltam {craftingReport.missingWildcards.uncommon})</span>
                  )}
                </span>
              </div>

              <div className="p-2.5 bg-zinc-950/50 rounded-xl border border-white/[0.04]">
                <span className="text-[10px] text-zinc-400 font-medium block">Comuns</span>
                <span className="text-zinc-200 font-semibold mt-0.5 block">
                  Precisa: {craftingReport.missingByRarity.common}
                </span>
                <span className="text-[10px] text-zinc-400 block mt-0.5">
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

      {/* Key Numbers Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-[#15171e] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-400 block">CMC Médio</span>
          <div className="text-lg font-bold text-white mt-1">
            {analysis.averageCmcWithoutLands}
            <span className="text-xs font-normal text-zinc-500 ml-1">
              ({analysis.averageCmc} c/ terrenos)
            </span>
          </div>
        </div>

        <div className="bg-[#15171e] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-400 block">Terrenos</span>
          <div className="text-lg font-bold text-emerald-400 mt-1">
            {analysis.landCount}
            <span className="text-xs font-normal text-zinc-500 ml-1">
              ({analysis.totalCards > 0 ? Math.round((analysis.landCount / analysis.totalCards) * 100) : 0}%)
            </span>
          </div>
        </div>

        <div className="bg-[#15171e] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-400 block">Criaturas</span>
          <div className="text-lg font-bold text-sky-400 mt-1">
            {analysis.creatureCount}
          </div>
        </div>

        <div className="bg-[#15171e] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] font-medium text-zinc-400 block">Não-Criaturas</span>
          <div className="text-lg font-bold text-violet-400 mt-1">
            {analysis.nonCreatureCount}
          </div>
        </div>
      </div>

      {/* Wildcards Total Card */}
      <div className="bg-[#15171e] border border-white/[0.06] rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Curingas Necessários (Total do Deck)</span>
          </h3>
          <span className="text-xs text-zinc-400">
            {analysis.wildcards.rare + analysis.wildcards.mythic} Raras e Míticas
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
            <span className="text-[10px] font-semibold text-amber-400 block">Míticas</span>
            <span className="text-xl font-bold text-amber-300 mt-0.5 block">{analysis.wildcards.mythic}</span>
          </div>
          <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
            <span className="text-[10px] font-semibold text-amber-300 block">Raras</span>
            <span className="text-xl font-bold text-amber-200 mt-0.5 block">{analysis.wildcards.rare}</span>
          </div>
          <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
            <span className="text-[10px] font-semibold text-sky-400 block">Incomuns</span>
            <span className="text-xl font-bold text-sky-200 mt-0.5 block">{analysis.wildcards.uncommon}</span>
          </div>
          <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
            <span className="text-[10px] font-semibold text-zinc-400 block">Comuns</span>
            <span className="text-xl font-bold text-zinc-200 mt-0.5 block">{analysis.wildcards.common}</span>
          </div>
        </div>
      </div>

      {/* Mana Curve */}
      <div className="bg-[#15171e] border border-white/[0.06] rounded-2xl p-4">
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
                  className="w-full max-w-[32px] rounded-t-md bg-violet-600/80 group-hover:bg-violet-500 transition-colors"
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
      <div className="bg-[#15171e] border border-white/[0.06] rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-zinc-300">
            Fontes de Mana vs. Custo das Mágicas
          </h3>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1 text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Fontes
            </span>
            <span className="flex items-center gap-1 text-violet-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-violet-400" /> Custo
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
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center font-bold text-[9px] ${config.bg}`}>
                      {col}
                    </span>
                    <span className="font-medium text-zinc-300">{config.label}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <span className="text-emerald-400">{sources} fontes</span>
                    <span className="text-zinc-600">/</span>
                    <span className="text-violet-400">{pips} símbolos</span>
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
                      className="bg-violet-500 h-full rounded-full transition-all"
                      style={{ width: `${(pips / maxVal) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
