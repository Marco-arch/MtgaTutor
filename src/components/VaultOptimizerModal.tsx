import React from 'react';
import { X, KeyRound, Loader2, Wifi, Sparkles } from 'lucide-react';
import type { PlayerCollection } from '../types';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import {
  analyzeVaultBySet,
  ARENA_STORE_SETS,
  type SetVaultAnalysis,
} from '../services/vaultOptimizer';

interface VaultOptimizerModalProps {
  collection: PlayerCollection | null;
  onClose: () => void;
  onOpenCollection: () => void;
}

export const VaultOptimizerModal: React.FC<VaultOptimizerModalProps> = ({
  collection,
  onClose,
  onOpenCollection,
}) => {
  useModalScrollLock(true);
  const [results, setResults] = React.useState<SetVaultAnalysis[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [progress, setProgress] = React.useState({ current: 0, total: ARENA_STORE_SETS.length });

  React.useEffect(() => {
    if (!collection || collection.totalUniqueCards === 0) return;

    let cancelled = false;
    setIsLoading(true);
    analyzeVaultBySet(collection, (current, total) => {
      if (!cancelled) setProgress({ current, total });
    })
      .then(res => {
        if (!cancelled) setResults(res);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [collection]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const currentVault = collection?.inventory.vaultProgress ?? 0;

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto touch-none">
      <div onClick={e => e.stopPropagation()} className="bg-surface border border-white/[0.08] rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto overscroll-contain touch-pan-y">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-accent-400" />
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">
                Otimizador de Vault (Cofre)
              </h2>
              <p className="text-[11px] text-zinc-400">
                Descubra qual coleção dá mais % de Cofre por pack aberto
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto space-y-4">
          {!collection || collection.totalUniqueCards === 0 ? (
            <div className="p-6 bg-zinc-900/50 border border-white/[0.06] rounded-xl text-center space-y-3">
              <KeyRound className="w-8 h-8 text-zinc-500 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white">Acervo não sincronizado</h3>
                <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                  Sincronize seu <code className="text-zinc-300">Player.log</code> com o PC para analisarmos suas cópias 4x de comuns e incomuns em cada coleção.
                </p>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenCollection();
                }}
                className="px-4 py-2 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>Conectar PC Sync</span>
              </button>
            </div>
          ) : (
            <>
              {/* Current Vault Status */}
              <div className="p-3 bg-elevated border border-white/[0.07] rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 font-medium">Progresso Atual do Cofre</span>
                  <span className="font-bold text-accent-300">{currentVault}% / 100%</span>
                </div>
                <div className="w-full h-2 bg-black/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, currentVault)}%` }}
                  />
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Cada 5ª cópia Comum dá +0,1% e Incomum dá +0,3% (máximo teórico de 1,10% por booster).
                </p>
              </div>

              {isLoading ? (
                <div className="py-10 flex flex-col items-center justify-center space-y-2 text-zinc-400">
                  <Loader2 className="w-6 h-6 text-accent-400 animate-spin" />
                  <span className="text-xs">
                    Analisando coleções no Scryfall ({progress.current}/{progress.total})...
                  </span>
                </div>
              ) : (
                <div className="space-y-2">
                  {results.map((item, idx) => (
                    <div
                      key={item.setCode}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        idx === 0
                          ? 'bg-accent-950/30 border-accent-500/35'
                          : 'bg-zinc-900/50 border-white/[0.05]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                              idx === 0
                                ? 'bg-accent-400 text-zinc-950'
                                : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            #{idx + 1} {item.setCode}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">
                            {item.setName}
                          </span>
                          {idx === 0 && (
                            <Sparkles className="w-3.5 h-3.5 text-accent-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-1 flex items-center gap-3">
                          <span>
                            Comuns 4x: <strong className="text-zinc-200">{item.commonsAt4x}/{item.totalCommons}</strong>
                          </span>
                          <span>
                            Incomuns 4x: <strong className="text-zinc-200">{item.uncommonsAt4x}/{item.totalUncommons}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-sm font-bold block ${
                            idx === 0 ? 'text-emerald-400' : 'text-zinc-200'
                          }`}
                        >
                          +{item.vaultPercentPerPack.toFixed(2)}%
                        </span>
                        <span className="text-[11px] text-zinc-500 block">
                          {item.packsToCompleteVault !== null
                            ? item.packsToCompleteVault === 0
                              ? 'Cofre pronto!'
                              : `~${item.packsToCompleteVault} packs p/ 100%`
                            : 'por pack'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
