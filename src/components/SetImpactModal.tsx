import React, { useEffect, useState } from 'react';
import type { Deck } from '../types';
import type { ScryfallSetInfo } from '../services/scryfallSets';
import { analyzeSetImpact, fetchSetCards, markSetSeen, recentArenaSets, type DeckImpact } from '../services/setImpact';
import { CardImage } from './CardImage';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { X, Newspaper, Loader2, ArrowRight, ShieldCheck } from 'lucide-react';

interface Props {
  decks: Deck[];
  onClose: () => void;
  onOpenDeck?: (deck: Deck) => void;
}

export const SetImpactModal: React.FC<Props> = ({ decks, onClose, onOpenDeck }) => {
  useModalScrollLock(true);
  const [sets, setSets] = useState<ScryfallSetInfo[]>([]);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<DeckImpact[] | null>(null);
  const [cardCount, setCardCount] = useState(0);

  useEffect(() => {
    recentArenaSets()
      .then((list) => {
        setSets(list);
        if (list[0]) setCode(list[0].code);
      })
      .catch(() => setError('Não foi possível listar as coleções (sem conexão?).'));
  }, []);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setReport(null);
    fetchSetCards(code)
      .then((cards) => {
        if (cancelled) return;
        setCardCount(cards.length);
        setReport(analyzeSetImpact(decks, cards));
        markSetSeen(code);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'Erro ao carregar a coleção.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [code, decks]);

  const withHits = report?.filter((r) => r.hits.length) ?? [];
  const held = report?.filter((r) => !r.hits.length) ?? [];
  const setName = sets.find((s) => s.code === code)?.name ?? code;

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 touch-none">
      <div onClick={(e) => e.stopPropagation()} className="bg-surface border border-white/[0.1] rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden overscroll-contain touch-pan-y">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Newspaper className="w-5 h-5 text-accent-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Impacto da coleção nos seus decks</h3>
              <p className="text-[11px] text-zinc-400">Cada carta nova é comparada com as mais fracas de cada deck.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {sets.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => setCode(s.code)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                  code === s.code ? 'bg-accent-500/20 border-accent-500/50 text-accent-200' : 'bg-zinc-900 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
                title={s.released_at}
              >
                {s.name}
              </button>
            ))}
          </div>

          {loading && (
            <div className="py-10 flex flex-col items-center gap-2 text-xs text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-accent-400" />
              Lendo as cartas de {setName}...
            </div>
          )}
          {error && <p className="text-xs text-rose-400">{error}</p>}

          {report && !loading && cardCount === 0 && (
            <p className="text-xs text-zinc-400 py-4 text-center">{setName} não tem cartas no Arena.</p>
          )}

          {report && !loading && cardCount > 0 && (
            <>
              <p className="text-xs text-zinc-300">
                {withHits.reduce((s, r) => s + r.hits.length, 0)} cartas valem um teste em {withHits.length} deck(s).
                {held.length > 0 && ` Os outros ${held.length} seguem firmes.`}
              </p>

              {withHits.map(({ deck, hits }) => (
                <div key={deck.id} className="bg-zinc-900/60 border border-white/[0.06] rounded-xl p-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => onOpenDeck?.(deck)}
                    className="text-xs font-bold text-white hover:text-accent-300 text-left"
                  >
                    {deck.name}
                  </button>
                  {hits.map((h) => (
                    <div key={h.card.id} className="flex items-center gap-2.5 text-xs">
                      <CardImage card={h.card} alt={h.card.name} className="w-9 h-12 rounded object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-emerald-300 truncate">{h.card.name}</div>
                        <div className="text-[11px] text-zinc-400">{h.reason}</div>
                      </div>
                      {h.replaces && (
                        <>
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                          <span className="text-[11px] text-rose-300 truncate max-w-[8rem]">{h.replaces.name}</span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ))}

              {held.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Sem mudanças sugeridas
                  </div>
                  <p className="text-[11px] text-zinc-500">{held.map((r) => r.deck.name).join(' · ')}</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
