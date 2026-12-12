import React from 'react';
import {
  X,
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
  ChevronDown,
} from 'lucide-react';
import { MtgaGoldIcon, MtgaGemIcon, MtgaRarityIcon } from './MtgaCurrencyIcons';
import { Capacitor } from '@capacitor/core';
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
  getOfflinePendingImages,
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
  requestPcAgentSync,
  saveQuickPairCode,
  setQuickAutoSyncEnabled,
} from '../services/quickPairSync';
import { isWatchingPcLog, startPcLogWatcher, stopPcLogWatcher } from '../services/pcLogWatcher';
import { downloadFullBackupJson, restoreFullBackupFromText } from '../services/fullBackup';
import { APP_LOCALE } from '../i18n/lang';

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
  const isNative = Capacitor.isNativePlatform();
  // No navegador do PC o MtgaTutor-Sync roda na mesma máquina.
  const [pcAddress, setPcAddress] = React.useState(() => getSavedPcSyncAddress() || (isNative ? '' : '127.0.0.1:4747'));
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
  const [showPcAddress, setShowPcAddress] = React.useState(false);
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [showModePicker, setShowModePicker] = React.useState(false);
  const [pickScope, setPickScope] = React.useState<OfflineCatalogScope>('arena');
  const [pickVersion, setPickVersion] = React.useState<'small' | 'normal'>('small');
  const [pendingImages, setPendingImages] = React.useState<{ total: number; missing: number } | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const statusRef = React.useRef<HTMLDivElement>(null);
  // A mensagem fica no topo; rola até ela para o resultado não passar despercebido.
  React.useEffect(() => {
    if (statusMessage) statusRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [statusMessage]);
  const backupInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    getOfflineStatus().then((st) => {
      setOfflineStatus(st);
      if (st.scope) setPickScope(st.scope);
      if (st.version) setPickVersion(st.version);
    });
    checkOfflineUpdateAvailable().then((res) => setHasScryfallUpdate(res.hasUpdate));
  }, []);

  // Conta quantas imagens do pacote instalado ainda faltam (só a diferença será baixada).
  React.useEffect(() => {
    if (offlineStatus.cardCount === 0 || !offlineStatus.scope) {
      setPendingImages(null);
      return;
    }
    if (isOfflineBusy) return; // durante o download a barra de progresso já mostra o andamento
    let alive = true;
    getOfflinePendingImages(offlineStatus.version ?? null).then((r) => {
      if (alive) setPendingImages(r);
    });
    return () => {
      alive = false;
    };
  }, [offlineStatus.cardCount, offlineStatus.imageCount, offlineStatus.scope, offlineStatus.version, isOfflineBusy]);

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
        text: `Sincronizado da nuvem (${payload.collection?.totalUniqueCards?.toLocaleString(APP_LOCALE) ?? 0} cartas e ${payload.decks?.length ?? 0} decks).`,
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

  const handleDownloadOfflinePackage = async (scope: OfflineCatalogScope, version: 'small' | 'normal'): Promise<boolean> => {
    offlineAbortRef.current?.abort();
    const ctrl = new AbortController();
    offlineAbortRef.current = ctrl;
    setIsOfflineBusy(true);
    setStatusMessage(null);
    const label = `${scope === 'arena' ? 'Cartas do Arena' : 'Todas as cartas'} (${version === 'small' ? 'leve' : 'HD'})`;
    try {
      const st = await downloadFullOfflinePackage(scope, version, setOfflineProgress, ctrl.signal);
      setOfflineStatus(st);
      setHasScryfallUpdate(false);
      const novas = st.newImagesDownloaded ?? 0;
      setStatusMessage({
        type: 'success',
        text:
          novas === 0
            ? `✓ ${label}: já estava tudo baixado.`
            : `✓ ${label}: ${novas.toLocaleString(APP_LOCALE)} imagens novas baixadas. Total offline: ${st.cardCount.toLocaleString(APP_LOCALE)} cartas.`,
      });
      return true;
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setStatusMessage({ type: 'error', text: err.message || `Erro ao baixar ${label}.` });
      }
      return false;
    } finally {
      setIsOfflineBusy(false);
      setOfflineProgress(null);
      setOfflineStatus(await getOfflineStatus());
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
    // Com código de pareamento, o botão pede direto ao agente do PC (sem IP, sem abrir nada no PC).
    const pairCode = getSavedQuickPairCode();
    if (!e && pairCode.length >= 4) {
      setIsSyncing(true);
      setStatusMessage(null);
      try {
        const res = await requestPcAgentSync(pairCode);
        const col = getPlayerCollection();
        if (col) onCollectionUpdated(col);
        setStatusMessage({
          type: 'success',
          text: `✓ Coleção atualizada do PC: ${res.collectionCards.toLocaleString(APP_LOCALE)} cartas, curingas e decks.`,
        });
      } catch (err: any) {
        setStatusMessage({ type: 'error', text: String(err?.message || 'Falha ao falar com o PC.') });
      } finally {
        setIsSyncing(false);
      }
      return;
    }
    if (!pcAddress.trim()) {
      setShowPcAddress(true);
      setStatusMessage({ type: 'error', text: 'Digite o IP que o MtgaTutor-Sync mostra no PC.' });
      return;
    }

    setIsSyncing(true);
    setStatusMessage(null);
    try {
      const synced = await syncFromPcServer(pcAddress);
      onCollectionUpdated(getPlayerCollection() || synced);
      setShowPcAddress(false);
      setStatusMessage({
        type: 'success',
        text: `✓ Coleção atualizada do PC: ${synced.totalUniqueCards.toLocaleString(APP_LOCALE)} cartas, curingas e decks.`,
      });
    } catch (err: any) {
      const msg = String(err?.message || '');
      const offline = err?.name === 'AbortError' || /fetch|network|failed|abort/i.test(msg);
      setStatusMessage({
        type: 'error',
        text: offline
          ? `O PC (${pcAddress.trim()}) não respondeu. Confira se o MtgaTutor-Sync está aberto no PC e se o celular está no mesmo Wi-Fi.`
          : msg || 'Falha ao conectar com o PC.',
      });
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
        throw new Error(
          'Este Player.log não tem dados de coleção. No MTGA, ative Opções → Conta → Registros Detalhados e reinicie o jogo.'
        );
      }

      const before = getPlayerCollection()?.totalUniqueCards ?? 0;
      const merged = savePlayerCollection(parsed);
      onCollectionUpdated(merged);
      resolveCollectionCardNames(merged).catch(() => {});
      const added = Math.max(0, merged.totalUniqueCards - before);
      setStatusMessage({
        type: 'success',
        text: `✓ Coleção atualizada: ${merged.totalUniqueCards.toLocaleString(APP_LOCALE)} cartas${
          added > 0 ? ` (+${added.toLocaleString(APP_LOCALE)} novas)` : ''
        }${hasInventory ? ', curingas e saldos' : ''} atualizados.`,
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
        text: `✓ Sincronizado via código ${quickCode.trim().toUpperCase()}! ${res.collectionCards.toLocaleString(APP_LOCALE)} cartas e ${res.decksCount} decks atualizados.`,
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
        text: `✓ Backup restaurado! ${res.collectionCards.toLocaleString(APP_LOCALE)} cartas e ${res.decksCount} decks carregados.`,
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

  const fmtDate = (iso?: string | number | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(APP_LOCALE, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };
  const offlineInstalled = offlineStatus.cardCount > 0 && Boolean(offlineStatus.scope);
  const missingImgs = pendingImages?.missing ?? 0;
  // Sem qualidade escolhida ainda: só o catálogo (texto) foi baixado; a tela pede a escolha.
  const qualityChosen = Boolean(offlineStatus.version);
  const hasPending =
    offlineInstalled && qualityChosen && (hasScryfallUpdate || missingImgs > 0 || !offlineStatus.complete);
  const pendingLabel = [
    hasScryfallUpdate ? 'catálogo novo' : '',
    missingImgs > 0 ? `${missingImgs.toLocaleString(APP_LOCALE)} imagens` : '',
  ]
    .filter(Boolean)
    .join(' + ');
  const inv = collection?.inventory;
  // Tamanho medido no celular: imagem leve ~14 KB, HD ~100 KB.
  const estimateSize = (scope: OfflineCatalogScope, version: 'small' | 'normal') => {
    const cards = scope === 'global' ? 36500 : 13000;
    const mb = (cards * (version === 'normal' ? 100 : 14)) / 1024;
    return mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} GB` : `${Math.round(mb / 10) * 10} MB`;
  };

  const innerCard = (
    <div
      className={
        inline
          ? 'bg-surface border border-white/[0.08] rounded-2xl w-full max-w-2xl mx-auto flex flex-col shadow-xl overflow-hidden'
          : 'bg-surface border border-white/[0.08] rounded-xl w-full max-w-md max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto'
      }
    >
      <div className="px-4 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
        <h2 className="text-sm font-bold text-white tracking-tight">Coleção & Offline</h2>
        {!inline && onClose && (
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={inline ? 'p-4 sm:p-5 space-y-4' : 'p-4 overflow-y-auto space-y-4'}>
        {statusMessage && (
          <div
            ref={statusRef}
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

        {/* 1) Coleção */}
        <section className="p-3.5 bg-elevated border border-white/[0.07] rounded-xl space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] uppercase font-semibold text-zinc-500 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" /> Sua coleção
              </span>
              {collection ? (
                <>
                  <div className="text-lg font-bold text-white leading-tight">
                    {collection.totalUniqueCards.toLocaleString(APP_LOCALE)} cartas
                  </div>
                  <div className="text-[11px] text-zinc-400">Atualizada em {fmtDate(collection.lastUpdated)}</div>
                </>
              ) : (
                <div className="text-sm text-zinc-300">Nenhuma coleção neste aparelho ainda.</div>
              )}
            </div>
            {inv && (
              <div className="grid grid-cols-4 gap-1.5 text-center shrink-0">
                {(
                  [
                    ['mythic', inv.wcMythic],
                    ['rare', inv.wcRare],
                    ['uncommon', inv.wcUncommon],
                    ['common', inv.wcCommon],
                  ] as const
                ).map(([r, n]) => (
                  <div key={r} className="flex flex-col items-center px-1" title="Curingas">
                    <MtgaRarityIcon rarity={r} className="w-3 h-3.5" />
                    <span className="text-xs font-bold text-white">{n}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {inv && (
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="flex items-center gap-1 text-accent-300">
                <MtgaGoldIcon className="w-3.5 h-3.5" />
                {inv.gold.toLocaleString(APP_LOCALE)}
              </span>
              <span className="flex items-center gap-1 text-sky-300">
                <MtgaGemIcon className="w-3.5 h-3.5" />
                {inv.gems.toLocaleString(APP_LOCALE)}
              </span>
              <span>Cofre {inv.vaultProgress}%</span>
            </div>
          )}

          <button
            type="button"
            disabled={isSyncing}
            onClick={() => handlePcSync()}
            className="w-full py-2.5 px-3 bg-accent-400 hover:bg-accent-300 disabled:opacity-50 text-zinc-950 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Buscando no PC...' : 'Atualizar coleção'}</span>
          </button>
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            {getSavedQuickPairCode().length >= 4
              ? 'Pede ao PC a coleção inteira lida do MTGA (cartas, curingas e decks). Basta o PC estar ligado com o MTGA aberto; funciona em qualquer rede.'
              : 'Traz a coleção inteira lida do MTGA no PC (cartas, curingas e decks). O PC precisa estar com o MtgaTutor-Sync aberto e no mesmo Wi-Fi.'}
          </p>
          {getSavedQuickPairCode().length >= 4 ? null : showPcAddress || !pcAddress.trim() ? (
            <form onSubmit={handlePcSync} className="flex gap-2">
              <input
                type="text"
                inputMode="url"
                value={pcAddress}
                onChange={(e) => setPcAddress(e.target.value)}
                placeholder="IP do PC, ex: 192.168.18.10"
                className="flex-1 min-w-0 px-3 py-2 bg-black/40 border border-white/[0.1] rounded-lg text-xs text-white placeholder-zinc-500 font-mono focus:outline-hidden focus:border-accent-500"
              />
              <button
                type="submit"
                disabled={isSyncing}
                className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-100 rounded-lg text-xs font-semibold shrink-0"
              >
                Salvar
              </button>
            </form>
          ) : (
            <div className="text-[11px] text-zinc-500">
              PC: <span className="font-mono text-zinc-300">{pcAddress}</span>{' '}
              <button type="button" onClick={() => setShowPcAddress(true)} className="text-accent-300 hover:underline">
                trocar
              </button>
            </div>
          )}
        </section>

        {/* 2) Offline */}
        <section className="p-3.5 bg-elevated border border-white/[0.07] rounded-xl space-y-3">
          <span className="text-[11px] uppercase font-semibold text-zinc-500 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" /> Cartas para usar sem internet
          </span>

          {offlineInstalled ? (
            <div className="space-y-2">
              <div className="text-lg font-bold text-white leading-tight">
                {offlineStatus.cardCount.toLocaleString(APP_LOCALE)} cartas baixadas
              </div>
              <ul className="text-[11px] text-zinc-300 space-y-0.5">
                <li>
                  <span className="text-zinc-500">Quais cartas:</span>{' '}
                  {offlineStatus.scope === 'global' ? 'todas as cartas do Magic' : 'só as cartas que existem no Arena'}
                </li>
                <li>
                  <span className="text-zinc-500">Qualidade das imagens:</span>{' '}
                  {!qualityChosen
                    ? isOfflineBusy
                      ? 'baixando agora'
                      : 'nenhuma escolhida ainda'
                    : offlineStatus.version === 'normal'
                      ? 'HD (mais nítidas, ocupam mais espaço)'
                      : 'leve (menores, economizam espaço)'}
                </li>
              </ul>
              {!pendingImages && !isOfflineBusy && <div className="text-[11px] text-zinc-500">Contando imagens...</div>}
              {pendingImages && pendingImages.total > 0 && !isOfflineBusy && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-zinc-400">
                    <span>
                      Imagens: {(pendingImages.total - pendingImages.missing).toLocaleString(APP_LOCALE)} de{' '}
                      {pendingImages.total.toLocaleString(APP_LOCALE)}
                    </span>
                    <span>
                      {Math.floor(((pendingImages.total - pendingImages.missing) / pendingImages.total) * 100)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${((pendingImages.total - pendingImages.missing) / pendingImages.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              {isOfflineBusy ? null : !qualityChosen ? (
                <div className="text-[11px] text-amber-300">
                  O texto das cartas já funciona sem internet. Para ver as imagens offline, escolha a qualidade abaixo e
                  toque em Baixar.
                </div>
              ) : !hasPending ? (
                <div className="text-[11px] text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Tudo baixado. O app funciona sem internet.
                </div>
              ) : (
                <div className="text-[11px] text-amber-300">
                  Falta baixar: {pendingLabel || 'terminar o download'}. Sem internet, essas cartas aparecem sem imagem.
                </div>
              )}
              {offlineStatus.updatedAt && (
                <div className="text-[10px] text-zinc-500">Última atualização: {fmtDate(offlineStatus.updatedAt)}</div>
              )}
            </div>
          ) : (
            <div>
              <div className="text-lg font-bold text-white leading-tight">Nenhuma carta baixada</div>
              <p className="text-[11px] text-zinc-400">
                Sem internet o app não mostra cartas nem imagens. Escolha abaixo o que baixar.
              </p>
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
                  Pausar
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
              <div className="text-[10px] text-zinc-500">Pode pausar: depois ele continua de onde parou.</div>
            </div>
          )}

          {hasPending && !showModePicker && !isOfflineBusy && (
            <button
              type="button"
              disabled={isOfflineBusy}
              onClick={() =>
                handleDownloadOfflinePackage(offlineStatus.scope || 'arena', offlineStatus.version === 'normal' ? 'normal' : 'small')
              }
              className="w-full py-2.5 px-3 bg-accent-400 hover:bg-accent-300 disabled:opacity-50 text-zinc-950 rounded-lg text-xs font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar o que falta{pendingLabel ? ` (${pendingLabel})` : ''}</span>
            </button>
          )}

          {!isOfflineBusy && (!offlineInstalled || !qualityChosen || showModePicker) && (
            <div className="space-y-2">
              <div className="text-[11px] text-zinc-400">Quais cartas?</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['arena', 'Só do Arena', '~13 mil cartas'],
                    ['global', 'Todas do Magic', '~36 mil cartas'],
                  ] as const
                ).map(([v, label, hint]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setPickScope(v)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border text-center ${
                      pickScope === v
                        ? 'bg-accent-500/20 border-accent-500/50 text-accent-100'
                        : 'bg-zinc-900 border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    <div>{label}</div>
                    <div className="text-[10px] text-zinc-500 font-normal">{hint}</div>
                  </button>
                ))}
              </div>
              <div className="text-[11px] text-zinc-400">Qualidade das imagens?</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['small', 'Leve', 'menor, ocupa pouco'],
                    ['normal', 'HD', 'nítida, ~6x mais espaço'],
                  ] as const
                ).map(([v, label, hint]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setPickVersion(v)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border text-center ${
                      pickVersion === v
                        ? 'bg-accent-500/20 border-accent-500/50 text-accent-100'
                        : 'bg-zinc-900 border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    <div>{label}</div>
                    <div className="text-[10px] text-zinc-500 font-normal">{hint}</div>
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={isOfflineBusy}
                onClick={async () => {
                  const ok = await handleDownloadOfflinePackage(pickScope, pickVersion);
                  if (ok) setShowModePicker(false);
                }}
                className="w-full py-2.5 px-3 bg-accent-400 hover:bg-accent-300 disabled:opacity-50 text-zinc-950 rounded-lg text-xs font-bold flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar (≈ {estimateSize(pickScope, pickVersion)})</span>
              </button>
              <p className="text-[10px] text-zinc-500">Só baixa o que ainda não está no aparelho. Use Wi-Fi.</p>
            </div>
          )}

          {offlineInstalled && qualityChosen && (
            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                disabled={isOfflineBusy}
                onClick={() => setShowModePicker((s) => !s)}
                className="text-accent-300 hover:underline disabled:opacity-50"
              >
                {showModePicker ? 'Cancelar' : 'Mudar o que baixar'}
              </button>
              <button
                type="button"
                disabled={isOfflineBusy}
                onClick={handleClearOffline}
                className="text-zinc-500 hover:text-red-400 flex items-center gap-1 disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" /> Apagar tudo
              </button>
            </div>
          )}
        </section>

        {/* 3) Avançado */}
        <section className="border border-white/[0.06] rounded-xl">
          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs text-zinc-300 hover:text-white"
          >
            <span className="text-left">
              Outras opções <span className="text-zinc-500">· sync sem Wi-Fi, backup</span>
            </span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
          </button>
          {showAdvanced && (
            <div className="px-3.5 pb-3.5 space-y-4">
              <p className="text-[11px] text-zinc-500">
                Não precisa usar no dia a dia. Serve para sincronizar quando o celular não está no mesmo Wi-Fi do PC
                (código ou nuvem) e para salvar ou restaurar um backup.
              </p>
          {!isNative && (
            <div className="space-y-1.5">
              <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept=".log,.txt" className="hidden" />
              <button
                type="button"
                disabled={isSyncing}
                onClick={handlePickLogNoBat}
                className="w-full py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 text-[11px] font-medium flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar Player.log (parcial, sem o MtgaTutor-Sync)</span>
              </button>
              {isWatchingLog && (
                <div className="flex items-center justify-between text-[11px] text-emerald-300">
                  <span>● Acompanhando o Player.log a cada 15 s</span>
                  <button
                    type="button"
                    onClick={() => {
                      stopPcLogWatcher();
                      setIsWatchingLog(false);
                    }}
                    className="text-zinc-400 hover:text-white underline"
                  >
                    Parar
                  </button>
                </div>
              )}
            </div>
          )}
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

              <div className="pt-2 border-t border-white/[0.06] space-y-2">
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
                {collection && (
                  <button
                    onClick={handleClear}
                    className="text-[11px] text-zinc-500 hover:text-red-400 flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remover coleção deste aparelho</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );


  if (inline) {
    return innerCard;
  }

  return (
    <div
      onClick={(e) => {
        // Fecha só ao tocar no fundo escuro; cliques dentro do cartão não podem fechar a janela.
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      {innerCard}
    </div>
  );
};
