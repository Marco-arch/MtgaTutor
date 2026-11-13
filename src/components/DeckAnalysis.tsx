import React from 'react';
import type { Deck } from '../types';
import { analyzeDeck } from '../services/analysisEngine';
import { Sparkles, BarChart2, Layers } from 'lucide-react';

interface DeckAnalysisProps {
  deck: Deck;
}

const COLOR_NAMES: Record<string, { label: string; bg: string; text: string }> = {
  W: { label: 'Branco', bg: 'bg-amber-100 text-amber-950', text: 'text-amber-200' },
  U: { label: 'Azul', bg: 'bg-blue-600 text-white', text: 'text-blue-400' },
  B: { label: 'Preto', bg: 'bg-neutral-800 text-neutral-100', text: 'text-neutral-300' },
  R: { label: 'Vermelho', bg: 'bg-red-600 text-white', text: 'text-red-400' },
  G: { label: 'Verde', bg: 'bg-emerald-600 text-white', text: 'text-emerald-400' },
  C: { label: 'Incolor', bg: 'bg-stone-500 text-white', text: 'text-stone-300' },
};

export const DeckAnalysis: React.FC<DeckAnalysisProps> = ({ deck }) => {
  const analysis = React.useMemo(() => analyzeDeck(deck), [deck]);

  const maxCurveCount = Math.max(...analysis.manaCurve.map(c => c.count), 1);

  return (
    <div className="space-y-6">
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
