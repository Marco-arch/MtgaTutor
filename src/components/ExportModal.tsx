import React from 'react';
import type { Deck } from '../types';
import { exportToMTGAFormat, exportToPlainText } from '../services/deckParser';
import { X, Copy, Check, Download, Share2, Sparkles } from 'lucide-react';

interface ExportModalProps {
  deck: Deck;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ deck, onClose }) => {
  const [copiedType, setCopiedType] = React.useState<'mtga' | 'plain' | null>(null);
  const [exportMode, setExportMode] = React.useState<'mtga' | 'plain'>('mtga');

  const mtgaText = React.useMemo(() => exportToMTGAFormat(deck), [deck]);
  const plainText = React.useMemo(() => exportToPlainText(deck), [deck]);

  const activeText = exportMode === 'mtga' ? mtgaText : plainText;

  const handleCopy = (type: 'mtga' | 'plain') => {
    const text = type === 'mtga' ? mtgaText : plainText;
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2500);
  };

  const handleDownload = () => {
    const blob = new Blob([activeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${deck.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_${deck.format}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-xl max-h-[92vh] flex flex-col bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-neutral-200"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 bg-neutral-950/80 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-purple-400" />
            <h2 className="text-base font-bold text-white">Exportar Deck</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-neutral-800/80 text-neutral-400 hover:text-white hover:bg-neutral-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 flex-1 overflow-y-auto">
          <div className="p-4 bg-gradient-to-r from-purple-950/70 via-neutral-900 to-indigo-950/70 border border-purple-700/50 rounded-2xl shadow-lg">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-1.5 text-xs font-bold text-purple-300 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  Padrão Oficial Magic Arena
                </span>
                <p className="text-sm font-semibold text-white mt-1">
                  Exportar direto para a Área de Transferência
                </p>
                <p className="text-xs text-neutral-400">
                  Compatível 100% com o botão "Importar" dentro do MTGA.
                </p>
              </div>

              <button
                onClick={() => handleCopy('mtga')}
                className={`w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all active:scale-95 ${
                  copiedType === 'mtga'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-purple-600 hover:bg-purple-500 text-white'
                }`}
              >
                {copiedType === 'mtga' ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copiado para MTGA!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copiar p/ MTGA
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setExportMode('mtga')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  exportMode === 'mtga'
                    ? 'bg-neutral-800 text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Formato MTGA Completo
              </button>
              <button
                onClick={() => setExportMode('plain')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  exportMode === 'plain'
                    ? 'bg-neutral-800 text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Texto Simples (Nome da carta)
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleCopy(exportMode)}
                className="p-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs flex items-center gap-1 border border-neutral-700 transition-colors"
                title="Copiar texto exibido"
              >
                {copiedType === exportMode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={handleDownload}
                className="p-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs flex items-center gap-1 border border-neutral-700 transition-colors"
                title="Baixar arquivo .txt"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative">
            <textarea
              readOnly
              value={activeText}
              rows={12}
              className="w-full p-3 font-mono text-xs bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300 focus:outline-hidden resize-none select-all"
            />
          </div>
        </div>

        <div className="p-3 bg-neutral-950/80 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
          <span>{deck.cards.reduce((acc, c) => acc + c.count, 0)} cartas totais</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg text-xs font-semibold transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
