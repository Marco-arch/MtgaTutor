import React from 'react';
import type { Deck, MTGAFormat } from '../types';
import { parseAndBuildDeck } from '../services/deckParser';
import { importFromMoxfieldUrl } from '../services/moxfieldImporter';
import { FORMAT_OPTIONS } from './FormatPills';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { X, Link2, FileText, Loader2, Sparkles, AlertCircle } from 'lucide-react';

interface ImportModalProps {
  onClose: () => void;
  onDeckCreated: (deck: Deck) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ onClose, onDeckCreated }) => {
  useModalScrollLock(true);
  const [tab, setTab] = React.useState<'moxfield' | 'text'>('moxfield');
  const [deckName, setDeckName] = React.useState('');
  const [format, setFormat] = React.useState<MTGAFormat>('brawl');
  const [moxfieldUrl, setMoxfieldUrl] = React.useState('');
  const [rawText, setRawText] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [progress, setProgress] = React.useState({ current: 0, total: 0 });
  const [error, setError] = React.useState<string | null>(null);

  const handleImportMoxfield = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moxfieldUrl.trim()) return;

    setLoading(true);
    setError(null);
    setProgress({ current: 0, total: 0 });

    try {
      const deck = await importFromMoxfieldUrl(moxfieldUrl.trim(), (current, total) => {
        setProgress({ current, total });
      });
      if (deckName.trim()) {
        deck.name = deckName.trim();
      }
      onDeckCreated(deck);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Falha ao importar deck do Moxfield.');
    } finally {
      setLoading(false);
    }
  };

  const handleImportText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;

    setLoading(true);
    setError(null);
    setProgress({ current: 0, total: 0 });

    try {
      const name = deckName.trim() || 'Novo Deck MTGA';
      const deck = await parseAndBuildDeck(name, rawText, format, (current, total) => {
        setProgress({ current, total });
      });
      onDeckCreated(deck);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Falha ao processar texto do deck.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xs animate-in fade-in duration-150 touch-none">
      <div 
        className="relative w-full max-w-xl max-h-[92vh] flex flex-col bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-neutral-200 overscroll-contain touch-pan-y"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 bg-neutral-950/80 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-accent-400" />
            <h2 className="text-base font-bold text-white">Importar ou Criar Deck</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-neutral-800/80 text-neutral-400 hover:text-white hover:bg-neutral-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-neutral-800 bg-neutral-950/40">
          <button
            onClick={() => { setTab('moxfield'); setError(null); }}
            className={`flex-1 py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 border-b-2 transition-all ${
              tab === 'moxfield'
                ? 'border-accent-500 text-accent-300 bg-accent-950/20'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Link2 className="w-4 h-4" />
            Link do Moxfield
          </button>
          <button
            onClick={() => { setTab('text'); setError(null); }}
            className={`flex-1 py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 border-b-2 transition-all ${
              tab === 'text'
                ? 'border-accent-500 text-accent-300 bg-accent-950/20'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            Texto do MTGA / Lista
          </button>
        </div>

        <div className="p-4 space-y-4 flex-1 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-950/60 border border-red-800/70 rounded-xl text-xs text-red-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Formato do Deck
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {FORMAT_OPTIONS.filter(f => f.id !== 'all').map(fmt => (
                <button
                  type="button"
                  key={fmt.id}
                  onClick={() => setFormat(fmt.id as MTGAFormat)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all text-left ${
                    format === fmt.id
                      ? 'bg-accent-950 text-accent-200 border-accent-500 shadow-xs'
                      : 'bg-neutral-950/70 text-neutral-400 border-neutral-800 hover:border-neutral-700'
                  }`}
                >
                  <span className="block truncate">{fmt.label}</span>
                  <span className="block text-[11px] text-neutral-500">{fmt.badge}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">
              Nome do Deck (Opcional)
            </label>
            <input
              type="text"
              placeholder="Ex: Atraxa cBrawl Combo"
              value={deckName}
              onChange={e => setDeckName(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-hidden focus:border-accent-500"
            />
          </div>

          {tab === 'moxfield' ? (
            <form onSubmit={handleImportMoxfield} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  URL do Deck no Moxfield
                </label>
                <input
                  type="url"
                  placeholder="https://www.moxfield.com/decks/..."
                  value={moxfieldUrl}
                  onChange={e => setMoxfieldUrl(e.target.value)}
                  disabled={loading}
                  required
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-hidden focus:border-accent-500"
                />
                <p className="text-[11px] text-neutral-500 mt-1">
                  Dica: Você também pode usar a aba "Texto do MTGA" caso prefira copiar do botão Export do Moxfield.
                </p>
              </div>

              {loading && progress.total > 0 && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between text-xs text-neutral-400">
                    <span>Baixando cartas e metadados...</span>
                    <span>{progress.current} / {progress.total}</span>
                  </div>
                  <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-accent-600 h-full rounded-full transition-all duration-150"
                      style={{ width: `${(progress.current / progress.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !moxfieldUrl.trim()}
                className="w-full py-2.5 bg-accent-400 hover:bg-accent-300 disabled:opacity-50 text-zinc-950 rounded-xl text-xs font-bold shadow-md flex items-center justify-center gap-2 transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Importando cartas da Scryfall...
                  </>
                ) : (
                  'Importar Deck do Moxfield'
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleImportText} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Cole o formato exportado do MTGA ou lista de cartas
                </label>
                <textarea
                  placeholder={`Commander\n1 The Gitrog Monster (SOI) 245\n\nDeck\n4 Orcish Bowmasters\n4 Fatal Push\n20 Swamp`}
                  value={rawText}
                  onChange={e => setRawText(e.target.value)}
                  rows={8}
                  disabled={loading}
                  required
                  className="w-full p-3 font-mono text-xs bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-200 placeholder-neutral-600 focus:outline-hidden focus:border-accent-500"
                />
              </div>

              {loading && progress.total > 0 && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between text-xs text-neutral-400">
                    <span>Processando cartas na Scryfall...</span>
                    <span>{progress.current} / {progress.total}</span>
                  </div>
                  <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-accent-600 h-full rounded-full transition-all duration-150"
                      style={{ width: `${(progress.current / progress.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !rawText.trim()}
                className="w-full py-2.5 bg-accent-400 hover:bg-accent-300 disabled:opacity-50 text-zinc-950 rounded-xl text-xs font-bold shadow-md flex items-center justify-center gap-2 transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processando deck...
                  </>
                ) : (
                  'Processar e Criar Deck'
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
