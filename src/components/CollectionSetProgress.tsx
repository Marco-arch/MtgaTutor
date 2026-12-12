import { APP_LOCALE } from '../i18n/lang';
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Package, Coins } from 'lucide-react';
import type { LocalCardEntry } from '../services/scryfallCardFilter';
import type { ScryfallSetInfo } from '../services/scryfallSets';
import { getPlayerCollection } from '../services/collectionStorage';
import { loadSavedDecks } from '../services/deckStorage';
import { computeGlobalPackRoi } from '../services/packRecommender';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { ManaIcon } from './ManaSymbols';
import {
  buildOwnershipIndex,
  computeSetCompletion,
  ensureBundledRosters,
  getBundledSetInfo,
  getCachedRoster,
  isRosterStale,
  setOfEntry,
  loadRoster,
  RARITIES,
  COLOR_KEYS,
  type SetCompletion,
  type Tally,
} from '../services/setCompletion';

interface CollectionSetProgressProps {
  entries: LocalCardEntry[];
  sets: ScryfallSetInfo[];
  activeSetCode: string;
  onSelectSet: (code: string) => void;
}

const EXCLUDED_SET_TYPES = new Set(['commander', 'promo', 'funny', 'minigame', 'token', 'memorabilia']);
const COLLAPSED_COUNT = 8;

const RARITY_LABEL: Record<string, string> = { common: 'Comum', uncommon: 'Incomum', rare: 'Rara', mythic: 'Mítica' };
const COLOR_LABEL: Record<string, string> = { W: 'Branco', U: 'Azul', B: 'Preto', R: 'Vermelho', G: 'Verde', C: 'Incolor' };

interface SetRow {
  code: string;
  name: string;
  iconUrl?: string;
  releasedAt: string;
  printedSize?: number;
}

const ProgressRing: React.FC<{
  pct: number | null;
  size: number;
  stroke: number;
  glow?: boolean;
  children?: React.ReactNode;
}> = ({ pct, size, stroke, glow, children }) => {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const done = pct !== null && pct >= 100;
  const color = done ? '#fbbf24' : '#22d3ee';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className={`-rotate-90 ${pct === null ? 'animate-pulse' : ''}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="rgba(9,9,11,0.9)"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
        />
        {pct !== null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ - (Math.min(100, pct) / 100) * circ}
            style={{
              filter: glow ? `drop-shadow(0 0 5px ${color})` : undefined,
              transition: 'stroke-dashoffset 0.6s ease',
            }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
};

const TallyRow: React.FC<{ icon: React.ReactNode; label: string; tally: Tally }> = ({ icon, label, tally }) => {
  const pct = tally.total > 0 ? (tally.owned / tally.total) * 100 : 0;
  const done = tally.total > 0 && tally.owned >= tally.total;
  return (
    <div className="flex items-center gap-2.5" title={label}>
      <span className="w-5 flex justify-center shrink-0">{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between text-[11px] leading-none mb-1">
          <span className="text-zinc-400">{label}</span>
          <span className={`font-mono font-semibold ${done ? 'text-amber-300' : 'text-zinc-200'}`}>
            {tally.owned}/{tally.total}
          </span>
        </div>
        <div className="h-1.5 bg-zinc-800/80 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              done ? 'bg-amber-400' : 'bg-gradient-to-r from-sky-600 to-cyan-300'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export const CollectionSetProgress: React.FC<CollectionSetProgressProps> = ({
  entries,
  sets,
  activeSetCode,
  onSelectSet,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [rosterTick, setRosterTick] = useState(0);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const [bundleReady, setBundleReady] = useState(false);

  // Índice de sets embutido no app: lista e progresso aparecem sem esperar a rede.
  useEffect(() => {
    let alive = true;
    ensureBundledRosters().then(() => {
      if (alive) setBundleReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Sets em que o jogador tem cartas (pela impressão que o Arena registrou).
  const setRows = useMemo<SetRow[]>(() => {
    void bundleReady; // com o índice, o set de cada grpId fica conhecido na hora
    const owned = new Set<string>();
    for (const e of entries) {
      const code = setOfEntry(e);
      if (code) owned.add(code);
    }
    const info = new Map(sets.map((s) => [s.code.toUpperCase(), s]));
    const todayIso = new Date().toISOString().slice(0, 10);
    const rows: SetRow[] = [];
    for (const code of owned) {
      // Lista da Scryfall (pode falhar no celular) com o índice embutido como reserva.
      const live = info.get(code);
      const local = getBundledSetInfo(code);
      const setType = live?.set_type || local?.setType || '';
      const digital = live ? Boolean(live.digital) : Boolean(local?.digital);
      const releasedAt = live?.released_at || local?.releasedAt || '';
      if (EXCLUDED_SET_TYPES.has(setType)) continue;
      if (setType === 'masters' && !digital) continue;
      if (releasedAt && releasedAt > todayIso) continue;
      if (live && live.card_count < 30) continue;
      rows.push({
        code,
        name: live?.name || local?.name || code,
        iconUrl: live?.icon_svg_uri || local?.iconUrl || undefined,
        releasedAt,
        printedSize: live?.printed_size,
      });
    }
    // Mais recente → mais antigo; mesma data: set principal antes dos complementares.
    return rows.sort((a, b) => b.releasedAt.localeCompare(a.releasedAt) || a.code.length - b.code.length || a.code.localeCompare(b.code));
  }, [entries, sets, bundleReady]);

  // Só vai à rede para sets ausentes do índice (lançados depois do build) ou recentes desatualizados.
  useEffect(() => {
    if (!bundleReady) return;
    let cancelled = false;
    const active = activeSetCode.toUpperCase();
    const queue = [...setRows].sort((a, b) => Number(b.code === active) - Number(a.code === active));
    (async () => {
      for (const row of queue) {
        if (cancelled) return;
        if (!isRosterStale(row.code, row.releasedAt)) continue;
        const roster = await loadRoster(row.code, { printedSize: row.printedSize, releasedAt: row.releasedAt });
        if (cancelled) return;
        if (!roster || roster.length === 0) setFailed((prev) => new Set(prev).add(row.code));
        setRosterTick((t) => t + 1);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setRows, activeSetCode, bundleReady]);

  // bundleReady: setOfEntry passa a resolver o set pelo índice
  const index = useMemo(() => buildOwnershipIndex(entries), [entries, bundleReady]);

  const completions = useMemo(() => {
    void rosterTick; // recalcula quando chega um roster novo
    const map = new Map<string, SetCompletion>();
    for (const row of setRows) {
      const roster = getCachedRoster(row.code);
      if (roster && roster.length > 0) map.set(row.code, computeSetCompletion(row.code, roster, index));
    }
    return map;
  }, [setRows, index, rosterTick]);

  // Sets que não têm cartas no Arena (ou falharam) não ficam presos em "carregando".
  const visibleRows = useMemo(
    () => setRows.filter((r) => completions.has(r.code) || !failed.has(r.code)),
    [setRows, completions, failed]
  );

  const packRoi = useMemo(() => {
    return computeGlobalPackRoi(loadSavedDecks(), getPlayerCollection());
  }, [entries.length]);

  if (visibleRows.length === 0) return null;

  const activeRow = visibleRows.find((r) => r.code === activeSetCode.toUpperCase()) || null;
  const activeStats = activeRow ? completions.get(activeRow.code) || null : null;
  const displayed = expanded ? visibleRows : visibleRows.slice(0, COLLAPSED_COUNT);
  const loadedCount = visibleRows.filter((r) => completions.has(r.code)).length;

  return (
    <div className="bg-surface border border-white/[0.08] rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-zinc-200 min-w-0">
          <Package className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="truncate">Progresso por Coleção</span>
          <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[11px] text-sky-200 font-semibold whitespace-nowrap shrink-0">
            {visibleRows.length} sets
          </span>
          {loadedCount < visibleRows.length && <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400 shrink-0" />}
        </div>
        <span className="flex items-center gap-1 text-[11px] font-semibold text-zinc-400 whitespace-nowrap shrink-0">
          <span>{expanded ? 'Recolher' : 'Ver todas'}</span>
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </span>
      </button>

      {/* Medalhões dos sets */}
      <div
        className={`px-3 pb-3 pt-3 border-t border-white/[0.05] grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-x-1 gap-y-3 ${
          expanded ? 'max-h-96 overflow-y-auto overscroll-contain' : ''
        }`}
      >
        {displayed.map((row) => {
          const st = completions.get(row.code);
          const isSelected = activeRow?.code === row.code;
          return (
            <button
              key={row.code}
              type="button"
              onClick={() => onSelectSet(isSelected ? '' : row.code)}
              title={st ? `${row.name}: ${st.owned}/${st.total} cartas` : row.name}
              className={`group flex flex-col items-center gap-1 rounded-xl py-1.5 transition-colors ${
                isSelected ? 'bg-sky-500/10' : 'hover:bg-white/[0.03]'
              }`}
            >
              <div
                className={`rounded-full transition-transform ${
                  isSelected ? 'scale-105 shadow-[0_0_18px_rgba(34,211,238,0.45)]' : 'group-hover:scale-105'
                }`}
              >
                <ProgressRing pct={st ? st.pct : null} size={54} stroke={4} glow={isSelected}>
                  {row.iconUrl ? (
                    <img src={row.iconUrl} alt={row.code} className="w-6 h-6 invert opacity-90" loading="lazy" />
                  ) : (
                    <span className="text-[10px] font-bold text-zinc-200">{row.code}</span>
                  )}
                </ProgressRing>
              </div>
              <span className={`text-[11px] font-bold leading-none ${isSelected ? 'text-sky-200' : 'text-zinc-200'}`}>
                {st ? `${st.pct}%` : '…'}
              </span>
              <span className="text-[10px] leading-none text-zinc-500 font-mono">{row.code}</span>
            </button>
          );
        })}
      </div>

      {/* Painel do set selecionado */}
      {activeRow && (
        <div className="px-4 py-4 border-t border-sky-500/20 bg-gradient-to-b from-sky-950/30 to-zinc-950/80">
          <div className="flex items-center gap-4 mb-4">
            <ProgressRing pct={activeStats ? activeStats.pct : null} size={76} stroke={5} glow>
              <div className="flex flex-col items-center leading-none">
                {activeRow.iconUrl && <img src={activeRow.iconUrl} alt="" className="w-6 h-6 invert mb-1" />}
                <span className="text-[11px] font-bold text-white">{activeStats ? `${activeStats.pct}%` : '…'}</span>
              </div>
            </ProgressRing>
            <div className="min-w-0">
              <h4 className="text-base font-extrabold text-white leading-tight truncate">{activeRow.name}</h4>
              {activeRow.releasedAt && (
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Lançamento:{' '}
                  {new Date(`${activeRow.releasedAt}T12:00:00Z`).toLocaleDateString(APP_LOCALE, {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              )}
              {activeStats ? (
                <p className="text-xs text-zinc-300 mt-1">
                  <strong className="text-white">{activeStats.owned}</strong> de {activeStats.total} cartas
                  <span className="text-zinc-500"> · </span>
                  <span className="text-zinc-400">{activeStats.playsets} com 4 cópias</span>
                </p>
              ) : (
                <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                  Carregando a lista de cartas do set…
                </p>
              )}
            </div>
          </div>

          {activeStats && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
              <div className="space-y-2.5">
                {RARITIES.map((rar) => (
                  <TallyRow
                    key={rar}
                    label={RARITY_LABEL[rar]}
                    tally={activeStats.rarity[rar]}
                    icon={<MtgaRarityIcon rarity={rar} className="w-3.5 h-4" />}
                  />
                ))}
              </div>
              <div className="space-y-2.5">
                {COLOR_KEYS.map((col) => (
                  <TallyRow
                    key={col}
                    label={COLOR_LABEL[col]}
                    tally={activeStats.color[col]}
                    icon={<ManaIcon color={col} size="xs" />}
                  />
                ))}
              </div>
            </div>
          )}
          <p className="text-[10px] text-zinc-500 mt-3">
            Conta como o MTGA: cartas únicas do set (sem terrenos básicos) com pelo menos 1 cópia. Multicoloridas contam
            em cada cor.
          </p>
        </div>
      )}

      {expanded && packRoi.length > 0 && (
        <div className="px-4 py-3 border-t border-white/[0.06] bg-accent-950/15 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent-300 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5" />
              Onde Gastar Ouro (Melhores Pacotes p/ Seus Decks)
            </span>
            <span className="text-[11px] text-zinc-400">Toque para filtrar a coleção</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {packRoi.map((roi) => (
              <button
                key={roi.setCode}
                type="button"
                onClick={() => onSelectSet(roi.setCode)}
                className="text-left p-2.5 rounded-xl bg-zinc-950/70 hover:bg-zinc-900 border border-accent-500/25 hover:border-accent-400/50 transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">
                    {roi.setCode} — {roi.setName}
                  </span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-accent-500/20 text-accent-300 font-bold shrink-0">
                    {roi.decksImpacted} deck(s)
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  Faltam <strong className="text-accent-300">{roi.missingMythics}M</strong> •{' '}
                  <strong className="text-accent-200">{roi.missingRares}R</strong> ({roi.sampleCards.slice(0, 2).join(', ')})
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
