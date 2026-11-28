import React from 'react';
import {
  X,
  Wifi,
  Upload,
  KeyRound,
  Layers,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Cloud,
  Database,
  Download,
  Copy,
  Sparkles,
} from 'lucide-react';
import { MtgaGoldIcon, MtgaGemIcon, MtgaRarityIcon } from './MtgaCurrencyIcons';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import type { PlayerCollection } from '../types';
import { parseMtgaLogFile } from '../services/mtgaLogParser';
import {
  getPlayerCollection,
  savePlayerCollection,
  clearPlayerCollection,
  syncFromPcServer,
  getSavedPcSyncAddress,
  resolveCollectionCardNames,
} from '../services/collectionStorage';
import { loadSavedDecks, saveAllDecks } from '../services/deckStorage';
import { fetchEdhrecPageJson, slugifyCardName } from '../services/synergyService';
import { fetchCardCombos } from '../services/commanderSpellbook';
import {
  clearCloudSyncConfig,
  decodePairingCode,
  encodePairingCode,
  getCloudSyncConfig,
  pullFromCloudGist,
  pushToCloudGist,
  saveCloudSyncConfig,
} from '../services/cloudSync';
import {
  checkOfflineUpdateAvailable,
  clearOfflineData,
  downloadFullOfflinePackage,
  getOfflineStatus,
  type OfflineCatalogScope,
  type OfflineProgress,
  type OfflineStatus,
} from '../services/offlineDb';
import {
  generateQuickPairCode,
  getSavedQuickPairCode,
  isQuickAutoSyncEnabled,
  pullFromQuickPairCode,
  pushToQuickPairCode,
  saveQuickPairCode,
  setQuickAutoSyncEnabled,
} from '../services/quickPairSync';
import { isWatchingPcLog, startPcLogWatcher, stopPcLogWatcher } from '../services/pcLogWatcher';
import { downloadFullBackupJson, restoreFullBackupFromText } from '../services/fullBackup';

interface CollectionModalProps {
  collection: PlayerCollection | null;
  onClose?: () => void;
  onCollectionUpdated: (col: PlayerCollection | null) => void;
  inline?: boolean;
}

export const CollectionModal: React.FC<CollectionModalProps> = ({
  collection,
  onClose,
  onCollectionUpdated,
  inline = false,
}) => {
  useModalScrollLock(!inline);
  const [pcAddress, setPcAddress] = React.useState(() => getSavedPcSyncAddress());
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [cloudCfg, setCloudCfg] = React.useState(() => getCloudSyncConfig());
  const [cloudInput, setCloudInput] = React.useState(() => getCloudSyncConfig().token);
  const [isCloudBusy, setIsCloudBusy] = React.useState(false);

  const [offlineStatus, setOfflineStatus] = React.useState<OfflineStatus>({
    scope: null,
    updatedAt: null,
    cardCount: 0,
    imageCount: 0,
  });
  const [offlineProgress, setOfflineProgress] = React.useState<OfflineProgress | null>(null);
  const [isOfflineBusy, setIsOfflineBusy] = React.useState(false);
  const [hasScryfallUpdate, setHasScryfallUpdate] = React.useState(false);
  const offlineAbortRef = React.useRef<AbortController | null>(null);
  const [quickCode, setQuickCode] = React.useState(() => getSavedQuickPairCode());
  const [quickAuto, setQuickAuto] = React.useState(() => isQuickAutoSyncEnabled());
  const [isWatchingLog, setIsWatchingLog] = React.useState(() => isWatchingPcLog());
  const [isQuickBusy, setIsQuickBusy] = React.useState(false);
  const [showLogGuide, setShowLogGuide] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const backupInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    getOfflineStatus().then(setOfflineStatus);
    checkOfflineUpdateAvailable().then((res) => setHasScryfallUpdate(res.hasUpdate));
  }, []);

  const handleSaveCloudToken = () => {
    const raw = cloudInput.trim();
    const decoded = decodePairingCode(raw);
    const nextCfg = decoded
      ? { token: decoded.token, gistId: decoded.gistId, autoSync: cloudCfg.autoSync, lastSyncedAt: cloudCfg.lastSyncedAt }
      : { token: raw, gistId: cloudCfg.gistId, autoSync: cloudCfg.autoSync, lastSyncedAt: cloudCfg.lastSyncedAt };
    saveCloudSyncConfig(nextCfg);
    setCloudCfg(nextCfg);
    setCloudInput(nextCfg.token);
    setStatusMessage({
      type: 'success',
      text: decoded ? 'Código de pareamento aplicado com sucesso!' : 'Token da nuvem salvo.',
    });
  };

  const handleCloudPush = async () => {
    setIsCloudBusy(true);
    setStatusMessage(null);
    try {
      const res = await pushToCloudGist(collection, loadSavedDecks());
      setCloudCfg(getCloudSyncConfig());
      setStatusMessage({
        type: 'success',
        text: `Enviado para seu Gist privado (${res.gistId.slice(0, 8)}...).`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Erro ao enviar para nuvem.' });
    } finally {
      setIsCloudBusy(false);
    }
  };

  const handleCloudPull = async () => {
    setIsCloudBusy(true);
    setStatusMessage(null);
    try {
      const payload = await pullFromCloudGist();
      setCloudCfg(getCloudSyncConfig());
      if (!payload) {
        setStatusMessage({ type: 'error', text: 'Nenhum backup encontrado no seu GitHub Gist ainda.' });
        return;
      }
      if (payload.collection) {
        savePlayerCollection(payload.collection);
        onCollectionUpdated(payload.collection);
      }
      if (Array.isArray(payload.decks)) {
        saveAllDecks(payload.decks);
        window.dispatchEvent(new CustomEvent('mtga_decks_updated', { detail: payload.decks }));
      }
      setStatusMessage({
        type: 'success',
        text: `Sincronizado da nuvem (${payload.collection?.totalUniqueCards?.toLocaleString('pt-BR') ?? 0} cartas e ${payload.decks?.length ?? 0} decks).`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Erro ao puxar da nuvem.' });
    } finally {
      setIsCloudBusy(false);
    }
  };

  const handleCopyPairing = async () => {
    const code = encodePairingCode(cloudCfg);
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setStatusMessage({ type: 'success', text: 'Código de pareamento copiado! Cole no outro aparelho.' });
    } catch {
      setStatusMessage({ type: 'error', text: 'Não foi possível copiar automaticamente.' });
    }
  };

  const handleDownloadOfflinePackage = async (scope: OfflineCatalogScope, version: 'small' | 'normal') => {
    offlineAbortRef.current?.abort();
    const ctrl = new AbortController();
    offlineAbortRef.current = ctrl;
    setIsOfflineBusy(true);
    setStatusMessage(null);
    const label = `${scope === 'arena' ? 'Base Arena' : 'Base Global'} ${version === 'small' ? 'Lite' : 'HD'}`;
    try {
      const st = await downloadFullOfflinePackage(scope, version, setOfflineProgress, ctrl.signal);
      setOfflineStatus(st);
      setHasScryfallUpdate(false);
      if (st.alreadyUpToDate && st.newImagesDownloaded === 0) {
        setStatusMessage({
          type: 'success',
          text: `✓ ${label} já está 100% instalada e atualizada (nenhuma carta ou imagem nova para baixar).`,
        });
      } else {
        setStatusMessage({
          type: 'success',
          text: `${label} concluída! ${st.cardCount.toLocaleString('pt-BR')} cartas e ${st.imageCount.toLocaleString('pt-BR')} imagens salvas offline (${(st.newImagesDownloaded ?? 0).toLocaleString('pt-BR')} novas baixadas agora).`,
        });
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setStatusMessage({ type: 'error', text: err.message || `Erro ao baixar ${label}.` });
      }
    } finally {
      setIsOfflineBusy(false);
      setOfflineProgress(null);
    }
  };

  const handleClearOffline = async () => {
    await clearOfflineData();
    setOfflineStatus(await getOfflineStatus());
    setStatusMessage({ type: 'success', text: 'Dados offline removidos do aparelho.' });
  };

  const handleCacheSynergiesAndCombos = async () => {
    const decks = loadSavedDecks();
    const commanders = Array.from(
      new Set(
        decks
          .map((d) => d.commander?.name || d.cards.find((c) => c.section === 'commander')?.card.name)
          .filter((n): n is string => Boolean(n))
      )
    );
    const keyCards = Array.from(
      new Set(
        decks
          .flatMap((d) =>
            d.cards
              .filter((c) => c.section !== 'sideboard' && !(c.card.type_line || '').toLowerCase().includes('land'))
              .slice(0, 5)
              .map((c) => c.card.name)
          )
          .filter(Boolean)
      )
    ).slice(0, 30);

    const targets = [...commanders, ...keyCards];
    if (targets.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Nenhum deck salvo encontrado para cachear sinergias e combos.',
      });
      return;
    }

    setIsOfflineBusy(true);
    setStatusMessage(null);
    let done = 0;
    const total = commanders.length + targets.length;

    try {
      for (const cmd of commanders) {
        setOfflineProgress({
          phase: 'downloading',
          current: done,
          total,
          message: `Cacheando EDHREC: ${cmd}...`,
        });
        await fetchEdhrecPageJson(`commanders/${slugifyCardName(cmd)}`).catch(() => null);
        done++;
      }

      for (const cardName of targets) {
        setOfflineProgress({
          phase: 'downloading',
          current: done,
          total,
          message: `Cacheando Spellbook: ${cardName}...`,
        });
        await fetchCardCombos(cardName, collection, 'brawl', true).catch(() => []);
        done++;
      }

      setStatusMessage({
        type: 'success',
        text: `✓ Sinergias EDHREC (${commanders.length} comandantes) e combos Spellbook (${targets.length} cartas) salvos para uso 100% offline!`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Erro ao cachear sinergias e combos offline.',
      });
    } finally {
      setIsOfflineBusy(false);
      setOfflineProgress(null);
    }
  };

  const handlePcSync = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pcAddress.trim()) {
      setStatusMessage({ type: 'error', text: 'Informe o IP exibido no MtgaTutor-Sync no seu PC.' });
      return;
    }

    setIsSyncing(true);
    setStatusMessage(null);
    try {
      const synced = await syncFromPcServer(pcAddress);
      onCollectionUpdated(synced);
      setStatusMessage({
        type: 'success',
        text: `Sincronizado com sucesso! ${synced.totalUniqueCards.toLocaleString('pt-BR')} cartas únicas e saldos carregados.`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Falha ao conectar com o PC.' });
    } finally {
      setIsSyncing(false);
    }
  };

  const processSelectedLogFile = async (file: File) => {
    setIsSyncing(true);
    setStatusMessage(null);

    try {
      const parsed = await parseMtgaLogFile(file);
      const hasInventory =
        parsed.inventory.wcCommon > 0 ||
        parsed.inventory.wcUncommon > 0 ||
        parsed.inventory.wcRare > 0 ||
        parsed.inventory.wcMythic > 0 ||
        parsed.inventory.gold > 0 ||
        parsed.inventory.gems > 0 ||
        parsed.inventory.vaultProgress > 0;
      if (parsed.totalUniqueCards === 0 && !hasInventory) {
        setShowLogGuide(true);
        throw new Error(
          'O arquivo Player.log não contém dados de coleção. Siga o passo a passo abaixo para ativar o log detalhado no MTGA.'
        );
      }

      setShowLogGuide(false);
      savePlayerCollection(parsed);
      onCollectionUpdated(parsed);
      resolveCollectionCardNames(parsed).catch(() => {});
      setStatusMessage({
        type: 'success',
        text: `Player.log importado! ${parsed.totalUniqueCards.toLocaleString('pt-BR')} cartas únicas carregadas.`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Erro ao processar o arquivo Player.log.' });
    } finally {
      setIsSyncing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processSelectedLogFile(file);
  };

  const handlePickLogNoBat = async () => {
    const winAny = window as any;
    if (typeof winAny.showOpenFilePicker === 'function') {
      try {
        const [handle] = await winAny.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: 'MTG Arena Player.log',
              accept: { 'text/plain': ['.log', '.txt'] },
            },
          ],
        });
        if (handle) {
          const file = await handle.getFile();
          await processSelectedLogFile(file);
          startPcLogWatcher(handle, file.lastModified, (nextCol) => {
            onCollectionUpdated(nextCol);
          });
          setIsWatchingLog(true);
          return;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    fileInputRef.current?.click();
  };

  const handleQuickPush = async () => {
    const targetCode = quickCode.trim() || generateQuickPairCode();
    setQuickCode(targetCode);
    setIsQuickBusy(true);
    setStatusMessage(null);
    try {
      const res = await pushToQuickPairCode(targetCode);
      setStatusMessage({
        type: 'success',
        text: `✓ Dados enviados! No outro aparelho, digite o código ${res.code} e clique em Sincronizar.`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Erro ao gerar/enviar código único.' });
    } finally {
      setIsQuickBusy(false);
    }
  };

  const handleQuickPull = async () => {
    if (!quickCode.trim()) {
      setStatusMessage({ type: 'error', text: 'Digite o código de 6 caracteres exibido no PC.' });
      return;
    }
    setIsQuickBusy(true);
    setStatusMessage(null);
    try {
      const res = await pullFromQuickPairCode(quickCode);
      onCollectionUpdated(getPlayerCollection());
      setStatusMessage({
        type: 'success',
        text: `✓ Sincronizado via código ${quickCode.trim().toUpperCase()}! ${res.collectionCards.toLocaleString('pt-BR')} cartas e ${res.decksCount} decks atualizados.`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Erro ao puxar dados pelo código.' });
    } finally {
      setIsQuickBusy(false);
    }
  };

  const handleRestoreFullBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const res = await restoreFullBackupFromText(txt);
      onCollectionUpdated(getPlayerCollection());
      setStatusMessage({
        type: 'success',
        text: `✓ Backup restaurado! ${res.collectionCards.toLocaleString('pt-BR')} cartas e ${res.decksCount} decks carregados.`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Erro ao restaurar backup .json.' });
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  const handleClear = () => {
    clearPlayerCollection();
    onCollectionUpdated(null);
    setStatusMessage({ type: 'success', text: 'Dados da conta desconectados deste aparelho.' });
  };

  const innerCard = (
    <div
      className={
        inline
          ? 'bg-surface border border-white/[0.08] rounded-2xl w-full max-w-4xl mx-auto flex flex-col shadow-xl overflow-hidden'
          : 'bg-surface border border-white/[0.08] rounded-xl w-full max-w-md max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto'
      }
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-white tracking-tight">
            Sync & Acesso Offline (Conta MTGA)
          </h2>
          <p className="text-[11px] text-zinc-400">
            Sincronize PC ↔ Celular e gerencie as bases offline de cartas e imagens
          </p>
        </div>
        {!inline && onClose && (
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Content Body */}
      <div className={inline ? 'p-4 sm:p-5 space-y-5' : 'p-4 overflow-y-auto space-y-4'}>
          {statusMessage && (
            <div
              className={`p-3 rounded-lg text-xs flex items-start gap-2 border ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200'
                  : 'bg-red-950/40 border-red-500/30 text-red-200'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{statusMessage.text}</span>
            </div>
          )}

          {/* PC Wi-Fi Sync */}
          <form onSubmit={handlePcSync} className="p-3.5 bg-elevated border border-white/[0.07] rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-2">
                <Wifi className="w-4 h-4 text-emerald-400" />
                Sincronizar via Wi-Fi com o PC
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Execute <code className="text-zinc-200 bg-black/40 px-1 py-0.5 rounded">Iniciar-Sync.bat</code> no Windows com o MTGA (Detailed Logs) e digite o IP exibido abaixo:
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={pcAddress}
                onChange={e => setPcAddress(e.target.value)}
                placeholder="Ex: 192.168.18.10:4747"
                className="flex-1 px-3 py-2 bg-black/40 border border-white/[0.1] rounded-lg text-xs text-white placeholder-zinc-500 font-mono focus:outline-hidden focus:border-accent-500"
              />
              <button
                type="submit"
                disabled={isSyncing}
                className="px-3.5 py-2 bg-accent-400 hover:bg-accent-300 disabled:opacity-50 text-zinc-950 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Lendo...' : 'Sincronizar'}</span>
              </button>
            </div>
          </form>

          {/* Direct Player.log picker (No .bat needed on PC!) */}
          <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-2.5">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".log,.txt"
              className="hidden"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                Ler Player.log no PC (Sem precisar de .bat)
              </span>
              <button
                type="button"
                onClick={() => setShowLogGuide((s) => !s)}
                className="text-[11px] text-emerald-300/80 hover:text-emerald-200 underline whitespace-nowrap shrink-0"
              >
                {showLogGuide ? 'Ocultar guia' : 'Ajuda / Passo a passo'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isSyncing}
                onClick={handlePickLogNoBat}
                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Procurar Player.log no PC</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    '%USERPROFILE%\\AppData\\LocalLow\\Wizards Of The Coast\\MTGA'
                  );
                  setStatusMessage({
                    type: 'success',
                    text: 'Caminho da pasta MTGA copiado! Cole na barra de endereço ao abrir o arquivo.',
                  });
                }}
                className="py-2 px-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 rounded-lg text-[11px] flex items-center gap-1"
                title="Copiar caminho da pasta do MTGA no Windows"
              >
                <Copy className="w-3 h-3" />
                <span>Copiar Pasta</span>
              </button>
            </div>

            {isWatchingLog && (
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-500/30 text-[11px] text-emerald-300">
                <span>● Ao Vivo: monitorando alterações do Player.log automaticamente</span>
                <button
                  type="button"
                  onClick={() => {
                    stopPcLogWatcher();
                    setIsWatchingLog(false);
                  }}
                  className="text-zinc-400 hover:text-white underline"
                >
                  Pausar
                </button>
              </div>
            )}

            {showLogGuide && (
              <div className="p-3 rounded-lg bg-zinc-950/90 border border-accent-500/30 text-[11px] text-zinc-300 space-y-1">
                <div className="font-bold text-accent-300 mb-1">
                  Passo a passo caso o Player.log não apareça ou venha vazio:
                </div>
                <p>1. Abra o <strong>MTG Arena</strong> no PC.</p>
                <p>2. Vá em <strong>Opções (engrenagem) → Conta → Ative "Registros Detalhados (Plugin)"</strong>.</p>
                <p>3. <strong>Feche o MTG Arena</strong> e <strong>abra novamente</strong> para gravar o log.</p>
                <p>4. Entre na aba <strong>Coleção</strong> (para registrar suas cartas) e clique em <strong>Procurar Player.log no PC</strong> acima.</p>
              </div>
            )}
          </div>

          {/* Zero-token 6-char Quick Pair Sync (PC <-> Mobile) */}
          <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <KeyRound className="w-4 h-4 text-accent-400 shrink-0" />
                <span>Sync Online PC ↔ Celular (Código Único)</span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
                <label className="flex items-center gap-1 text-[11px] text-emerald-300 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={quickAuto}
                    onChange={(e) => {
                      setQuickAuto(e.target.checked);
                      setQuickAutoSyncEnabled(e.target.checked);
                    }}
                    className="accent-emerald-500"
                  />
                  <span>Ao Vivo</span>
                </label>
                <button
                  type="button"
                  onClick={() => setQuickCode(generateQuickPairCode())}
                  className="text-[11px] text-accent-300 hover:underline font-semibold whitespace-nowrap"
                >
                  Gerar Código
                </button>
              </div>
            </div>
            <p className="text-[11px] text-zinc-400">
              Use o mesmo código de 6 dígitos no PC e no celular: <strong>atualizou no PC, atualiza online no celular</strong> automaticamente (coleção, decks e partidas).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr_1fr] gap-2">
              <input
                type="text"
                maxLength={8}
                value={quickCode}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                  setQuickCode(val);
                  saveQuickPairCode(val);
                }}
                placeholder="EX: K9M4X2"
                className="w-full bg-zinc-950 border border-accent-500/30 rounded-lg px-2.5 py-2 text-xs font-mono font-bold tracking-widest text-accent-200 uppercase text-center"
              />
              <button
                type="button"
                disabled={isQuickBusy}
                onClick={handleQuickPush}
                className="py-2 px-3 bg-accent-600/25 hover:bg-accent-600/35 border border-accent-500/40 text-accent-200 rounded-lg text-[11px] font-bold disabled:opacity-50 whitespace-nowrap"
              >
                Enviar deste Aparelho
              </button>
              <button
                type="button"
                disabled={isQuickBusy}
                onClick={handleQuickPull}
                className="py-2 px-3 bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 rounded-lg text-[11px] font-bold disabled:opacity-50 whitespace-nowrap"
              >
                Puxar pelo Código
              </button>
            </div>
          </div>

          {/* Cloud Sync (PC <-> Mobile across any network via Private GitHub Gist) */}
          <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <Cloud className="w-4 h-4 text-sky-400" />
                <span>Sync Contínuo na Nuvem (PC ↔ Celular)</span>
              </div>
              {cloudCfg.token && (
                <label className="flex items-center gap-1 text-[11px] text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cloudCfg.autoSync}
                    onChange={(e) => {
                      const next = { ...cloudCfg, autoSync: e.target.checked };
                      saveCloudSyncConfig(next);
                      setCloudCfg(next);
                    }}
                    className="accent-sky-500"
                  />
                  <span>Auto ao abrir</span>
                </label>
              )}
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Usa um <strong>GitHub Gist privado</strong> seu para manter coleção e decks sincronizados até fora do Wi-Fi de casa.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={cloudInput}
                onChange={(e) => setCloudInput(e.target.value)}
                placeholder="Token GitHub (gist) ou MTGA-SYNC:..."
                className="flex-1 bg-zinc-950 border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500/60"
              />
              <button
                type="button"
                onClick={handleSaveCloudToken}
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-medium"
              >
                Salvar
              </button>
            </div>
            {cloudCfg.token && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={isCloudBusy}
                  onClick={handleCloudPush}
                  className="flex-1 py-1.5 px-2.5 bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-200 rounded-lg text-[11px] font-medium disabled:opacity-50"
                >
                  Enviar p/ Nuvem
                </button>
                <button
                  type="button"
                  disabled={isCloudBusy}
                  onClick={handleCloudPull}
                  className="flex-1 py-1.5 px-2.5 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-200 rounded-lg text-[11px] font-medium disabled:opacity-50"
                >
                  Puxar da Nuvem
                </button>
                <button
                  type="button"
                  onClick={handleCopyPairing}
                  className="py-1.5 px-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-[11px] flex items-center gap-1"
                  title="Copiar código para colar no outro aparelho"
                >
                  <Copy className="w-3 h-3" />
                  <span>Parear</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearCloudSyncConfig();
                    setCloudCfg({ token: '', autoSync: true });
                    setCloudInput('');
                  }}
                  className="py-1.5 px-2 bg-zinc-900 hover:text-red-400 text-zinc-500 rounded-lg text-[11px]"
                  title="Remover token"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Offline Access Manager (IndexedDB + Image Cache) */}
          <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <Database className="w-4 h-4 text-accent-400" />
                <span>Acesso Offline (IndexedDB + Imagens)</span>
              </div>
              <span className="text-[11px] text-zinc-400">
                {offlineStatus.cardCount.toLocaleString('pt-BR')} cartas • {offlineStatus.imageCount.toLocaleString('pt-BR')} imgs
              </span>
            </div>

            {hasScryfallUpdate && offlineStatus.cardCount > 0 && (
              <div className="px-2.5 py-1.5 rounded-lg bg-accent-500/15 border border-accent-500/30 text-[11px] text-accent-200 flex items-center justify-between">
                <span>Nova atualização do Scryfall disponível! Toque na sua base para baixar apenas as cartas novas.</span>
              </div>
            )}
            {!hasScryfallUpdate && offlineStatus.complete && offlineStatus.cardCount > 0 && (
              <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-300 flex items-center justify-between">
                <span>
                  ✓ {offlineStatus.scope === 'global' ? 'Base Global' : 'Base Arena'}{' '}
                  {offlineStatus.version === 'normal' ? 'HD' : 'Lite'} instalada e atualizada.
                </span>
              </div>
            )}

            {offlineProgress && (
              <div className="space-y-1 bg-zinc-950/70 border border-white/[0.06] rounded-lg p-2">
                <div className="flex items-center justify-between text-[11px] text-zinc-300">
                  <span className="truncate">{offlineProgress.message}</span>
                  <button
                    type="button"
                    onClick={() => offlineAbortRef.current?.abort()}
                    className="text-red-400 hover:underline ml-2 shrink-0"
                  >
                    Cancelar
                  </button>
                </div>
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent-500 transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((offlineProgress.current / Math.max(1, offlineProgress.total)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { scope: 'arena', version: 'small', label: 'Base Arena Lite', border: 'border-accent-500/25', iconColor: 'text-accent-400' },
                  { scope: 'arena', version: 'normal', label: 'Base Arena HD', border: 'border-accent-500/25', iconColor: 'text-accent-300' },
                  { scope: 'global', version: 'small', label: 'Base Global Lite', border: 'border-accent-500/25', iconColor: 'text-accent-400' },
                  { scope: 'global', version: 'normal', label: 'Base Global HD', border: 'border-accent-500/25', iconColor: 'text-accent-300' },
                ] as const
              ).map((pkg) => {
                const isInstalled =
                  Boolean(offlineStatus.complete) &&
                  offlineStatus.scope === pkg.scope &&
                  offlineStatus.version === pkg.version;
                return (
                  <button
                    key={`${pkg.scope}-${pkg.version}`}
                    type="button"
                    disabled={isOfflineBusy}
                    onClick={() => handleDownloadOfflinePackage(pkg.scope, pkg.version)}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors ${
                      isInstalled
                        ? 'bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-500/40 text-emerald-200'
                        : `bg-zinc-900 hover:bg-zinc-800 border ${pkg.border} text-zinc-100`
                    }`}
                  >
                    {isInstalled ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Download className={`w-3.5 h-3.5 ${pkg.iconColor} shrink-0`} />
                    )}
                    <span>{pkg.label}</span>
                    {isInstalled && (
                      <span className="text-[11px] px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                        {hasScryfallUpdate ? 'Atualizar' : 'OK'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={isOfflineBusy}
              onClick={handleCacheSynergiesAndCombos}
              className="w-full py-2 px-3 rounded-lg bg-accent-950/50 hover:bg-accent-900/50 border border-accent-500/30 text-accent-200 text-[11px] font-medium flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent-400 shrink-0" />
              <span>Cachear Sinergias & Combos (Meus Decks)</span>
            </button>
            <div className="pt-1 flex gap-2">
              <input
                type="file"
                ref={backupInputRef}
                onChange={handleRestoreFullBackup}
                accept=".json"
                className="hidden"
              />
              <button
                type="button"
                onClick={downloadFullBackupJson}
                className="flex-1 py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 text-[11px] font-medium"
              >
                Exportar Backup (.json)
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="flex-1 py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 text-[11px] font-medium"
              >
                Restaurar Backup (.json)
              </button>
            </div>
            {(offlineStatus.cardCount > 0 || offlineStatus.imageCount > 0) && (
              <button
                type="button"
                disabled={isOfflineBusy}
                onClick={handleClearOffline}
                className="text-[11px] text-zinc-500 hover:text-red-400 flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>Limpar dados offline</span>
              </button>
            )}
          </div>

          {/* Read-only Collection Summary */}
          {collection && (
            <div className="pt-2 border-t border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="text-[11px] uppercase font-semibold text-zinc-500 block">
                    Conta Conectada
                  </span>
                  <span className="font-bold text-white text-sm">
                    {collection.accountName || 'Jogador MTGA'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-zinc-500 block">Sincronizado</span>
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

              {/* Wildcards Read-only */}
              <div className="grid grid-cols-4 gap-2">
                <div className="p-2 bg-zinc-900/70 border border-white/[0.05] rounded-lg text-center flex flex-col items-center">
                  <div className="flex items-center gap-1 text-[11px] text-orange-400 font-semibold">
                    <MtgaRarityIcon rarity="mythic" className="w-3 h-3.5" />
                    <span>Míticas</span>
                  </div>
                  <span className="text-lg font-bold text-white">{collection.inventory.wcMythic}</span>
                </div>
                <div className="p-2 bg-zinc-900/70 border border-white/[0.05] rounded-lg text-center flex flex-col items-center">
                  <div className="flex items-center gap-1 text-[11px] text-accent-300 font-semibold">
                    <MtgaRarityIcon rarity="rare" className="w-3 h-3.5" />
                    <span>Raras</span>
                  </div>
                  <span className="text-lg font-bold text-white">{collection.inventory.wcRare}</span>
                </div>
                <div className="p-2 bg-zinc-900/70 border border-white/[0.05] rounded-lg text-center flex flex-col items-center">
                  <div className="flex items-center gap-1 text-[11px] text-sky-400 font-semibold">
                    <MtgaRarityIcon rarity="uncommon" className="w-3 h-3.5" />
                    <span>Incomuns</span>
                  </div>
                  <span className="text-lg font-bold text-white">{collection.inventory.wcUncommon}</span>
                </div>
                <div className="p-2 bg-zinc-900/70 border border-white/[0.05] rounded-lg text-center flex flex-col items-center">
                  <div className="flex items-center gap-1 text-[11px] text-zinc-400 font-semibold">
                    <MtgaRarityIcon rarity="common" className="w-3 h-3.5" />
                    <span>Comuns</span>
                  </div>
                  <span className="text-lg font-bold text-white">{collection.inventory.wcCommon}</span>
                </div>
              </div>

              {/* Currencies */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2 bg-zinc-900/50 border border-white/[0.04] rounded-lg flex items-center justify-center gap-1.5 text-accent-300">
                  <MtgaGoldIcon className="w-4 h-4" />
                  <span className="font-semibold">{collection.inventory.gold.toLocaleString('pt-BR')}</span>
                </div>
                <div className="p-2 bg-zinc-900/50 border border-white/[0.04] rounded-lg flex items-center justify-center gap-1.5 text-sky-300">
                  <MtgaGemIcon className="w-4 h-4" />
                  <span className="font-semibold">{collection.inventory.gems.toLocaleString('pt-BR')}</span>
                </div>
                <div className="p-2 bg-zinc-900/50 border border-white/[0.04] rounded-lg flex items-center justify-center gap-1.5 text-zinc-300">
                  <KeyRound className="w-3.5 h-3.5 text-accent-400" />
                  <span className="font-semibold">{collection.inventory.vaultProgress}%</span>
                </div>
              </div>

              {/* Total & Disconnect */}
              <div className="flex items-center justify-between text-xs text-zinc-400 pt-1">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  {collection.totalUniqueCards.toLocaleString('pt-BR')} cartas únicas ({collection.totalCards.toLocaleString('pt-BR')} cópias)
                </span>
                <button
                  onClick={handleClear}
                  className="text-zinc-500 hover:text-red-400 flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Desconectar</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
  );

  if (inline) {
    return innerCard;
  }

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto touch-none">
      {innerCard}
    </div>
  );
};
