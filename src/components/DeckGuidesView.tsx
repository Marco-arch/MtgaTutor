import React from 'react';
import {
  GraduationCap,
  Trophy,
  PiggyBank,
  Library,
  ChevronDown,
  Loader2,
  Sparkles,
  RefreshCw,
  Save,
  Search,
} from 'lucide-react';
import type { Deck, DeckCraftingReport, MTGAFormat, PlayerCollection } from '../types';
import {
  BEGINNER_DECK_GUIDES,
  BUDGET_TIERS,
  GUIDE_FORMATS,
  type BeginnerDeckGuide,
} from '../data/deckGuidesData';
import {
  fetchFullMoxfieldDeck,
  isValidMoxfieldSizeForFormat,
  searchMoxfieldDecks,
  type MoxfieldDeckSummary,
} from '../services/moxfieldSearch';
import { compareDeckWithCollection } from '../services/collectionStorage';
import { adaptDeckToCollection, type DeckAdaptationResult } from '../services/deckCollectionAdapter';
import type { RecommenderFormat } from '../services/deckLegality';
import { MoxfieldDeckCard } from './MoxfieldDeckCard';
import { ManaSymbols } from './ManaSymbols';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';

type GuideTab = 'beginner' | 'meta' | 'budget' | 'collection';

interface DeckGuidesViewProps {
  collection: PlayerCollection | null;
  decks: Deck[];
  arenaOnly: boolean;
  onOpenDeck: (deck: Deck) => void;
  onSaveDeck: (deck: Deck) => void;
  onOpenSync: () => void;
}

const RECOMMENDER_FORMATS: RecommenderFormat[] = [
  'brawl', 'standard_brawl', 'standard', 'historic', 'explorer', 'timeless', 'alchemy', 'commander', 'modern',
];
const RECENT_DAYS = 120;
const MAX_SCAN = 24;

const toRecommenderFormat = (f: MTGAFormat): RecommenderFormat =>
  (RECOMMENDER_FORMATS as string[]).includes(f) ? (f as RecommenderFormat) : 'standard';

const wildcardScore = (r: { rare: number; mythic: number; uncommon: number }) =>
  r.mythic * 4 + r.rare * 3 + r.uncommon * 0.5;

const RarityCost: React.FC<{ counts: { mythic: number; rare: number; uncommon: number; common: number }; label: string }> = ({
  counts,
  label,
}) => (
  <div className="flex flex-wrap items-center gap-2 text-[11px]">
    <span className="text-zinc-500">{label}</span>
    <span className="inline-flex items-center gap-1 font-bold text-orange-400" title="Míticas">
      <MtgaRarityIcon rarity="mythic" className="w-3 h-3.5" />
      {counts.mythic}
    </span>
    <span className="inline-flex items-center gap-1 font-bold text-accent-300" title="Raras">
      <MtgaRarityIcon rarity="rare" className="w-3 h-3.5" />
      {counts.rare}
    </span>
    <span className="inline-flex items-center gap-1 font-bold text-sky-400" title="Incomuns">
      <MtgaRarityIcon rarity="uncommon" className="w-3 h-3.5" />
      {counts.uncommon}
    </span>
    <span className="inline-flex items-center gap-1 font-bold text-zinc-300" title="Comuns">
      <MtgaRarityIcon rarity="common" className="w-3 h-3.5" />
      {counts.common}
    </span>
  </div>
);

const GuideCard: React.FC<{ guide: BeginnerDeckGuide; onFindLists: (g: BeginnerDeckGuide) => void }> = ({
  guide,
  onFindLists,
}) => {
  const [open, setOpen] = React.useState(false);
  const diffColor =
    guide.difficulty === 'Fácil' ? 'text-emerald-400' : guide.difficulty === 'Médio' ? 'text-amber-400' : 'text-rose-400';
  return (
    <div className="bg-surface border border-white/[0.07] rounded-2xl p-4 space-y-3">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full text-left space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white">{guide.name}</h3>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px]">
              <ManaSymbols manaCost={guide.colors.map((c) => `{${c}}`).join("")} />
              <span className="text-zinc-400">{guide.style}</span>
              <span className={`font-semibold ${diffColor}`}>{guide.difficulty}</span>
            </div>
          </div>
          <ChevronDown className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
        <p className="text-xs text-zinc-300 leading-relaxed">{guide.summary}</p>
      </button>

      {open && (
        <div className="space-y-3 text-xs text-zinc-300 leading-relaxed border-t border-white/[0.06] pt-3">
          <p>
            <strong className="text-white">Como vence:</strong> {guide.howToWin}
          </p>
          <div className="space-y-1">
            <p className="font-semibold text-white">Plano de jogo</p>
            <p><span className="text-accent-300">Início:</span> {guide.gamePlan.early}</p>
            <p><span className="text-accent-300">Meio:</span> {guide.gamePlan.mid}</p>
            <p><span className="text-accent-300">Final:</span> {guide.gamePlan.late}</p>
          </div>
          <div>
            <p className="font-semibold text-white">Mulligan</p>
            <ul className="list-disc pl-4 space-y-0.5">{guide.mulligan.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
          <div>
            <p className="font-semibold text-white">Erros comuns</p>
            <ul className="list-disc pl-4 space-y-0.5">{guide.commonMistakes.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
          <p>
            <strong className="text-white">Orçamento:</strong> {guide.budgetTips}
          </p>
          <button
            type="button"
            onClick={() => onFindLists(guide)}
            className="px-3 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            Ver listas atuais no Moxfield
          </button>
        </div>
      )}
    </div>
  );
};

export const DeckGuidesView: React.FC<DeckGuidesViewProps> = ({
  collection,
  decks,
  arenaOnly,
  onOpenDeck,
  onSaveDeck,
  onOpenSync,
}) => {
  const [tab, setTab] = React.useState<GuideTab>('beginner');
  const [format, setFormat] = React.useState<MTGAFormat>('standard');
  const [colors, setColors] = React.useState<string[]>([]);
  const [query, setQuery] = React.useState('');
  const [budgetTierId, setBudgetTierId] = React.useState(BUDGET_TIERS[1].id);
  const [collectionSource, setCollectionSource] = React.useState<'meta' | 'mine'>('meta');

  const [list, setList] = React.useState<MoxfieldDeckSummary[]>([]);
  const [listNotice, setListNotice] = React.useState<string | null>(null);
  const [loadingList, setLoadingList] = React.useState(false);
  const [listError, setListError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [fullDecks, setFullDecks] = React.useState<Record<string, Deck>>({});
  const [scanning, setScanning] = React.useState(false);
  const [rateLimited, setRateLimited] = React.useState(false);
  const [openingId, setOpeningId] = React.useState<string | null>(null);

  const [adapting, setAdapting] = React.useState<string | null>(null);
  const [adaptations, setAdaptations] = React.useState<Record<string, DeckAdaptationResult | { error: string }>>({});

  const listTab = tab !== 'beginner';
  const effectiveQuery = tab === 'budget' && !query.trim() ? 'budget' : query.trim();

  // 1. Junta as mais curtidas e as atualizadas agora, corta as antigas (já rotacionadas) e ordena por
  //    popularidade. Só as recentes traziam decks pessoais recém-editados como se fossem meta.
  React.useEffect(() => {
    if (!listTab) return;
    let cancelled = false;
    setLoadingList(true);
    setListError(null);
    setListNotice(null);

    const run = async () => {
      const cutoff = Date.now() - RECENT_DAYS * 86400000;
      const search = async (q: string) => {
        const base = { format, colors: colors.length ? colors : undefined, query: q, arenaOnly, pageSize: 100 };
        const [res, liked] = await Promise.all([
          searchMoxfieldDecks({ ...base, sortType: 'updated' }),
          searchMoxfieldDecks({ ...base, sortType: 'likes' }).catch(() => null),
        ]);
        const seen = new Set<string>();
        return {
          ...res,
          decks: [...(liked?.decks || []), ...res.decks].filter((d) => !seen.has(d.publicId) && seen.add(d.publicId)).filter(
            (d) => Date.parse(d.lastUpdatedAtUtc) >= cutoff && isValidMoxfieldSizeForFormat(d.mainboardCount, format)
          ),
        };
      };
      let res = await search(effectiveQuery);
      let notice = res.fallbackNotice || null;
      if (res.decks.length === 0 && effectiveQuery) {
        res = await search('');
        notice = `Nenhuma lista recente com "${effectiveQuery}" no nome; mostrando as populares do filtro.`;
      }
      const popularity = (d: MoxfieldDeckSummary) => d.viewCount + d.likeCount * 20;
      const chosen = [...res.decks].sort((a, b) => popularity(b) - popularity(a));
      if (!cancelled) {
        setList(chosen.slice(0, MAX_SCAN));
        setListNotice(notice);
      }
    };

    run()
      .catch((err) => !cancelled && setListError(err?.message || 'Erro ao buscar decks no Moxfield.'))
      .finally(() => !cancelled && setLoadingList(false));
    return () => {
      cancelled = true;
    };
  }, [listTab, format, colors, effectiveQuery, arenaOnly, reloadKey]);

  // 2. Baixa as listas completas em lotes pequenos para calcular custo em curingas
  React.useEffect(() => {
    if (!listTab || list.length === 0) return;
    let cancelled = false;
    const pending = list.filter((d) => !fullDecks[d.publicId]);
    if (pending.length === 0) return;
    setScanning(true);
    setRateLimited(false);

    (async () => {
      for (let i = 0; i < pending.length && !cancelled; i += 3) {
        const batch = pending.slice(i, i + 3);
        const got: Record<string, Deck> = {};
        let limited = false;
        await Promise.all(
          batch.map(async (s) => {
            try {
              got[s.publicId] = await fetchFullMoxfieldDeck(s.publicId);
            } catch (err: any) {
              if (err?.status === 429 || String(err?.message || '').includes('429')) limited = true;
            }
          })
        );
        if (cancelled) return;
        if (Object.keys(got).length) setFullDecks((prev) => ({ ...prev, ...got }));
        if (limited) {
          setRateLimited(true);
          return;
        }
        await new Promise((r) => setTimeout(r, 200));
      }
    })().finally(() => !cancelled && setScanning(false));

    return () => {
      cancelled = true;
    };
    // fullDecks fica fora das deps de propósito: o loop só reage a uma lista nova
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listTab, list]);

  const costs = React.useMemo(() => {
    const out: Record<string, DeckCraftingReport> = {};
    for (const [id, d] of Object.entries(fullDecks)) out[id] = compareDeckWithCollection(d, null);
    return out;
  }, [fullDecks]);

  const craftReports = React.useMemo(() => {
    const out: Record<string, DeckCraftingReport> = {};
    if (!collection) return out;
    for (const [id, d] of Object.entries(fullDecks)) out[id] = compareDeckWithCollection(d, collection);
    return out;
  }, [fullDecks, collection]);

  const myDeckReports = React.useMemo(() => {
    if (!collection) return [];
    return decks
      .map((d) => ({ deck: d, report: compareDeckWithCollection(d, collection) }))
      .filter((x) => x.report.missingDeckCards > 0)
      .sort((a, b) => wildcardScore(a.report.missingByRarity) - wildcardScore(b.report.missingByRarity));
  }, [decks, collection]);

  const tier = BUDGET_TIERS.find((t) => t.id === budgetTierId) || BUDGET_TIERS[1];

  const visibleList = React.useMemo(() => {
    if (tab === 'budget') {
      return list
        .filter((d) => {
          const c = costs[d.publicId];
          return c && c.missingByRarity.rare <= tier.maxRare && c.missingByRarity.mythic <= tier.maxMythic;
        })
        .sort((a, b) => wildcardScore(costs[a.publicId].missingByRarity) - wildcardScore(costs[b.publicId].missingByRarity));
    }
    if (tab === 'collection') {
      return list
        .filter((d) => craftReports[d.publicId])
        .sort(
          (a, b) =>
            wildcardScore(craftReports[a.publicId].missingByRarity) - wildcardScore(craftReports[b.publicId].missingByRarity)
        );
    }
    return list;
  }, [tab, list, costs, craftReports, tier]);

  const openSummary = async (s: MoxfieldDeckSummary) => {
    setOpeningId(s.publicId);
    try {
      const full = fullDecks[s.publicId] || (await fetchFullMoxfieldDeck(s.publicId));
      onOpenDeck(full);
    } catch (err: any) {
      alert(err?.message || 'Erro ao carregar lista completa do deck.');
    } finally {
      setOpeningId(null);
    }
  };

  const adapt = async (key: string, base: Deck) => {
    if (!collection) return;
    setAdapting(key);
    try {
      const fmt = toRecommenderFormat(base.format);
      const result = await adaptDeckToCollection({ ...base, format: fmt as MTGAFormat }, collection, fmt, arenaOnly);
      const subs = result.substitutions;
      const adaptedDeck: Deck = {
        ...result.adaptedDeck,
        id: `adapt-${base.id}-${Date.now()}`,
        name: `${base.name} (Adaptado)`,
        isCustom: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        description: subs.length
          ? `Adaptado à coleção:\n${subs.map((s) => `${s.count}x ${s.originalName} → ${s.replacementName}`).join('\n')}`
          : base.description,
      };
      setAdaptations((prev) => ({ ...prev, [key]: { ...result, adaptedDeck } }));
    } catch (err: any) {
      setAdaptations((prev) => ({ ...prev, [key]: { error: err?.message || 'Falha ao adaptar o deck.' } }));
    } finally {
      setAdapting(null);
    }
  };

  const renderAdaptation = (key: string, base: Deck | undefined) => {
    const res = adaptations[key];
    if (!base) return null;
    if (!res) {
      return (
        <button
          type="button"
          disabled={adapting !== null}
          onClick={() => adapt(key, base)}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.1] text-zinc-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
        >
          {adapting === key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-accent-400" />}
          Adaptar à minha coleção
        </button>
      );
    }
    if ('error' in res) return <p className="text-[11px] text-rose-400">{res.error}</p>;
    const saved = res.wildcardsSaved;
    return (
      <div className="space-y-2 bg-zinc-950/70 border border-white/[0.08] rounded-xl p-3 text-[11px] text-zinc-300">
        <p>
          <strong className="text-white">{res.substitutions.length} trocas</strong> · economiza {saved.mythic} míticas,{' '}
          {saved.rare} raras, {saved.uncommon} incomuns
        </p>
        <RarityCost counts={res.adaptedReport.missingByRarity} label="Cartas faltando:" />
        {res.adaptedReport.canCraft ? (
          <p className="text-emerald-400 font-semibold">Dá para completar agora com seus curingas.</p>
        ) : (
          <RarityCost counts={res.adaptedReport.missingWildcards} label="Curingas que faltam:" />
        )}
        {res.substitutions.length > 0 && (
          <ul className="max-h-28 overflow-y-auto space-y-0.5 text-zinc-400">
            {res.substitutions.map((s) => (
              <li key={`${s.originalName}-${s.replacementName}`}>
                {s.count}x {s.originalName} → <span className="text-zinc-200">{s.replacementName}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onOpenDeck(res.adaptedDeck)}
            className="flex-1 px-3 py-1.5 rounded-lg bg-accent-400 hover:bg-accent-300 text-zinc-950 font-bold transition-colors"
          >
            Abrir
          </button>
          <button
            type="button"
            onClick={() => onSaveDeck(res.adaptedDeck)}
            className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold inline-flex items-center justify-center gap-1 transition-colors"
          >
            <Save className="w-3.5 h-3.5" /> Salvar
          </button>
        </div>
      </div>
    );
  };

  const findListsForGuide = (g: BeginnerDeckGuide) => {
    setFormat(g.search.format);
    setColors(g.search.colors);
    setQuery(g.search.query);
    setTab('meta');
  };

  const tabs: { id: GuideTab; label: string; Icon: React.FC<{ className?: string }> }[] = [
    { id: 'beginner', label: 'Iniciante', Icon: GraduationCap },
    { id: 'meta', label: 'Meta', Icon: Trophy },
    { id: 'budget', label: 'Budget', Icon: PiggyBank },
    { id: 'collection', label: 'Minha coleção', Icon: Library },
  ];

  const needsCollection = tab === 'collection' && !collection;

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-white/[0.07] rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-accent-400" />
              <span>Guias de Decks</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Arquétipos explicados para iniciantes, listas populares do Moxfield, versões budget e adaptação à sua coleção.
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Seções de guias de decks"
            className="flex items-center gap-1 bg-zinc-950/80 border border-white/[0.08] p-1 rounded-xl self-start lg:self-auto overflow-x-auto sm:overflow-visible sm:flex-wrap max-w-full no-scrollbar"
          >
            {tabs.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border-b-2 ${
                  tab === id ? 'bg-accent-500/20 text-accent-100 border-accent-400' : 'text-zinc-400 hover:text-white border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {listTab && !needsCollection && !(tab === 'collection' && collectionSource === 'mine') && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Formato"
              value={format}
              onChange={(e) => setFormat(e.target.value as MTGAFormat)}
              className="bg-zinc-950 border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-xs text-zinc-100"
            >
              {GUIDE_FORMATS.map((f) => (
                <option key={f.id} value={f.id}>{f.label}</option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              {['W', 'U', 'B', 'R', 'G'].map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={colors.includes(c)}
                  title={`Filtrar cor ${c}`}
                  onClick={() => setColors((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))}
                  className={`rounded-full p-0.5 border transition-opacity ${colors.includes(c) ? 'border-accent-400' : 'border-transparent opacity-40 hover:opacity-80'}`}
                >
                  <ManaSymbols manaCost={`{${c}}`} />
                </button>
              ))}
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === 'budget' ? 'Nome (padrão: budget)' : 'Nome do arquétipo'}
              className="flex-1 min-w-[140px] bg-zinc-950 border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500"
            />
            {(colors.length > 0 || query) && (
              <button
                type="button"
                onClick={() => {
                  setColors([]);
                  setQuery('');
                }}
                className="text-[11px] text-zinc-400 hover:text-white"
              >
                Limpar
              </button>
            )}
          </div>
        )}

        {tab === 'budget' && (
          <div className="flex flex-wrap gap-1.5">
            {BUDGET_TIERS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={budgetTierId === t.id}
                onClick={() => setBudgetTierId(t.id)}
                title={t.description}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  budgetTierId === t.id ? 'bg-accent-500/20 text-accent-100 border-accent-400/60' : 'text-zinc-400 border-white/[0.08] hover:text-white'
                }`}
              >
                {t.label} <span className="font-normal text-zinc-500">· {t.description}</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'collection' && collection && (
          <div className="flex gap-1.5">
            {(['meta', 'mine'] as const).map((src) => (
              <button
                key={src}
                type="button"
                aria-pressed={collectionSource === src}
                onClick={() => setCollectionSource(src)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  collectionSource === src ? 'bg-accent-500/20 text-accent-100 border-accent-400/60' : 'text-zinc-400 border-white/[0.08] hover:text-white'
                }`}
              >
                {src === 'meta' ? 'Decks populares mais próximos' : `Meus decks incompletos (${myDeckReports.length})`}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'beginner' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {BEGINNER_DECK_GUIDES.map((g) => (
            <GuideCard key={g.id} guide={g} onFindLists={findListsForGuide} />
          ))}
        </div>
      )}

      {needsCollection && (
        <div className="py-14 text-center space-y-3 bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-6">
          <Library className="w-8 h-8 text-accent-400 mx-auto" />
          <p className="text-sm font-semibold text-white">Sincronize sua coleção primeiro</p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Para achar os decks mais próximos do que você tem e adaptar listas incompletas, conecte sua coleção do MTG Arena.
          </p>
          <button
            type="button"
            onClick={onOpenSync}
            className="px-4 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold transition-colors"
          >
            Sincronizar Coleção
          </button>
        </div>
      )}

      {tab === 'collection' && collection && collectionSource === 'mine' && (
        myDeckReports.length === 0 ? (
          <p className="py-10 text-center text-xs text-zinc-400">Todos os seus decks salvos já estão completos com a sua coleção.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {myDeckReports.map(({ deck, report }) => (
              <div key={deck.id} className="bg-surface border border-white/[0.07] rounded-2xl p-3.5 space-y-2.5">
                <button type="button" onClick={() => onOpenDeck(deck)} className="text-left w-full">
                  <p className="text-sm font-bold text-white truncate">{deck.name}</p>
                  <p className="text-[11px] text-zinc-400">
                    {report.ownedDeckCards}/{report.totalDeckCards} cartas na coleção
                  </p>
                </button>
                <RarityCost counts={report.missingByRarity} label="Cartas faltando:" />
                {renderAdaptation(`mine:${deck.id}`, deck)}
              </div>
            ))}
          </div>
        )
      )}

      {listTab && !needsCollection && !(tab === 'collection' && collectionSource === 'mine') && (
        <div className="space-y-3">
          {(listNotice || rateLimited || scanning) && (
            <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-2">
              {scanning && (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> Calculando custo ({Object.keys(costs).filter((k) => list.some((d) => d.publicId === k)).length}/{list.length})
                </span>
              )}
              {rateLimited && <span className="text-amber-400">Moxfield limitou as requisições; alguns decks ficaram sem custo.</span>}
              {listNotice && <span>{listNotice}</span>}
            </div>
          )}

          {loadingList ? (
            <div className="py-14 flex justify-center">
              <Loader2 className="w-6 h-6 text-accent-400 animate-spin" />
            </div>
          ) : listError ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-xs text-rose-400">{listError}</p>
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="text-xs text-zinc-300 inline-flex items-center gap-1 hover:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Tentar de novo
              </button>
            </div>
          ) : visibleList.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-400">
              {scanning
                ? 'Calculando custos…'
                : tab === 'budget'
                ? `Nenhuma lista dentro de "${tier.label}". Tente outra faixa, outro formato ou cores.`
                : 'Nenhum deck encontrado com esse filtro.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleList.map((d) => {
                const cost = costs[d.publicId];
                return (
                  <div key={d.id} className="space-y-2">
                    <MoxfieldDeckCard
                      deck={d}
                      isLoading={openingId === d.publicId}
                      craftingReport={craftReports[d.publicId] || null}
                      onSelect={openSummary}
                    />
                    {cost && <RarityCost counts={cost.missingByRarity} label="Custo total:" />}
                    {tab === 'collection' && renderAdaptation(`mox:${d.publicId}`, fullDecks[d.publicId])}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
