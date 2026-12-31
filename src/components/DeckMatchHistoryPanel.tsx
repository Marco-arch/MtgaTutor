import React, { useEffect, useState } from 'react';
import type { Deck, MatchHistoryStoreData } from '../types';
import {
  addManualMatchRecord,
  deleteMatchRecord,
  getDeckMatchStats,
  loadMatchHistoryStore,
} from '../services/matchHistoryStorage';
import { ManaIcon } from './ManaSymbols';
import { Check, Plus, Swords, Trash2, Trophy } from 'lucide-react';
import { APP_LOCALE, RESULT_LETTERS } from '../i18n/lang';

interface DeckMatchHistoryPanelProps {
  deck: Deck;
}

const OPPONENT_COLORS = [
  { id: 'W', label: 'Branco' },
  { id: 'U', label: 'Azul' },
  { id: 'B', label: 'Preto' },
  { id: 'R', label: 'Vermelho' },
  { id: 'G', label: 'Verde' },
  { id: 'C', label: 'Incolor' },
];

export const DeckMatchHistoryPanel: React.FC<DeckMatchHistoryPanelProps> = ({ deck }) => {
  const [store, setStore] = useState<MatchHistoryStoreData>(() => loadMatchHistoryStore());
  const [result, setResult] = useState<'win' | 'loss' | 'draw'>('win');
  const [oppColors, setOppColors] = useState<string[]>([]);
  const [oppName, setOppName] = useState('');
  const [oppCommander, setOppCommander] = useState('');
  const [onPlay, setOnPlay] = useState<boolean | undefined>(undefined);
  const [turns, setTurns] = useState('');
  const [notes, setNotes] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<MatchHistoryStoreData>).detail;
      setStore(detail || loadMatchHistoryStore());
    };
    window.addEventListener('mtga_matches_updated', onUpdate);
    return () => window.removeEventListener('mtga_matches_updated', onUpdate);
  }, []);

  const stats = getDeckMatchStats(deck, store);

  const toggleColor = (col: string) => {
    setOppColors((prev) => (prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = addManualMatchRecord({
      deck,
      result,
      opponentName: oppName,
      opponentColors: oppColors,
      opponentCommander: oppCommander,
      onPlay,
      turns: turns ? Number(turns) : undefined,
      notes,
    });
    setStore(updated);
    setOppName('');
    setOppCommander('');
    setOppColors([]);
    setOnPlay(undefined);
    setTurns('');
    setNotes('');
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1800);
  };

  const handleQuickLog = (quickResult: 'win' | 'loss') => {
    const updated = addManualMatchRecord({
      deck,
      result: quickResult,
    });
    setStore(updated);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-surface border border-white/[0.06] rounded-2xl p-3.5">
          <div className="text-[11px] text-zinc-400 font-medium flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-accent-400" />
            <span>Winrate do Deck</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold ${
                stats.winratePct === null
                  ? 'text-zinc-500'
                  : stats.winratePct >= 55
                    ? 'text-emerald-400'
                    : stats.winratePct >= 45
                      ? 'text-accent-300'
                      : 'text-rose-400'
              }`}
            >
              {stats.winratePct !== null ? `${stats.winratePct}%` : '—'}
            </span>
            <span className="text-xs text-zinc-400">
              ({stats.wins}{RESULT_LETTERS.win} - {stats.losses}{RESULT_LETTERS.loss}{stats.draws > 0 ? ` - ${stats.draws}${RESULT_LETTERS.draw}` : ''})
            </span>
          </div>
        </div>

        <div className="bg-surface border border-white/[0.06] rounded-2xl p-3.5">
          <div className="text-[11px] text-zinc-400 font-medium">Começando (On the Play)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold text-white">
              {stats.onPlayWinratePct !== null ? `${stats.onPlayWinratePct}%` : '—'}
            </span>
            <span className="text-xs text-zinc-500">
              {stats.onPlayTotal > 0 ? `${stats.onPlayWins}/${stats.onPlayTotal} vitórias` : 'Sem dados'}
            </span>
          </div>
        </div>

        <div className="bg-surface border border-white/[0.06] rounded-2xl p-3.5">
          <div className="text-[11px] text-zinc-400 font-medium">Comprando (On the Draw)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold text-white">
              {stats.onDrawWinratePct !== null ? `${stats.onDrawWinratePct}%` : '—'}
            </span>
            <span className="text-xs text-zinc-500">
              {stats.onDrawTotal > 0 ? `${stats.onDrawWins}/${stats.onDrawTotal} vitórias` : 'Sem dados'}
            </span>
          </div>
        </div>

        <div className="bg-surface border border-white/[0.06] rounded-2xl p-3.5">
          <div className="text-[11px] text-zinc-400 font-medium">Última Atividade no Arena</div>
          <div className="mt-1">
            <div className="text-sm font-bold text-zinc-100 truncate">
              {stats.lastPlayedIso
                ? new Date(stats.lastPlayedIso).toLocaleDateString(APP_LOCALE, {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Sem registro'}
            </div>
            {stats.lastEventName && (
              <div className="text-[11px] text-accent-300/80 truncate">{stats.lastEventName}</div>
            )}
          </div>
        </div>
      </div>

      {/* Matchups by Opponent Color */}
      {Object.keys(stats.byOpponentColor).length > 0 && (
        <div className="bg-surface border border-white/[0.06] rounded-2xl p-3.5 space-y-2.5">
          <h3 className="text-xs font-bold text-white">Desempenho contra Cores do Oponente</h3>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {OPPONENT_COLORS.map(({ id, label }) => {
              const st = stats.byOpponentColor[id];
              if (!st) return null;
              return (
                <div
                  key={id}
                  className="bg-zinc-900/80 border border-white/[0.06] rounded-xl p-2.5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-1.5">
                    <ManaIcon color={id} size="sm" />
                    <span className="text-xs text-zinc-300 font-medium">{label}</span>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-xs font-bold ${
                        st.winratePct >= 55
                          ? 'text-emerald-400'
                          : st.winratePct >= 45
                            ? 'text-accent-300'
                            : 'text-rose-400'
                      }`}
                    >
                      {st.winratePct}%
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {st.wins}{RESULT_LETTERS.win}-{st.losses}{RESULT_LETTERS.loss}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick 1-Tap & Detailed Match Logger */}
      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-white/[0.06] rounded-2xl p-4 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-emerald-400" />
              <span>Registrar Partida (Celular ou Manual)</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Partidas no PC são capturadas pelo <code className="text-zinc-200">MtgaTutor-Sync</code>; no celular você também pode anotar com 1 toque:
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleQuickLog('win')}
              className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+1 Vitória Rápida</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickLog('loss')}
              className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+1 Derrota Rápida</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-white/[0.05]">
          {/* Result selector */}
          <div className="sm:col-span-4 flex bg-zinc-950 p-1 rounded-xl border border-white/[0.06] text-xs font-semibold">
            {(
              [
                { id: 'win', label: 'Vitória', active: 'bg-emerald-600 text-white' },
                { id: 'loss', label: 'Derrota', active: 'bg-rose-600 text-white' },
                { id: 'draw', label: 'Empate', active: 'bg-zinc-700 text-white' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setResult(opt.id)}
                className={`flex-1 py-1.5 rounded-lg transition-colors ${
                  result === opt.id ? opt.active : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Play / Draw */}
          <div className="sm:col-span-4 flex bg-zinc-950 p-1 rounded-xl border border-white/[0.06] text-xs font-medium">
            <button
              type="button"
              onClick={() => setOnPlay(onPlay === true ? undefined : true)}
              className={`flex-1 py-1.5 rounded-lg transition-colors ${
                onPlay === true ? 'bg-accent-400 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Comecei (Play)
            </button>
            <button
              type="button"
              onClick={() => setOnPlay(onPlay === false ? undefined : false)}
              className={`flex-1 py-1.5 rounded-lg transition-colors ${
                onPlay === false ? 'bg-accent-400 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Comprei (Draw)
            </button>
          </div>

          {/* Opponent colors */}
          <div className="sm:col-span-4 flex items-center justify-between bg-zinc-950 px-2.5 py-1 rounded-xl border border-white/[0.06]">
            <span className="text-[11px] text-zinc-400">Cores Op.:</span>
            <div className="flex items-center gap-1">
              {OPPONENT_COLORS.map((c) => {
                const active = oppColors.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleColor(c.id)}
                    className={`p-1 rounded-full transition-all ${
                      active ? 'ring-2 ring-accent-400 scale-110 bg-white/10' : 'opacity-45 hover:opacity-80'
                    }`}
                    title={c.label}
                  >
                    <ManaIcon color={c.id} size="sm" />
                  </button>
                );
              })}
            </div>
          </div>

          <input
            type="text"
            value={oppCommander}
            onChange={(e) => setOppCommander(e.target.value)}
            placeholder="Comandante ou Arquétipo do Oponente (opcional)"
            className="sm:col-span-5 bg-zinc-950 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-accent-500"
          />

          <input
            type="text"
            value={oppName}
            onChange={(e) => setOppName(e.target.value)}
            placeholder="Nome do oponente (opcional)"
            className="sm:col-span-3 bg-zinc-950 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-accent-500"
          />

          <input
            type="number"
            min={1}
            max={50}
            value={turns}
            onChange={(e) => setTurns(e.target.value)}
            placeholder="Turnos"
            className="sm:col-span-2 bg-zinc-950 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-accent-500"
          />

          <button
            type="submit"
            className="sm:col-span-2 py-2 px-3 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            {justSaved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{justSaved ? 'Salvo!' : 'Salvar'}</span>
          </button>
        </div>
      </form>

      {/* Match History List */}
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-white">
            Histórico de Partidas ({stats.recentMatches.length})
          </h3>
        </div>

        {stats.recentMatches.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            Nenhuma partida individual registrada para <strong>{deck.name}</strong> ainda. Use os botões acima ou jogue com o <code className="text-zinc-400">MtgaTutor-Sync</code> aberto no PC.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {stats.recentMatches.map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-md font-bold text-[11px] uppercase shrink-0 ${
                      m.result === 'win'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : m.result === 'loss'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {m.result === 'win' ? 'Vitória' : m.result === 'loss' ? 'Derrota' : 'Empate'}
                  </span>

                  {m.opponentColors && m.opponentColors.length > 0 && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      {m.opponentColors.map((col) => (
                        <ManaIcon key={col} color={col} size="sm" />
                      ))}
                    </div>
                  )}

                  <div className="truncate">
                    <span className="font-semibold text-zinc-200">
                      {m.opponentCommander || m.opponentName || m.eventName || 'Partida Arena'}
                    </span>
                    {m.opponentCommander && m.opponentName && (
                      <span className="text-zinc-500 ml-1.5">({m.opponentName})</span>
                    )}
                    {m.onPlay !== undefined && (
                      <span className="ml-2 text-[11px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                        {m.onPlay ? 'Play' : 'Draw'}
                      </span>
                    )}
                    {m.turns && (
                      <span className="ml-1.5 text-[11px] text-zinc-500">• T{m.turns}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-zinc-500">
                    {new Date(m.timestamp).toLocaleDateString(APP_LOCALE, {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStore(deleteMatchRecord(m.id))}
                    className="p-1 text-zinc-500 hover:text-rose-400 rounded transition-colors"
                    title="Remover partida"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
