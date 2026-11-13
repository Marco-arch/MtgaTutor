import React from 'react';
import type { Deck, PlayerCollection } from '../types';
import { analyzeDeck } from '../services/analysisEngine';
import { getPlayerCollection, compareDeckWithCollection } from '../services/collectionStorage';
import { Sparkles, BarChart2, Layers, CheckCircle2, AlertCircle, Database } from 'lucide-react';

interface DeckAnalysisProps {
  deck: Deck;
  collection?: PlayerCollection | null;
  onOpenCollection?: () => void;
}

const COLOR_NAMES: Record<string, { label: string; bg: string; text: string }> = {
  W: { label: 'Branco', bg: 'bg-amber-100 text-amber-950', text: 'text-amber-200' },
  U: { label: 'Azul', bg: 'bg-blue-600 text-white', text: 'text-blue-400' },
  B: { label: 'Preto', bg: 'bg-neutral-800 text-neutral-100', text: 'text-neutral-300' },
  R: { label: 'Vermelho', bg: 'bg-red-600 text-white', text: 'text-red-400' },
  G: { label: 'Verde', bg: 'bg-emerald-600 text-white', text: 'text-emerald-400' },
  C: { label: 'Incolor', bg: 'bg-stone-500 text-white', text: 'text-stone-300' },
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
    <div className="space-y-6">
      {/* Real Collection Crafting Analysis Banner */}
      {collection && craftingReport ? (
        <div
          className={`p-4 rounded-2xl border shadow-lg transition-all ${
            craftingReport.canCraft
              ? 'bg-gradient-to-r from-emerald-950/60 via-neutral-900 to-emerald-950/40 border-emerald-500/50'
              : 'bg-gradient-to-r from-amber-950/60 via-neutral-900 to-amber-950/40 border-amber-500/50'
          }`}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  craftingReport.canCraft
                    ? 'bg-emerald-600 text-white shadow-emerald-900/40 shadow-lg'
                    : 'bg-amber-600 text-white shadow-amber-900/40 shadow-lg'
                }`}
              >
                {craftingReport.canCraft ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <AlertCircle className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                    Seu Acervo MTGA
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      craftingReport.canCraft
                        ? 'bg-emerald-900/70 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-900/70 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {craftingReport.canCraft ? '100% Craftável' : 'Faltam Recursos'}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-white mt-0.5">
                  {craftingReport.canCraft
                    ? 'Você possui cartas e curingas suficientes para montar este deck agora!'
                    : `Faltam curingas no seu inventário para completar esta lista.`}
                </h3>
                <p className="text-xs text-neutral-300 mt-1">
                  Você já tem <strong>{craftingReport.ownedDeckCards}</strong> de{' '}
                  <strong>{craftingReport.totalDeckCards}</strong> cartas{' '}
                  <span className="text-neutral-400">
                    (
                    {craftingReport.totalDeckCards > 0
                      ? Math.round(
                          (craftingReport.ownedDeckCards / craftingReport.totalDeckCards) * 100
                        )
                      : 100}
                    % do deck já pronto)
                  </span>
                  .
                </p>
              </div>
            </div>

            {onOpenCollection && (
              <button
                onClick={onOpenCollection}
                className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 rounded-xl text-xs font-bold shrink-0 transition-colors"
              >
                Ver Meu Acervo
              </button>
            )}
          </div>

          {/* Missing Wildcards Breakdown */}
          {craftingReport.missingDeckCards > 0 && (
            <div className="mt-3 pt-3 border-t border-neutral-800/80 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2 bg-neutral-950/60 rounded-lg border border-neutral-800">
                <span className="text-[10px] text-amber-400 font-bold uppercase block">Míticas</span>
                <span className="text-neutral-300 font-semibold">
                  Precisa: <strong>{craftingReport.missingByRarity.mythic}</strong>
                </span>
                <span className="text-[10px] text-neutral-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.mythic}{' '}
                  {craftingReport.missingWildcards.mythic > 0 ? (
                    <span className="text-red-400 font-bold">
                      (Faltam {craftingReport.missingWildcards.mythic})
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-bold">(OK)</span>
                  )}
                </span>
              </div>

              <div className="p-2 bg-neutral-950/60 rounded-lg border border-neutral-800">
                <span className="text-[10px] text-amber-300 font-bold uppercase block">Raras</span>
                <span className="text-neutral-300 font-semibold">
                  Precisa: <strong>{craftingReport.missingByRarity.rare}</strong>
                </span>
                <span className="text-[10px] text-neutral-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.rare}{' '}
                  {craftingReport.missingWildcards.rare > 0 ? (
                    <span className="text-red-400 font-bold">
                      (Faltam {craftingReport.missingWildcards.rare})
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-bold">(OK)</span>
                  )}
                </span>
              </div>

              <div className="p-2 bg-neutral-950/60 rounded-lg border border-neutral-800">
                <span className="text-[10px] text-sky-400 font-bold uppercase block">Incomuns</span>
                <span className="text-neutral-300 font-semibold">
                  Precisa: <strong>{craftingReport.missingByRarity.uncommon}</strong>
                </span>
                <span className="text-[10px] text-neutral-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.uncommon}{' '}
                  {craftingReport.missingWildcards.uncommon > 0 ? (
                    <span className="text-red-400 font-bold">
                      (Faltam {craftingReport.missingWildcards.uncommon})
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-bold">(OK)</span>
                  )}
                </span>
              </div>

              <div className="p-2 bg-neutral-950/60 rounded-lg border border-neutral-800">
                <span className="text-[10px] text-neutral-400 font-bold uppercase block">Comuns</span>
                <span className="text-neutral-300 font-semibold">
                  Precisa: <strong>{craftingReport.missingByRarity.common}</strong>
                </span>
                <span className="text-[10px] text-neutral-400 block mt-0.5">
                  Saldo: {craftingReport.inventoryAvailable.common}{' '}
                  {craftingReport.missingWildcards.common > 0 ? (
                    <span className="text-red-400 font-bold">
                      (Faltam {craftingReport.missingWildcards.common})
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-bold">(OK)</span>
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Prompt to sync collection if not synced */
        onOpenCollection && (
          <div className="p-3.5 bg-neutral-900/70 border border-neutral-800 rounded-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <span className="text-xs font-bold text-white block">
                  Quer saber se você pode montar este deck no seu Arena?
                </span>
                <span className="text-[11px] text-neutral-400">
                  Sincronize seu Player.log para cruzar suas cartas e curingas reais com esta lista.
                </span>
              </div>
            </div>
            <button
              onClick={onOpenCollection}
              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold shrink-0 transition-colors shadow-md"
            >
              Sincronizar
            </button>
          </div>
        )
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
            CMC Médio (s/ Terrenos)
          </span>
          <div className="text-xl font-black text-purple-400 mt-1 flex items-baseline gap-1">
            {analysis.averageCmcWithoutLands}
            <span className="text-xs font-normal text-neutral-500">
              ({analysis.averageCmc} c/ lands)
            </span>
          </div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
            Terrenos
          </span>
          <div className="text-xl font-black text-emerald-400 mt-1 flex items-baseline gap-1">
            {analysis.landCount}
            <span className="text-xs font-normal text-neutral-500">
              ({analysis.totalCards > 0 ? Math.round((analysis.landCount / analysis.totalCards) * 100) : 0}%)
            </span>
          </div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
            Criaturas
          </span>
          <div className="text-xl font-black text-blue-400 mt-1">
            {analysis.creatureCount}
          </div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
            Não-Criaturas
          </span>
          <div className="text-xl font-black text-amber-400 mt-1">
            {analysis.nonCreatureCount}
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-br from-neutral-900 via-neutral-900 to-purple-950/30 border border-purple-900/40 rounded-2xl p-4 shadow-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Custo de Curingas no MTGA (Wildcards)
            </h3>
          </div>
          <span className="text-xs text-neutral-400">
            Total Raras/Míticas: <strong className="text-purple-300 font-bold">{analysis.wildcards.rare + analysis.wildcards.mythic}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 bg-neutral-950/70 border border-amber-500/30 rounded-xl text-center">
            <span className="text-[11px] font-bold text-amber-400 uppercase block">Míticas</span>
            <span className="text-2xl font-black text-amber-300">{analysis.wildcards.mythic}</span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">Mythic Wildcards</span>
          </div>

          <div className="p-3 bg-neutral-950/70 border border-amber-300/30 rounded-xl text-center">
            <span className="text-[11px] font-bold text-amber-200 uppercase block">Raras</span>
            <span className="text-2xl font-black text-amber-100">{analysis.wildcards.rare}</span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">Rare Wildcards</span>
          </div>

          <div className="p-3 bg-neutral-950/70 border border-sky-400/30 rounded-xl text-center">
            <span className="text-[11px] font-bold text-sky-400 uppercase block">Incomuns</span>
            <span className="text-2xl font-black text-sky-200">{analysis.wildcards.uncommon}</span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">Uncommon Wildcards</span>
          </div>

          <div className="p-3 bg-neutral-950/70 border border-neutral-700 rounded-xl text-center">
            <span className="text-[11px] font-bold text-neutral-300 uppercase block">Comuns</span>
            <span className="text-2xl font-black text-neutral-200">{analysis.wildcards.common}</span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">
              +{analysis.wildcards.basicLands} Terrenos Básicos Grátis
            </span>
          </div>
        </div>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-purple-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Curva de Mana (Sem Terrenos)
            </h3>
          </div>
          <span className="text-xs text-neutral-400">
            Total Mágicas: {analysis.totalCards - analysis.landCount}
          </span>
        </div>

        <div className="flex items-end justify-between gap-2 h-44 pt-6 px-2">
          {analysis.manaCurve.map(item => {
            const heightPercent = Math.max((item.count / maxCurveCount) * 100, item.count > 0 ? 12 : 2);
            return (
              <div key={item.cmc} className="flex-1 flex flex-col items-center h-full justify-end group">
                <span className="text-xs font-bold text-neutral-300 mb-1 group-hover:text-purple-400 transition-colors">
                  {item.count}
                </span>
                <div
                  className="w-full max-w-[34px] rounded-t-lg bg-gradient-to-t from-purple-800 to-purple-500 group-hover:from-purple-700 group-hover:to-purple-400 transition-all shadow-sm"
                  style={{ height: `${heightPercent}%` }}
                />
                <span className="text-xs font-semibold text-neutral-400 mt-2">
                  {item.cmc === 7 ? '7+' : item.cmc}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Balanço de Cores: Fontes vs. Custo das Mágicas
            </h3>
          </div>
        </div>

        <div className="space-y-3.5">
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
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] ${config.bg}`}>
                      {col}
                    </span>
                    <span className="font-semibold text-neutral-200">{config.label}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="text-emerald-400 font-semibold">{sources} fontes</span>
                    <span className="text-neutral-500">|</span>
                    <span className="text-purple-400 font-semibold">{pips} símbolos</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 h-2.5">
                  <div className="bg-neutral-800 rounded-full overflow-hidden flex justify-end">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all"
                      style={{ width: `${(sources / maxVal) * 100}%` }}
                      title={`${sources} fontes produzidas`}
                    />
                  </div>
                  <div className="bg-neutral-800 rounded-full overflow-hidden">
                    <div
                      className="bg-purple-500 h-full rounded-full transition-all"
                      style={{ width: `${(pips / maxVal) * 100}%` }}
                      title={`${pips} símbolos de mana exigidos`}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 shadow-sm">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-3">
          Divisão por Tipo de Carta
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {analysis.typeBreakdown.map(item => (
            <div key={item.type} className="p-3 bg-neutral-950/60 border border-neutral-800/80 rounded-xl">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-300">
                <span>{item.type}</span>
                <span className="text-purple-400">{item.count}</span>
              </div>
              <div className="w-full bg-neutral-800 h-1.5 rounded-full mt-2 overflow-hidden">
                <div
                  className="bg-purple-500 h-full rounded-full"
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
              <span className="text-[10px] text-neutral-500 block mt-1">
                {item.percentage}% do deck
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
