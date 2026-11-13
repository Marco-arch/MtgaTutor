import React from 'react';
import {
  X,
  Upload,
  Sparkles,
  Coins,
  Gem,
  KeyRound,
  Layers,
  HelpCircle,
  Trash2,
  CheckCircle2,
  Smartphone,
  Monitor,
  AlertTriangle,
} from 'lucide-react';
import type { PlayerCollection } from '../types';
import { parseMtgaLogFile } from '../services/mtgaLogParser';
import { savePlayerCollection, clearPlayerCollection } from '../services/collectionStorage';

interface CollectionModalProps {
  collection: PlayerCollection | null;
  onClose: () => void;
  onCollectionUpdated: (col: PlayerCollection | null) => void;
}

export const CollectionModal: React.FC<CollectionModalProps> = ({
  collection,
  onClose,
  onCollectionUpdated,
}) => {
  const [activeTab, setActiveTab] = React.useState<'overview' | 'instructions'>('overview');
  const [instructionsDevice, setInstructionsDevice] = React.useState<'android' | 'pc'>('android');
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setProgress(10);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const parsed = await parseMtgaLogFile(file, pct => setProgress(pct));
      if (parsed.totalUniqueCards === 0 && parsed.inventory.wcRare === 0) {
        throw new Error(
          'Não encontramos dados de inventário ou cartas no log. Certifique-se de que a opção "Detailed Logs (Plugin Support)" está ativada nas opções do MTGA.'
        );
      }

      savePlayerCollection(parsed);
      onCollectionUpdated(parsed);
      setSuccessMessage(
        `Acervo atualizado com sucesso! ${parsed.totalUniqueCards.toLocaleString('pt-BR')} cartas únicas e seus saldos de curingas foram carregados.`
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro ao processar o arquivo de log.');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleClear = () => {
    if (confirm('Deseja realmente remover o acervo sincronizado deste aparelho?')) {
      clearPlayerCollection();
      onCollectionUpdated(null);
      setSuccessMessage('Acervo removido com sucesso.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-purple-600 flex items-center justify-center text-white shadow-md">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                Meu Acervo & Curingas MTGA
              </h2>
              <p className="text-[11px] text-neutral-400">
                Sincronização direta via Player.log do Magic Arena
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          {/* Messages */}
          {errorMessage && (
            <div className="p-3 bg-red-950/60 border border-red-800/80 rounded-xl text-xs text-red-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-xs text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Navigation Sub-Tabs */}
          <div className="flex bg-neutral-950 p-1 rounded-xl border border-neutral-800/80 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex-1 py-1.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'overview'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Status & Recursos</span>
            </button>
            <button
              onClick={() => setActiveTab('instructions')}
              className={`flex-1 py-1.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'instructions'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Como Obter o Log</span>
            </button>
          </div>

          {activeTab === 'overview' ? (
            <div className="space-y-4">
              {collection ? (
                <>
                  {/* Player Banner */}
                  <div className="bg-gradient-to-r from-purple-950/40 via-neutral-950 to-neutral-950 border border-purple-800/30 rounded-xl p-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider block">
                        Jogador Conectado
                      </span>
                      <span className="text-sm font-black text-purple-300">
                        {collection.accountName || 'Jogador MTGA'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-neutral-400 block">Última Sincronização</span>
                      <span className="text-xs font-medium text-neutral-200">
                        {new Date(collection.lastUpdated).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Wildcards MTGA Grid */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      Seus Curingas Disponíveis (Wildcards)
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {/* Mythic */}
                      <div className="p-3 bg-neutral-950/80 border border-amber-500/40 rounded-xl text-center shadow-xs">
                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                          Míticas
                        </span>
                        <span className="text-2xl font-black text-amber-300">
                          {collection.inventory.wcMythic}
                        </span>
                        <span className="text-[9px] text-neutral-500 block mt-0.5">Mythic Wildcards</span>
                      </div>

                      {/* Rare */}
                      <div className="p-3 bg-neutral-950/80 border border-amber-300/40 rounded-xl text-center shadow-xs">
                        <span className="text-[10px] font-bold text-amber-200 uppercase tracking-wider block">
                          Raras
                        </span>
                        <span className="text-2xl font-black text-amber-100">
                          {collection.inventory.wcRare}
                        </span>
                        <span className="text-[9px] text-neutral-500 block mt-0.5">Rare Wildcards</span>
                      </div>

                      {/* Uncommon */}
                      <div className="p-3 bg-neutral-950/80 border border-sky-400/40 rounded-xl text-center shadow-xs">
                        <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider block">
                          Incomuns
                        </span>
                        <span className="text-2xl font-black text-sky-200">
                          {collection.inventory.wcUncommon}
                        </span>
                        <span className="text-[9px] text-neutral-500 block mt-0.5">Uncommon Wildcards</span>
                      </div>

                      {/* Common */}
                      <div className="p-3 bg-neutral-950/80 border border-neutral-700 rounded-xl text-center shadow-xs">
                        <span className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider block">
                          Comuns
                        </span>
                        <span className="text-2xl font-black text-neutral-200">
                          {collection.inventory.wcCommon}
                        </span>
                        <span className="text-[9px] text-neutral-500 block mt-0.5">Common Wildcards</span>
                      </div>
                    </div>
                  </div>

                  {/* Currencies & Vault */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 bg-neutral-950/60 border border-neutral-800 rounded-xl flex flex-col items-center justify-center">
                      <div className="flex items-center gap-1.5 text-amber-400 mb-0.5">
                        <Coins className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase">Ouro</span>
                      </div>
                      <span className="text-base font-black text-white">
                        {collection.inventory.gold.toLocaleString('pt-BR')}
                      </span>
                    </div>

                    <div className="p-3 bg-neutral-950/60 border border-neutral-800 rounded-xl flex flex-col items-center justify-center">
                      <div className="flex items-center gap-1.5 text-sky-400 mb-0.5">
                        <Gem className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase">Gemas</span>
                      </div>
                      <span className="text-base font-black text-white">
                        {collection.inventory.gems.toLocaleString('pt-BR')}
                      </span>
                    </div>

                    <div className="p-3 bg-neutral-950/60 border border-neutral-800 rounded-xl flex flex-col items-center justify-center">
                      <div className="flex items-center gap-1.5 text-purple-400 mb-0.5">
                        <KeyRound className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase">Cofre</span>
                      </div>
                      <span className="text-base font-black text-white">
                        {collection.inventory.vaultProgress}%
                      </span>
                    </div>
                  </div>

                  {/* Cards Count Summary */}
                  <div className="p-3.5 bg-neutral-950/60 border border-neutral-800 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center text-neutral-300">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-white block">
                          {collection.totalUniqueCards.toLocaleString('pt-BR')} cartas únicas catalogadas
                        </span>
                        <span className="text-[10px] text-neutral-400">
                          {collection.totalCards.toLocaleString('pt-BR')} cópias totais no acervo
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Empty State */
                <div className="text-center py-6 px-4 bg-neutral-950/40 border border-dashed border-neutral-800 rounded-2xl space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-purple-900/30 border border-purple-500/30 flex items-center justify-center mx-auto text-purple-300">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Nenhum acervo importado ainda</h3>
                    <p className="text-xs text-neutral-400 max-w-sm mx-auto mt-1">
                      Carregue o arquivo <code className="text-purple-300 font-mono">Player.log</code> para
                      que o MtgaTutor saiba quais cartas você tem e informe na hora se você pode montar qualquer deck!
                    </p>
                  </div>
                </div>
              )}

              {/* Upload Input & Actions */}
              <div className="pt-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  accept=".log,.txt,text/*"
                  className="hidden"
                />

                <button
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-purple-900/30 transition-all active:scale-[0.98]"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {isProcessing
                      ? `Lendo e processando log (${progress}%)...`
                      : collection
                      ? 'Atualizar Acervo com Novo Player.log'
                      : 'Selecionar Arquivo Player.log'}
                  </span>
                </button>

                {collection && (
                  <div className="mt-2 text-center">
                    <button
                      onClick={handleClear}
                      className="text-[11px] text-neutral-500 hover:text-red-400 inline-flex items-center gap-1 transition-colors py-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remover dados do acervo deste aparelho
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Instructions Tab */
            <div className="space-y-4">
              <div className="flex bg-neutral-950 p-1 rounded-xl border border-neutral-800 text-xs font-medium">
                <button
                  onClick={() => setInstructionsDevice('android')}
                  className={`flex-1 py-1 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                    instructionsDevice === 'android'
                      ? 'bg-neutral-800 text-white font-bold'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>No Celular (Android)</span>
                </button>
                <button
                  onClick={() => setInstructionsDevice('pc')}
                  className={`flex-1 py-1 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                    instructionsDevice === 'pc'
                      ? 'bg-neutral-800 text-white font-bold'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Do PC para o Celular</span>
                </button>
              </div>

              {instructionsDevice === 'android' ? (
                <div className="space-y-3 text-xs text-neutral-300">
                  <div className="p-3 bg-neutral-950/70 border border-neutral-800 rounded-xl space-y-1.5">
                    <span className="font-bold text-purple-300 block">
                      Passo 1: Ativar Logs Detalhados no MTGA
                    </span>
                    <p className="text-neutral-400 leading-relaxed">
                      Abra o Magic Arena no celular &rarr; Toque na <strong>Engrenagem ⚙️ (Opções)</strong> &rarr;{' '}
                      <strong>Conta</strong> &rarr; Marque a caixa{' '}
                      <strong className="text-white">"Detailed Logs (Plugin Support)"</strong>.
                    </p>
                  </div>

                  <div className="p-3 bg-neutral-950/70 border border-neutral-800 rounded-xl space-y-1.5">
                    <span className="font-bold text-purple-300 block">
                      Passo 2: Localização do Arquivo no Android
                    </span>
                    <p className="text-neutral-400 leading-relaxed">
                      O log é salvo em:
                    </p>
                    <code className="block p-2 bg-neutral-900 border border-neutral-800 rounded-lg font-mono text-[11px] text-amber-300 break-all select-all">
                      Android/data/com.wizards.mtga/files/Logs/Logs/Player.log
                    </code>
                    <p className="text-[11px] text-neutral-500">
                      Você pode usar o app <em>Files</em> ou qualquer gerenciador de arquivos para selecionar o arquivo diretamente no botão deste app.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-neutral-300">
                  <div className="p-3 bg-neutral-950/70 border border-neutral-800 rounded-xl space-y-1.5">
                    <span className="font-bold text-purple-300 block">
                      Caminho do Player.log no Windows
                    </span>
                    <p className="text-neutral-400 leading-relaxed">
                      Pressione <kbd className="px-1.5 py-0.5 bg-neutral-800 rounded text-[10px]">Win + R</kbd> e cole:
                    </p>
                    <code className="block p-2 bg-neutral-900 border border-neutral-800 rounded-lg font-mono text-[11px] text-amber-300 break-all select-all">
                      %APPDATA%\..\LocalLow\Wizards Of The Coast\MTGA\Player.log
                    </code>
                  </div>

                  <div className="p-3 bg-neutral-950/70 border border-neutral-800 rounded-xl space-y-1.5">
                    <span className="font-bold text-purple-300 block">
                      Como enviar para o celular
                    </span>
                    <p className="text-neutral-400 leading-relaxed">
                      Envie o arquivo <code className="text-purple-300">Player.log</code> para você mesmo via WhatsApp, Telegram ou salve no Google Drive / OneDrive. Depois, toque no botão <strong>"Selecionar Arquivo"</strong> no app e selecione o log salvo!
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
