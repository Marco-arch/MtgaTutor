import React from 'react';
import { X, Dices, RotateCcw, Skull, Zap, Crown, Heart } from 'lucide-react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface LifeCounterModalProps {
  onClose: () => void;
}

interface PlayerLifeState {
  name: string;
  life: number;
  commanderDamage: number;
  poison: number;
  energy: number;
}

export const LifeCounterModal: React.FC<LifeCounterModalProps> = ({ onClose }) => {
  useModalScrollLock(true);
  const [startingLife, setStartingLife] = React.useState<20 | 25 | 40>(25);
  const [players, setPlayers] = React.useState<[PlayerLifeState, PlayerLifeState]>([
    { name: 'Você', life: 25, commanderDamage: 0, poison: 0, energy: 0 },
    { name: 'Oponente', life: 25, commanderDamage: 0, poison: 0, energy: 0 },
  ]);
  const [d20Result, setD20Result] = React.useState<number | null>(null);

  const resetGame = (baseLife = startingLife) => {
    setStartingLife(baseLife);
    setPlayers([
      { name: 'Você', life: baseLife, commanderDamage: 0, poison: 0, energy: 0 },
      { name: 'Oponente', life: baseLife, commanderDamage: 0, poison: 0, energy: 0 },
    ]);
    setD20Result(null);
  };

  const adjust = (
    idx: 0 | 1,
    field: 'life' | 'commanderDamage' | 'poison' | 'energy',
    delta: number
  ) => {
    setPlayers((prev) => {
      const copy: [PlayerLifeState, PlayerLifeState] = [{ ...prev[0] }, { ...prev[1] }];
      const nextVal = copy[idx][field] + delta;
      copy[idx][field] = field === 'life' ? nextVal : Math.max(0, nextVal);
      return copy;
    });
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/90 backdrop-blur-xs touch-none">
      <div
        className="relative w-full max-w-2xl max-h-[94vh] flex flex-col bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-neutral-200 overscroll-contain touch-pan-y"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-neutral-950/90 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-rose-400" />
            <h2 className="text-base font-bold text-white">Contador de Vida & Marcadores</h2>
          </div>

          <div className="flex items-center gap-1.5">
            {([20, 25, 40] as const).map((hp) => (
              <button
                key={hp}
                type="button"
                onClick={() => resetGame(hp)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                  startingLife === hp
                    ? 'bg-rose-600 border-rose-500 text-white'
                    : 'bg-neutral-800 border-neutral-700 text-neutral-300 hover:bg-neutral-700'
                }`}
              >
                {hp} HP
              </button>
            ))}
            <button
              type="button"
              onClick={() => setD20Result(Math.floor(Math.random() * 20) + 1)}
              className="px-2.5 py-1 rounded-lg bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold flex items-center gap-1"
            >
              <Dices className="w-3.5 h-3.5" />
              <span>{d20Result !== null ? `D20: ${d20Result}` : 'D20'}</span>
            </button>
            <button
              type="button"
              onClick={() => resetGame(startingLife)}
              title="Reiniciar partida"
              className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-neutral-800 text-neutral-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([0, 1] as const).map((idx) => {
            const p = players[idx];
            const isDead = p.life <= 0 || p.poison >= 10 || p.commanderDamage >= 21;
            return (
              <div
                key={idx}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 ${
                  idx === 0
                    ? 'bg-gradient-to-b from-accent-950/40 to-neutral-950 border-accent-500/30'
                    : 'bg-gradient-to-b from-rose-950/40 to-neutral-950 border-rose-500/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                    {p.name}
                  </span>
                  {isDead && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                      Derrotado
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjust(idx, 'life', -1)}
                      className="w-12 h-11 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-lg font-bold active:scale-95"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() => adjust(idx, 'life', -5)}
                      className="w-12 h-9 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-rose-300 text-xs font-bold active:scale-95"
                    >
                      -5
                    </button>
                  </div>

                  <div className="text-5xl font-black text-white tabular-nums select-none">
                    {p.life}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjust(idx, 'life', 1)}
                      className="w-12 h-11 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-lg font-bold active:scale-95"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      onClick={() => adjust(idx, 'life', 5)}
                      className="w-12 h-9 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-emerald-300 text-xs font-bold active:scale-95"
                    >
                      +5
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/[0.06] text-[11px]">
                  <div className="p-2 rounded-xl bg-neutral-900/80 border border-white/[0.05] text-center space-y-1">
                    <div className="text-accent-300 font-semibold flex items-center justify-center gap-1">
                      <Crown className="w-3 h-3" />
                      <span>Cmd</span>
                    </div>
                    <div className="font-bold text-white">{p.commanderDamage}</div>
                    <div className="flex justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => adjust(idx, 'commanderDamage', -1)}
                        className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-300"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => adjust(idx, 'commanderDamage', 1)}
                        className="px-2 py-0.5 rounded bg-neutral-800 text-accent-300"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-neutral-900/80 border border-white/[0.05] text-center space-y-1">
                    <div className="text-emerald-300 font-semibold flex items-center justify-center gap-1">
                      <Skull className="w-3 h-3" />
                      <span>Veneno</span>
                    </div>
                    <div className="font-bold text-white">{p.poison}</div>
                    <div className="flex justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => adjust(idx, 'poison', -1)}
                        className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-300"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => adjust(idx, 'poison', 1)}
                        className="px-2 py-0.5 rounded bg-neutral-800 text-emerald-300"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-neutral-900/80 border border-white/[0.05] text-center space-y-1">
                    <div className="text-sky-300 font-semibold flex items-center justify-center gap-1">
                      <Zap className="w-3 h-3" />
                      <span>Energia</span>
                    </div>
                    <div className="font-bold text-white">{p.energy}</div>
                    <div className="flex justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => adjust(idx, 'energy', -1)}
                        className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-300"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => adjust(idx, 'energy', 1)}
                        className="px-2 py-0.5 rounded bg-neutral-800 text-sky-300"
                      >
                        +
                      </button>
                    </div>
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
