import React from 'react';
import {
  X,
  Upload,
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
        `Acervo sincronizado! ${parsed.totalUniqueCards.toLocaleString('pt-BR')} cartas e seus saldos de curingas foram carregados.`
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
    if (confirm('Deseja realmente remover os dados do acervo deste aparelho?')) {
      clearPlayerCollection();
      onCollectionUpdated(null);
      setSuccessMessage('Acervo removido.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#15171e] border border-white/[0.08] rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">
              Meu Acervo MTGA
            </h2>
            <p className="text-[11px] text-zinc-400">
              Sincronização offline via Player.log
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          {/* Messages */}
          {errorMessage && (
            <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-xl text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Subtabs */}
          <div className="flex bg-black/40 p-1 rounded-xl border border-white/[0.06] text-xs font-medium">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex-1 py-1.5 rounded-lg transition-colors ${
                activeTab === 'overview'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Recursos & Curingas
            </button>
            <button
              onClick={() => setActiveTab('instructions')}
              className={`flex-1 py-1.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'instructions'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Como Obter o Log</span>
            </button>
          </div>

          {activeTab === 'overview' ? (
            <div className="space-y-3.5">
              {collection ? (
                <>
                  {/* Account strip */}
                  <div className="bg-zinc-900/60 border border-white/[0.06] rounded-xl p-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-zinc-500 block">
                        Jogador
                      </span>
                      <span className="font-bold text-white text-sm">
                        {collection.accountName || 'Jogador MTGA'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-zinc-500 block">Atualizado em</span>
                      <span className="text-zinc-300">
                        {new Date(collection.lastUpdated).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Wildcards */}
                  <div>
                    <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-2">
                      Curingas Disponíveis
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
                        <span className="text-[10px] font-semibold text-amber-400 block">Míticas</span>
                        <span className="text-2xl font-bold text-amber-300 mt-0.5 block">
                          {collection.inventory.wcMythic}
                        </span>
                      </div>
                      <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
                        <span className="text-[10px] font-semibold text-amber-300 block">Raras</span>
                        <span className="text-2xl font-bold text-amber-200 mt-0.5 block">
                          {collection.inventory.wcRare}
                        </span>
                      </div>
                      <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
                        <span className="text-[10px] font-semibold text-sky-400 block">Incomuns</span>
                        <span className="text-2xl font-bold text-sky-200 mt-0.5 block">
                          {collection.inventory.wcUncommon}
                        </span>
                      </div>
                      <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
                        <span className="text-[10px] font-semibold text-zinc-400 block">Comuns</span>
                        <span className="text-2xl font-bold text-zinc-200 mt-0.5 block">
                          {collection.inventory.wcCommon}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Currencies & Vault */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
                      <div className="flex items-center justify-center gap-1 text-amber-400 text-xs mb-0.5 font-medium">
                        <Coins className="w-3.5 h-3.5" />
                        <span>Ouro</span>
                      </div>
                      <span className="text-sm font-bold text-white">
                        {collection.inventory.gold.toLocaleString('pt-BR')}
                      </span>
                    </div>

                    <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
                      <div className="flex items-center justify-center gap-1 text-sky-400 text-xs mb-0.5 font-medium">
                        <Gem className="w-3.5 h-3.5" />
                        <span>Gemas</span>
                      </div>
                      <span className="text-sm font-bold text-white">
                        {collection.inventory.gems.toLocaleString('pt-BR')}
                      </span>
                    </div>

                    <div className="p-2.5 bg-zinc-900/60 border border-white/[0.05] rounded-xl text-center">
                      <div className="flex items-center justify-center gap-1 text-violet-400 text-xs mb-0.5 font-medium">
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Cofre</span>
                      </div>
                      <span className="text-sm font-bold text-white">
                        {collection.inventory.vaultProgress}%
                      </span>
                    </div>
                  </div>

                  {/* Total Cards */}
                  <div className="p-3 bg-zinc-900/50 border border-white/[0.05] rounded-xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-zinc-300">
                      <Layers className="w-4 h-4 text-zinc-400" />
                      <span>{collection.totalUniqueCards.toLocaleString('pt-BR')} cartas catalogadas</span>
                    </div>
                    <span className="text-zinc-500">
                      {collection.totalCards.toLocaleString('pt-BR')} cópias
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-center py-6 px-4 bg-zinc-900/30 border border-dashed border-zinc-800 rounded-2xl space-y-2">
                  <h3 className="text-sm font-semibold text-white">Nenhum acervo importado ainda</h3>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                    Carregue seu <code className="text-violet-300">Player.log</code> para cruzar suas cartas e curingas com qualquer deck do app.
                  </p>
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
                  className="w-full py-2.5 px-4 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.99] shadow-xs"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {isProcessing
                      ? `Lendo e processando log (${progress}%)...`
                      : collection
                      ? 'Atualizar com Novo Player.log'
                      : 'Selecionar Arquivo Player.log'}
                  </span>
                </button>

                {collection && (
                  <div className="mt-2 text-center">
                    <button
                      onClick={handleClear}
                      className="text-[11px] text-zinc-500 hover:text-red-400 inline-flex items-center gap-1 transition-colors py-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remover dados do acervo
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Instructions Tab */
            <div className="space-y-3.5 text-xs">
              <div className="flex bg-black/40 p-1 rounded-xl border border-white/[0.06]">
                <button
                  onClick={() => setInstructionsDevice('android')}
                  className={`flex-1 py-1 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                    instructionsDevice === 'android'
                      ? 'bg-zinc-800 text-white font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>No Celular (Android)</span>
                </button>
                <button
                  onClick={() => setInstructionsDevice('pc')}
                  className={`flex-1 py-1 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                    instructionsDevice === 'pc'
                      ? 'bg-zinc-800 text-white font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Do PC para o Celular</span>
                </button>
              </div>

              {instructionsDevice === 'android' ? (
                <div className="space-y-2.5 text-zinc-300">
                  <div className="p-3 bg-zinc-900/60 border border-white/[0.05] rounded-xl space-y-1">
                    <span className="font-semibold text-zinc-200 block">
                      1. Ativar Logs Detalhados
                    </span>
                    <p className="text-zinc-400 leading-relaxed">
                      No Magic Arena &rarr; <strong>Opções ⚙️</strong> &rarr; <strong>Conta</strong> &rarr; marque{' '}
                      <strong className="text-zinc-200">"Detailed Logs (Plugin Support)"</strong>.
                    </p>
                  </div>

                  <div className="p-3 bg-zinc-900/60 border border-white/[0.05] rounded-xl space-y-1.5">
                    <span className="font-semibold text-zinc-200 block">
                      2. Local do Arquivo no Android
                    </span>
                    <code className="block p-2 bg-black/40 border border-white/[0.06] rounded-lg font-mono text-[11px] text-zinc-300 select-all break-all">
                      Android/data/com.wizards.mtga/files/Logs/Logs/Player.log
                    </code>
                    <p className="text-[11px] text-zinc-500">
                      Abra pelo botão "Selecionar Arquivo" usando o app Arquivos/Files do celular.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-zinc-300">
                  <div className="p-3 bg-zinc-900/60 border border-white/[0.05] rounded-xl space-y-1.5">
                    <span className="font-semibold text-zinc-200 block">
                      Caminho do Player.log no Windows
                    </span>
                    <code className="block p-2 bg-black/40 border border-white/[0.06] rounded-lg font-mono text-[11px] text-zinc-300 select-all break-all">
                      %APPDATA%\..\LocalLow\Wizards Of The Coast\MTGA\Player.log
                    </code>
                  </div>

                  <div className="p-3 bg-zinc-900/60 border border-white/[0.05] rounded-xl space-y-1">
                    <span className="font-semibold text-zinc-200 block">
                      Como enviar para o celular
                    </span>
                    <p className="text-zinc-400 leading-relaxed">
                      Envie o arquivo para você mesmo pelo WhatsApp, Google Drive ou Telegram, e depois escolha-o no botão "Selecionar Arquivo".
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
