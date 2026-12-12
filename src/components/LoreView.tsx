import React from 'react';
import type { Card, PlayerCollection } from '../types';
import {
  LORE_ERAS,
  LORE_PLANESWALKERS,
  LORE_PLANES,
  LORE_GLOSSARY,
  type LorePhase,
  type LorePlaneswalker,
  type LoreGlossaryTerm,
  type LoreSource,
  type LoreVerification,
} from '../data/loreData';
import { batchFetchScryfallCards, normalizeDeckCardKey } from '../services/deckLegality';
import { getOwnedCount } from '../services/collectionStorage';
import { CardImage } from './CardImage';
import { ColorIdentityDots } from './ManaSymbols';
import { OwnershipBadge } from './OwnershipBadge';
import {
  BookOpen,
  Clock,
  Sparkles,
  Heart,
  Swords,
  Search,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Compass,
  Award,
  Loader2,
  Globe,
  BookMarked,
  RotateCcw,
  Quote,
  Flame,
  Feather,
} from 'lucide-react';
import { scryfallFetch } from '../services/scryfallClient';
import { CardLoreView } from './CardLoreView';

const VERIFICATION_LABEL: Record<LoreVerification, string> = {
  verificado: 'Verificado em fontes',
  parcial: 'Parcialmente verificado',
  nao_verificado: 'Não verificado',
};

const LoreSourcesPanel: React.FC<{
  sources?: LoreSource[];
  lastVerified?: string;
  verification?: LoreVerification;
  unverifiedNotes?: string[];
}> = ({ sources, lastVerified, verification, unverifiedNotes }) => {
  if (!sources?.length && !unverifiedNotes?.length) return null;
  return (
    <div className="px-3.5 py-3 rounded-xl bg-elevated border border-white/[0.06] space-y-2 text-xs select-text">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold uppercase tracking-wider text-[11px] text-zinc-400">Fontes</span>
        {verification && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
              verification === 'verificado'
                ? 'border-emerald-400/30 text-emerald-300'
                : verification === 'parcial'
                  ? 'border-accent-400/30 text-accent-300'
                  : 'border-zinc-500/30 text-zinc-400'
            }`}
          >
            {VERIFICATION_LABEL[verification]}
          </span>
        )}
        {lastVerified && <span className="text-[10px] text-zinc-500">Última verificação: {lastVerified}</span>}
      </div>
      {unverifiedNotes && unverifiedNotes.length > 0 && (
        <ul className="list-disc pl-4 space-y-0.5 text-zinc-400">
          {unverifiedNotes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
      {sources && sources.length > 0 && (
        <ul className="space-y-0.5">
          {sources.map((src) => (
            <li key={src.url}>
              <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-accent-300 hover:text-accent-200 underline underline-offset-2 break-words">
                {src.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

interface LoreViewProps {
  collection: PlayerCollection | null;
  initialPlaneswalkerId?: string | null;
  onClearInitialPlaneswalker?: () => void;
  onInspectCard: (card: Card) => void;
}

export const LoreView: React.FC<LoreViewProps> = ({
  collection,
  initialPlaneswalkerId,
  onClearInitialPlaneswalker,
  onInspectCard,
}) => {
  const [mode, setMode] = React.useState<'timeline' | 'planeswalkers' | 'planes' | 'glossary' | 'card'>(
    initialPlaneswalkerId ? 'planeswalkers' : 'timeline'
  );
  const [selectedPwId, setSelectedPwId] = React.useState<string | null>(
    initialPlaneswalkerId || null
  );
  const [spotlightPwId, setSpotlightPwId] = React.useState<string>(
    initialPlaneswalkerId || LORE_PLANESWALKERS[0]?.id || 'jace'
  );
  const [activeEraId, setActiveEraId] = React.useState<string>(LORE_ERAS[0]?.id || '');
  const [query, setQuery] = React.useState('');
  const [phaseFilter, setPhaseFilter] = React.useState<LorePhase | 'all'>('all');
  // Filtros multisseleção: lista vazia = todos.
  const [pwTypeFilter, setPwTypeFilter] = React.useState<string[]>([]);
  const [pwColorFilter, setPwColorFilter] = React.useState<string[]>([]);
  const [pwSparkFilter, setPwSparkFilter] = React.useState<string[]>([]);
  const toggleIn = (setter: React.Dispatch<React.SetStateAction<string[]>>, id: string) =>
    setter((cur) => (id === 'all' ? [] : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const isOn = (list: string[], id: string) => (id === 'all' ? list.length === 0 : list.includes(id));
  const [glossaryCategory, setGlossaryCategory] = React.useState<
    LoreGlossaryTerm['category'] | 'all'
  >('all');
  const [resolvedCards, setResolvedCards] = React.useState<Map<string, Card>>(new Map());
  const [pwCardsById, setPwCardsById] = React.useState<Record<string, Card[]>>({});
  const [loadingCards, setLoadingCards] = React.useState(false);
  const attemptedNamesRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    if (initialPlaneswalkerId) {
      setMode('planeswalkers');
      setSelectedPwId(initialPlaneswalkerId);
      setSpotlightPwId(initialPlaneswalkerId);
      onClearInitialPlaneswalker?.();
    }
  }, [initialPlaneswalkerId, onClearInitialPlaneswalker]);

  // Handle Android back gesture inside character profile -> return to gallery
  React.useEffect(() => {
    if (!selectedPwId) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      setSelectedPwId(null);
    };
    window.addEventListener('app:backButton', handleBack);
    return () => window.removeEventListener('app:backButton', handleBack);
  }, [selectedPwId]);

  const selectedPw: LorePlaneswalker | null = React.useMemo(
    () => LORE_PLANESWALKERS.find((p) => p.id === selectedPwId) || null,
    [selectedPwId]
  );

  // Fetch ALL official cards for the selected character via Scryfall
  React.useEffect(() => {
    if (!selectedPw) return;
    if (pwCardsById[selectedPw.id]) return;

    let cancelled = false;
    setLoadingCards(true);
    const url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(
      selectedPw.scryfallQuery
    )}&order=released&dir=desc&unique=cards`;

    const fetchWithRetry = async (attempt = 0): Promise<any> => {
      const res = await scryfallFetch(url, { headers: { Accept: 'application/json' } });
      if (res.status === 429 && attempt < 4) {
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
        return fetchWithRetry(attempt + 1);
      }
      return res.ok ? res.json() : null;
    };

    fetchWithRetry()
      .then((json) => {
        if (cancelled) return;
        const list: Card[] = Array.isArray(json?.data) ? json.data : [];
        if (list.length > 0) {
          setPwCardsById((prev) => ({ ...prev, [selectedPw.id]: list }));
          setResolvedCards((prev) => {
            const next = new Map(prev);
            for (const c of list) next.set(normalizeDeckCardKey(c.name), c);
            return next;
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingCards(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPw, pwCardsById]);

  // Resolve signature / iconic / scene cards for the active list view
  React.useEffect(() => {
    if (selectedPw) return;
    const names = new Set<string>();
    if (mode === 'timeline') {
      LORE_ERAS.forEach((era) => {
        if (era.sceneCards?.[0]?.cardName) names.add(era.sceneCards[0].cardName);
        era.iconicCards.forEach((n) => names.add(n));
      });
    } else if (mode === 'planeswalkers') {
      LORE_PLANESWALKERS.forEach((pw) => {
        if (pw.signatureCards[0]) names.add(pw.signatureCards[0]);
      });
    } else if (mode === 'planes') {
      LORE_PLANES.forEach((pl) => {
        if (pl.iconicCard) names.add(pl.iconicCard);
      });
    } else if (mode === 'glossary') {
      LORE_GLOSSARY.forEach((term) => {
        if (term.iconicCard) names.add(term.iconicCard);
      });
    }

    // Nomes já tentados não voltam à fila: sem isso, um nome não encontrado refazia a busca a cada atualização.
    const missing = [...names].filter(
      (n) => !resolvedCards.has(normalizeDeckCardKey(n)) && !attemptedNamesRef.current.has(n)
    );
    if (missing.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      setLoadingCards(true);
      missing.forEach((n) => attemptedNamesRef.current.add(n));
      batchFetchScryfallCards(missing)
        .then((map) => {
          // Mesmo se o efeito foi refeito, guarda o resultado (os nomes já constam como tentados).
          setResolvedCards((prev) => {
            const next = new Map(prev);
            for (const [k, v] of map.entries()) next.set(k, v);
            return next;
          });
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoadingCards(false);
        });
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, selectedPw, resolvedCards]);

  const filteredPlaneswalkers = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return LORE_PLANESWALKERS.filter((pw) => {
      if (pwTypeFilter.length && !pwTypeFilter.includes(pw.characterType ?? 'Planeswalker')) {
        return false;
      }
      if (pwColorFilter.length && !pwColorFilter.some((c) => pw.colors.includes(c))) return false;
      if (pwSparkFilter.length && !pwSparkFilter.includes(pw.sparkStatus)) return false;
      if (!q) return true;
      return (
        pw.name.toLowerCase().includes(q) ||
        pw.title.toLowerCase().includes(q) ||
        pw.homePlane.toLowerCase().includes(q) ||
        pw.bio.toLowerCase().includes(q) ||
        (pw.personality || '').toLowerCase().includes(q) ||
        (pw.currentDilemma || '').toLowerCase().includes(q)
      );
    });
  }, [query, pwTypeFilter, pwColorFilter, pwSparkFilter]);

  const spotlightPw: LorePlaneswalker | null = React.useMemo(() => {
    if (filteredPlaneswalkers.length === 0) return null;
    return (
      filteredPlaneswalkers.find((p) => p.id === spotlightPwId) || filteredPlaneswalkers[0]
    );
  }, [filteredPlaneswalkers, spotlightPwId]);

  const filteredEras = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return LORE_ERAS.filter((era) => {
      if (phaseFilter !== 'all' && era.phase !== phaseFilter) return false;
      if (!q) return true;
      return (
        era.title.toLowerCase().includes(q) ||
        era.summary.toLowerCase().includes(q) ||
        era.impact.toLowerCase().includes(q) ||
        (era.epigraph || '').toLowerCase().includes(q) ||
        era.storyChronicle.some((p) => p.toLowerCase().includes(q)) ||
        era.events.some(
          (ev) => ev.title.toLowerCase().includes(q) || ev.detail.toLowerCase().includes(q)
        )
      );
    });
  }, [query, phaseFilter]);

  const activeEra = React.useMemo(() => {
    if (filteredEras.length === 0) return null;
    return filteredEras.find((e) => e.id === activeEraId) || filteredEras[0];
  }, [filteredEras, activeEraId]);

  const filteredPlanes = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LORE_PLANES;
    return LORE_PLANES.filter(
      (pl) =>
        pl.name.toLowerCase().includes(q) ||
        pl.subtitle.toLowerCase().includes(q) ||
        pl.description.toLowerCase().includes(q) ||
        pl.factions.some((f) => f.toLowerCase().includes(q))
    );
  }, [query]);

  const filteredGlossary = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return LORE_GLOSSARY.filter((item) => {
      if (glossaryCategory !== 'all' && item.category !== glossaryCategory) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.details.toLowerCase().includes(q)
      );
    });
  }, [query, glossaryCategory]);

  const handleOpenCardByName = (name: string) => {
    const resolved = resolvedCards.get(normalizeDeckCardKey(name));
    if (resolved) {
      onInspectCard(resolved);
      return;
    }
    onInspectCard({
      id: name,
      name,
      cmc: 0,
      type_line: '',
      colors: [],
      color_identity: [],
      set: '',
      collector_number: '',
      rarity: 'mythic',
    });
  };

  const openPlaneswalker = (id: string) => {
    setMode('planeswalkers');
    setSpotlightPwId(id);
    setSelectedPwId(id);
  };

  const openEraInTimeline = (eraId: string) => {
    setSelectedPwId(null);
    setMode('timeline');
    setPhaseFilter('all');
    setQuery('');
    setActiveEraId(eraId);
    requestAnimationFrame(() => {
      document.getElementById('lore-chapter-reader')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const stepSpotlight = (dir: -1 | 1) => {
    if (!spotlightPw || filteredPlaneswalkers.length === 0) return;
    const idx = filteredPlaneswalkers.findIndex((p) => p.id === spotlightPw.id);
    const nextIdx =
      (idx + dir + filteredPlaneswalkers.length) % filteredPlaneswalkers.length;
    setSpotlightPwId(filteredPlaneswalkers[nextIdx].id);
  };

  const stepEra = (dir: -1 | 1) => {
    if (!activeEra || filteredEras.length === 0) return;
    const idx = filteredEras.findIndex((e) => e.id === activeEra.id);
    const nextIdx = idx + dir;
    if (nextIdx >= 0 && nextIdx < filteredEras.length) {
      setActiveEraId(filteredEras[nextIdx].id);
      requestAnimationFrame(() => {
        document.getElementById('lore-chapter-reader')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header & Mode Switcher */}
      <div className="bg-surface border border-white/[0.08] rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent-500/15 border border-accent-400/30 flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5 text-accent-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white leading-tight">
                Crônicas do Multiverso & Personagens
              </h2>
              <p className="text-xs text-zinc-400">
                Vozes, dilemas, citações e a saga viva de Magic: The Gathering.
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Seções de Lore do Multiverso"
            className="flex items-center gap-1 bg-zinc-950/80 border border-white/[0.08] p-1 rounded-xl self-start lg:self-auto overflow-x-auto sm:overflow-visible sm:flex-wrap max-w-full no-scrollbar pr-6 sm:pr-1 [mask-image:linear-gradient(to_right,black_85%,transparent)] sm:[mask-image:none]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'timeline' && !selectedPw}
              onClick={() => {
                setMode('timeline');
                setSelectedPwId(null);
              }}
              className={`relative shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border-b-2 ${
                mode === 'timeline' && !selectedPw
                  ? 'bg-accent-500/20 text-accent-100 border-accent-400'
                  : 'text-zinc-400 hover:text-white border-transparent'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Crônicas ({LORE_ERAS.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'planeswalkers'}
              onClick={() => setMode('planeswalkers')}
              className={`relative shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border-b-2 ${
                mode === 'planeswalkers'
                  ? 'bg-accent-500/25 text-accent-100 border-accent-400'
                  : 'text-zinc-400 hover:text-white border-transparent'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Planeswalkers & Lendas ({LORE_PLANESWALKERS.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'planes' && !selectedPw}
              onClick={() => {
                setMode('planes');
                setSelectedPwId(null);
              }}
              className={`relative shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border-b-2 ${
                mode === 'planes' && !selectedPw
                  ? 'bg-sky-500/20 text-sky-100 border-sky-400'
                  : 'text-zinc-400 hover:text-white border-transparent'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Planos ({LORE_PLANES.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'glossary' && !selectedPw}
              onClick={() => {
                setMode('glossary');
                setSelectedPwId(null);
              }}
              className={`relative shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border-b-2 ${
                mode === 'glossary' && !selectedPw
                  ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400'
                  : 'text-zinc-400 hover:text-white border-transparent'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span>Glossário ({LORE_GLOSSARY.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'card' && !selectedPw}
              onClick={() => {
                setMode('card');
                setSelectedPwId(null);
              }}
              className={`relative shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border-b-2 ${
                mode === 'card' && !selectedPw
                  ? 'bg-accent-500/20 text-accent-100 border-accent-400'
                  : 'text-zinc-400 hover:text-white border-transparent'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Lore da Carta</span>
            </button>
          </div>
        </div>

        {!selectedPw && mode !== 'card' && (
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'timeline'
                  ? 'Filtrar capítulos ou eventos (ex: Phyrexia, Eldrazi, Guerra da Centelha)...'
                  : mode === 'planeswalkers'
                  ? 'Buscar personagem por nome, plano, dilema ou temperamento (ex: Tam, Jace, Liliana)...'
                  : mode === 'planes'
                  ? 'Buscar Plano do Multiverso ou facção (ex: Ravnica, Kamigawa, Dimir)...'
                  : 'Buscar termo no glossário (ex: Centelha, Omenpaths, Sylex, Halo)...'
              }
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-zinc-950/80 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-accent-400/60"
            />
          </div>
        )}

        {mode === 'timeline' && !selectedPw && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            {(
              [
                { id: 'all', label: `Todas (${LORE_ERAS.length})` },
                { id: 'classic', label: 'Era Clássica' },
                { id: 'modern', label: 'Pós-Emenda' },
                { id: 'gatewatch', label: 'Sentinela & Bolas' },
                { id: 'phyrexia', label: 'Arco Phyrexiano' },
                { id: 'omenpaths', label: 'Omenpaths & 2026' },
              ] as { id: LorePhase | 'all'; label: string }[]
            ).map((ph) => (
              <button
                key={ph.id}
                type="button"
                onClick={() => setPhaseFilter(ph.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  phaseFilter === ph.id
                    ? 'bg-accent-500/20 border-accent-400/50 text-accent-100'
                    : 'bg-zinc-950/60 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {ph.label}
              </button>
            ))}
          </div>
        )}

        {mode === 'planeswalkers' && !selectedPw && (
          <div className="space-y-2 pt-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'Planeswalker', label: 'Planeswalkers' },
                    { id: 'Lenda do Multiverso', label: 'Lendas do Multiverso' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleIn(setPwTypeFilter, t.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      isOn(pwTypeFilter, t.id)
                        ? 'bg-accent-500/20 border-accent-400/50 text-accent-100'
                        : 'bg-zinc-950/60 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'all', label: 'Qualquer Centelha' },
                  { id: 'Ativa', label: 'Ativa' },
                  { id: 'Desacesa (Omenpaths)', label: 'Desacesa' },
                  { id: 'Falecido / Sacrificada', label: 'Falecido' },
                  { id: 'Sem Centelha (Lenda)', label: 'Lenda' },
                  { id: 'Desconhecido', label: 'Desconhecido' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleIn(setPwSparkFilter, s.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      isOn(pwSparkFilter, s.id)
                        ? 'bg-accent-500/20 border-accent-400/50 text-accent-100'
                        : 'bg-zinc-950/60 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: 'Todas as Cores' },
                { id: 'W', label: 'Branco (W)' },
                { id: 'U', label: 'Azul (U)' },
                { id: 'B', label: 'Preto (B)' },
                { id: 'R', label: 'Vermelho (R)' },
                { id: 'G', label: 'Verde (G)' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleIn(setPwColorFilter, c.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    isOn(pwColorFilter, c.id)
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-100'
                      : 'bg-zinc-950/60 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

      {mode === 'glossary' && !selectedPw && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            {(
              [
                { id: 'all', label: `Todos (${LORE_GLOSSARY.length})` },
                { id: 'Conceito Cósmico', label: 'Conceito Cósmico' },
                { id: 'Artefato / Substância', label: 'Artefatos & Substâncias' },
                { id: 'Evento / Era', label: 'Eventos & Eras' },
                { id: 'Organização', label: 'Organizações' },
              ] as { id: LoreGlossaryTerm['category'] | 'all'; label: string }[]
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setGlossaryCategory(cat.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  glossaryCategory === cat.id
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                    : 'bg-zinc-950/60 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* VIEW 1: CHAPTER READER TIMELINE */}
      {mode === 'timeline' && !selectedPw && (
        filteredEras.length === 0 ? (
          <div className="bg-surface border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-zinc-200">
              Nenhum capítulo encontrado para os filtros atuais.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setPhaseFilter('all');
              }}
              className="px-3.5 py-1.5 rounded-xl bg-accent-500/20 hover:bg-accent-500/30 border border-accent-400/40 text-xs font-semibold text-accent-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar filtros</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Chapter Index (All matching Eras visible for instant jump & scannability) */}
            <aside className="lg:col-span-4 bg-surface border border-white/[0.08] rounded-2xl p-3 space-y-2 lg:sticky lg:top-4 max-h-[340px] lg:max-h-[calc(100vh-140px)] overflow-y-auto">
              <div className="px-2 py-1 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-accent-300/90">
                  Capítulos da Saga ({filteredEras.length})
                </span>
              </div>
              <div className="space-y-1.5">
                {filteredEras.map((era) => {
                  const isActive = activeEra?.id === era.id;
                  return (
                    <button
                      key={era.id}
                      type="button"
                      onClick={() => openEraInTimeline(era.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-start gap-2.5 ${
                        isActive
                          ? 'bg-accent-500/15 border-accent-400/50 shadow-sm'
                          : 'bg-zinc-950/60 border-white/[0.06] hover:bg-zinc-900 hover:border-white/[0.15]'
                      }`}
                    >
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 mt-0.5 ${
                          isActive
                            ? 'bg-accent-400 text-zinc-950'
                            : 'bg-white/[0.06] text-accent-200'
                        }`}
                      >
                        Era #{era.order}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-bold leading-snug line-clamp-2 ${
                            isActive ? 'text-white' : 'text-zinc-200'
                          }`}
                        >
                          {era.title}
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {era.periodLabel}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Focused Chapter Reader */}
            {activeEra && (
              <article
                id="lore-chapter-reader"
                className="lg:col-span-8 bg-surface border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl scroll-mt-4"
              >
                {(() => {
                  const heroSceneName =
                    activeEra.sceneCards?.[0]?.cardName || activeEra.iconicCards?.[0];
                  const heroCard = heroSceneName
                    ? resolvedCards.get(normalizeDeckCardKey(heroSceneName))
                    : undefined;
                  return (
                    <div className="relative min-h-[220px] sm:min-h-[270px] w-full bg-zinc-950 overflow-hidden flex flex-col justify-end">
                      {heroSceneName && (
                        <CardImage
                          card={heroCard}
                          cardName={heroSceneName}
                          version="art_crop"
                          alt={activeEra.title}
                          className="absolute inset-0 w-full h-full object-cover object-[50%_25%] opacity-55 scale-[1.02]"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/75 to-black/30" />
                      <div className="relative p-5 sm:p-7 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent-500/20 border border-accent-400/40 text-accent-200 backdrop-blur-xs">
                            Era #{activeEra.order} • {activeEra.periodLabel}
                          </span>
                        </div>
                        <h3 className="text-xl sm:text-2xl font-black text-white leading-tight drop-shadow">
                          {activeEra.title}
                        </h3>
                        {activeEra.epigraph && (
                          <blockquote className="border-l-2 border-accent-400/70 pl-3.5 py-0.5 select-text">
                            <p className="text-xs sm:text-sm italic text-accent-100/95 leading-relaxed">
                              “{activeEra.epigraph}”
                            </p>
                            {activeEra.epigraphAuthor && (
                              <footer className="text-[11px] text-zinc-400 mt-0.5 not-italic">
                                — {activeEra.epigraphAuthor}
                              </footer>
                            )}
                          </blockquote>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <div className="p-5 sm:p-7 space-y-6">
                  {/* Narrative Chronicle */}
                  <div className="space-y-3 max-w-3xl select-text">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-300/90 flex items-center gap-1.5">
                      <Feather className="w-3.5 h-3.5" />
                      Crônica do Capítulo
                    </span>
                    <div className="space-y-3.5 text-sm text-zinc-200 leading-relaxed">
                      {activeEra.storyChronicle.map((paragraph, pIdx) => (
                        <p key={pIdx}>{paragraph}</p>
                      ))}
                    </div>
                  </div>

                  {/* Visual Scenes Gallery */}
                  {activeEra.sceneCards && activeEra.sceneCards.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300/90 block">
                        Cenas & Momentos Visuais
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {activeEra.sceneCards.map((scene) => {
                          const resolved = resolvedCards.get(normalizeDeckCardKey(scene.cardName));
                          return (
                            <button
                              key={scene.cardName}
                              type="button"
                              onClick={() => handleOpenCardByName(scene.cardName)}
                              className="group text-left bg-zinc-950/80 hover:bg-zinc-900 border border-white/[0.08] hover:border-accent-400/45 rounded-xl overflow-hidden transition-all flex flex-col"
                            >
                              <div className="relative aspect-[16/9] w-full bg-zinc-950 overflow-hidden">
                                <CardImage
                                  card={resolved}
                                  cardName={scene.cardName}
                                  version="art_crop"
                                  alt={scene.cardName}
                                  className="w-full h-full object-cover object-[50%_20%] group-hover:scale-105 transition-transform duration-300"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-transparent to-transparent" />
                                <span className="absolute bottom-1.5 left-2.5 right-2.5 text-xs font-bold text-white truncate drop-shadow">
                                  {scene.cardName}
                                </span>
                              </div>
                              <p className="p-2.5 text-xs text-zinc-300 leading-snug select-text">
                                {scene.caption}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Key Events */}
                  {activeEra.events && activeEra.events.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-300/90 block">
                        Eventos-Chave em Ordem ({activeEra.events.length})
                      </span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {activeEra.events.map((ev, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06] space-y-1 select-text"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-accent-500/20 border border-accent-400/40 text-[11px] font-bold text-accent-200 flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <h4 className="text-xs font-bold text-zinc-100">{ev.title}</h4>
                            </div>
                            <p className="text-xs text-zinc-400 leading-relaxed">{ev.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="px-3.5 py-2.5 rounded-xl bg-accent-500/10 border border-accent-400/20 text-xs text-accent-200 select-text">
                    <strong className="text-accent-100">Impacto no Multiverso:</strong>{' '}
                    {activeEra.impact}
                  </div>

                  <LoreSourcesPanel
                    sources={activeEra.sources}
                    lastVerified={activeEra.lastVerified}
                    verification={activeEra.verification}
                    unverifiedNotes={activeEra.unverifiedNotes}
                  />

                  {/* Key Characters: planeswalkers e demais personagens do arco */}
                  {[
                    { label: 'Protagonistas deste Capítulo', legends: false },
                    { label: 'Outros Personagens do Arco', legends: true },
                  ].map((group) => {
                    const members = activeEra.keyPlaneswalkers
                      .map((pwId) => LORE_PLANESWALKERS.find((p) => p.id === pwId))
                      .filter((pw): pw is LorePlaneswalker => !!pw && (pw.characterType === 'Lenda do Multiverso') === group.legends);
                    if (members.length === 0) return null;
                    return (
                    <div key={group.label} className="space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block">
                        {group.label} ({members.length})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {members.map((pw) => {
                          return (
                            <button
                              key={pw.id}
                              type="button"
                              onClick={() => openPlaneswalker(pw.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-accent-500/20 border border-white/[0.08] hover:border-accent-400/40 text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
                            >
                              <ColorIdentityDots colors={pw.colors} />
                              <span>{pw.name}</span>
                              <ChevronRight className="w-3 h-3 text-zinc-500" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    );
                  })}

                  {/* Iconic Cards */}
                  {activeEra.iconicCards.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          Cartas Icônicas do Arco
                        </span>
                        {loadingCards && <Loader2 className="w-3 h-3 text-accent-400 animate-spin" />}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {activeEra.iconicCards.map((cardName) => {
                          const resolved = resolvedCards.get(normalizeDeckCardKey(cardName));
                          return (
                            <button
                              key={cardName}
                              type="button"
                              onClick={() => handleOpenCardByName(cardName)}
                              className="px-2.5 py-1.5 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 border border-white/[0.08] hover:border-accent-400/40 text-xs font-medium text-zinc-200 inline-flex items-center gap-2 transition-colors"
                            >
                              {resolved && (
                                <CardImage
                                  card={resolved}
                                  cardName={resolved.name}
                                  version="art_crop"
                                  alt={resolved.name}
                                  className="w-6 h-5 rounded object-cover object-[50%_20%] shrink-0"
                                />
                              )}
                              <span>{cardName}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Chapter Prev/Next Footer */}
                  <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                    {(() => {
                      const idx = filteredEras.findIndex((e) => e.id === activeEra.id);
                      const hasPrev = idx > 0;
                      const hasNext = idx >= 0 && idx < filteredEras.length - 1;
                      return (
                        <>
                          <button
                            type="button"
                            disabled={!hasPrev}
                            onClick={() => stepEra(-1)}
                            className="px-3 py-1.5 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none border border-white/[0.1] text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>Capítulo Anterior</span>
                          </button>
                          <button
                            type="button"
                            disabled={!hasNext}
                            onClick={() => stepEra(1)}
                            className="px-3 py-1.5 rounded-xl bg-accent-500/20 hover:bg-accent-500/30 disabled:opacity-40 disabled:pointer-events-none border border-accent-400/40 text-xs font-semibold text-accent-100 inline-flex items-center gap-1.5 transition-colors"
                          >
                            <span>Próximo Capítulo</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </article>
            )}
          </div>
        )
      )}

      {/* VIEW 2A: MTGA AVATAR SPOTLIGHT + CHARACTER GALLERY */}
      {mode === 'planeswalkers' && !selectedPw && (
        filteredPlaneswalkers.length === 0 ? (
          <div className="bg-surface border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-zinc-200">
              Nenhum personagem encontrado para os filtros atuais.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setPwTypeFilter([]);
                setPwColorFilter([]);
                setPwSparkFilter([]);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-accent-500/20 hover:bg-accent-500/30 border border-accent-400/40 text-xs font-semibold text-accent-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar filtros</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* MTGA-Style Character Spotlight Hero */}
            {spotlightPw && (() => {
              const spotCard = spotlightPw.signatureCards[0]
                ? resolvedCards.get(normalizeDeckCardKey(spotlightPw.signatureCards[0]))
                : undefined;
              return (
                <section
                  aria-label={`Destaque: ${spotlightPw.name}`}
                  className="relative rounded-2xl overflow-hidden border border-accent-400/25 bg-canvas shadow-2xl min-h-[300px] sm:min-h-[340px] flex flex-col justify-end"
                >
                  <CardImage
                    card={spotCard}
                    cardName={spotlightPw.signatureCards[0] || spotlightPw.name}
                    version="art_crop"
                    alt={spotlightPw.name}
                    className="absolute inset-0 w-full h-full object-cover object-[50%_20%] opacity-60 transition-all duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/75 to-black/20" />
                  <div className="absolute inset-0 bg-gradient-to-r from-canvas/95 via-canvas/55 to-transparent" />

                  {/* Top Controls */}
                  <div className="relative flex items-center justify-between gap-2 p-4 sm:px-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-accent-500/20 border border-accent-400/40 text-accent-200 backdrop-blur-xs">
                        {spotlightPw.characterType ?? 'Planeswalker'}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-black/60 border border-white/15 text-zinc-200 backdrop-blur-xs">
                        {spotlightPw.homePlane}
                      </span>
                      <ColorIdentityDots colors={spotlightPw.colors} />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => stepSpotlight(-1)}
                        aria-label="Personagem anterior"
                        className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 text-zinc-200 transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepSpotlight(1)}
                        aria-label="Próximo personagem"
                        className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 text-zinc-200 transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* MTGA Avatar Bio Overlay */}
                  <div className="relative p-4 sm:p-6 pt-8 max-w-3xl space-y-3 select-text">
                    <div>
                      <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow">
                        {spotlightPw.name}
                      </h3>
                      <p className="text-xs sm:text-sm font-semibold text-accent-300">
                        {spotlightPw.title}
                        {spotlightPw.personality ? ` • ${spotlightPw.personality}` : ''}
                      </p>
                    </div>

                    <p className="text-xs sm:text-sm text-zinc-100 leading-relaxed drop-shadow-sm">
                      {spotlightPw.bio}
                    </p>

                    {spotlightPw.currentDilemma && (
                      <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-black/55 border border-white/10 backdrop-blur-xs">
                        <Flame className="w-4 h-4 text-accent-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-zinc-200 leading-relaxed">
                          <strong className="text-accent-200">Momento Atual:</strong>{' '}
                          {spotlightPw.currentDilemma}
                        </p>
                      </div>
                    )}

                    {spotlightPw.quote && (
                      <p className="text-xs italic text-zinc-300 border-l-2 border-accent-400/60 pl-3">
                        “{spotlightPw.quote}”
                      </p>
                    )}

                    <div className="pt-1 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedPwId(spotlightPw.id)}
                        className="px-4 py-2 rounded-xl bg-accent-500 hover:bg-accent-400 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg transition-colors"
                      >
                        <span>Abrir Dossiê & Cartas</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <span className="text-[11px] text-zinc-400">
                        Passe o mouse nos retratos abaixo para pré-visualizar ou clique para abrir o dossiê.
                      </span>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Character Portrait Roster */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredPlaneswalkers.map((pw) => {
                const leadCard = pw.signatureCards[0]
                  ? resolvedCards.get(normalizeDeckCardKey(pw.signatureCards[0]))
                  : undefined;
                const isSpotlighted = spotlightPw?.id === pw.id;
                return (
                  <button
                    key={pw.id}
                    type="button"
                    onMouseEnter={() => setSpotlightPwId(pw.id)}
                    onFocus={() => setSpotlightPwId(pw.id)}
                    onClick={() => setSelectedPwId(pw.id)}
                    className={`group text-left bg-surface border rounded-2xl overflow-hidden transition-all flex flex-col shadow-sm hover:shadow-lg ${
                      isSpotlighted
                        ? 'border-accent-400/60 ring-1 ring-accent-400/25'
                        : 'border-white/[0.08] hover:border-accent-400/45'
                    }`}
                  >
                    <div className="relative aspect-[16/9] w-full bg-zinc-950 overflow-hidden">
                      <CardImage
                        card={leadCard}
                        cardName={pw.signatureCards[0] || pw.name}
                        version="art_crop"
                        alt={pw.name}
                        className="w-full h-full object-cover object-[50%_20%] group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/30 to-transparent" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/75 border border-white/10 text-zinc-200 backdrop-blur-sm">
                        {pw.homePlane}
                      </span>
                      <div className="absolute top-2 right-2">
                        <ColorIdentityDots colors={pw.colors} />
                      </div>
                      {pw.characterType === 'Lenda do Multiverso' && (
                        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[11px] font-bold bg-accent-500/20 border border-accent-400/40 text-accent-200 backdrop-blur-sm">
                          Lenda do Multiverso
                        </span>
                      )}
                    </div>

                    <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between w-full">
                      <div>
                        <h3 className="text-sm font-bold text-white group-hover:text-accent-200 transition-colors">
                          {pw.name}
                        </h3>
                        <p className="text-[11px] font-medium text-accent-300/90">{pw.title}</p>
                        <p className="text-xs text-zinc-300 line-clamp-3 mt-1.5 leading-relaxed">
                          {pw.bio}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px]">
                        <span className="text-zinc-400">
                          {pw.allies.length} afetos • {pw.rivals.length} desafetos
                        </span>
                        <span className="text-accent-300 font-semibold inline-flex items-center gap-0.5">
                          Ver dossiê
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )
      )}

      {/* VIEW 3: PLANES OF THE MULTIVERSE */}
      {mode === 'planes' && !selectedPw && (
        filteredPlanes.length === 0 ? (
          <div className="bg-surface border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-zinc-200">
              Nenhum plano encontrado para "{query}".
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="px-3.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar busca</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPlanes.map((plane) => {
              const card = resolvedCards.get(normalizeDeckCardKey(plane.iconicCard));
              const statusColors =
                plane.status === 'Ativo (Omenpaths)'
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                  : plane.status === 'Isolado / Selado'
                  ? 'bg-zinc-800/80 border-zinc-600/50 text-zinc-300'
                  : plane.status === 'Ameaça Cósmica'
                  ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                  : 'bg-accent-500/15 border-accent-400/35 text-accent-200';
              return (
                <article
                  key={plane.id}
                  className="bg-surface border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenCardByName(plane.iconicCard)}
                    className="relative h-36 w-full bg-zinc-950 overflow-hidden text-left group"
                    title={`Ver carta: ${plane.iconicCard}`}
                  >
                    <CardImage
                      card={card}
                      cardName={plane.iconicCard}
                      version="art_crop"
                      alt={plane.name}
                      className="w-full h-full object-cover object-[50%_25%] opacity-70 group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/50 to-transparent" />
                    <span
                      className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border backdrop-blur-xs ${statusColors}`}
                    >
                      {plane.status}
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-3.5">
                      <h3 className="text-base font-extrabold text-white">{plane.name}</h3>
                      <p className="text-[11px] font-medium text-sky-300">{plane.subtitle}</p>
                    </div>
                  </button>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <p className="text-xs text-zinc-300 leading-relaxed select-text">
                      {plane.description}
                    </p>

                    <div className="space-y-2.5 pt-1">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                          Facções & Regiões
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {plane.factions.map((fac) => (
                            <span
                              key={fac}
                              className="px-2 py-0.5 rounded-md bg-zinc-950/80 border border-white/[0.08] text-[11px] text-zinc-300"
                            >
                              {fac}
                            </span>
                          ))}
                        </div>
                      </div>

                      {plane.keyPlaneswalkers.length > 0 && (
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                            Personagens Ligados
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {plane.keyPlaneswalkers.map((pwId) => {
                              const pw = LORE_PLANESWALKERS.find((p) => p.id === pwId);
                              if (!pw) return null;
                              return (
                                <button
                                  key={pw.id}
                                  type="button"
                                  onClick={() => openPlaneswalker(pw.id)}
                                  className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-accent-500/20 border border-white/[0.08] hover:border-accent-400/40 text-[11px] font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
                                >
                                  <ColorIdentityDots colors={pw.colors} />
                                  <span>{pw.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* VIEW 4: MULTIVERSE GLOSSARY */}
      {mode === 'card' && !selectedPw && (
        <CardLoreView onOpenCharacter={openPlaneswalker} onOpenEra={openEraInTimeline} />
      )}

      {mode === 'glossary' && !selectedPw && (
        filteredGlossary.length === 0 ? (
          <div className="bg-surface border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-zinc-200">
              Nenhum termo encontrado para os filtros atuais.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setGlossaryCategory('all');
              }}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar filtros</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredGlossary.map((item) => {
              const card = item.iconicCard
                ? resolvedCards.get(normalizeDeckCardKey(item.iconicCard))
                : undefined;
              return (
                <article
                  key={item.id}
                  className="bg-surface border border-white/[0.08] rounded-2xl p-4 space-y-2.5 flex flex-col justify-between select-text"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-200">
                          {item.category}
                        </span>
                        <h3 className="text-sm sm:text-base font-bold text-white">{item.term}</h3>
                      </div>
                      {item.iconicCard && (
                        <button
                          type="button"
                          onClick={() => handleOpenCardByName(item.iconicCard!)}
                          className="w-16 h-12 rounded-lg overflow-hidden border border-white/[0.1] shrink-0 bg-zinc-950 hover:border-accent-400/50 transition-colors"
                          title={`Ver carta: ${item.iconicCard}`}
                        >
                          <CardImage
                            card={card}
                            cardName={item.iconicCard}
                            version="art_crop"
                            alt={item.iconicCard}
                            className="w-full h-full object-cover object-[50%_20%]"
                          />
                        </button>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-accent-200/90">{item.summary}</p>
                    <p className="text-xs text-zinc-300 leading-relaxed">{item.details}</p>
                  </div>

                  {item.iconicCard && (
                    <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                      <span className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                        Carta Relacionada
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenCardByName(item.iconicCard!)}
                        className="text-xs font-semibold text-accent-300 hover:text-accent-200 inline-flex items-center gap-1 transition-colors"
                      >
                        <span>{item.iconicCard}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      )}

      {/* VIEW 2B: CHARACTER DOSSIER PROFILE */}
      {selectedPw && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setSelectedPwId(null)}
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para Galeria de Personagens
          </button>

          {/* Hero MTGA Style */}
          {(() => {
            const leadCard = selectedPw.signatureCards[0]
              ? resolvedCards.get(normalizeDeckCardKey(selectedPw.signatureCards[0]))
              : undefined;
            return (
              <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-surface p-4 sm:p-6 shadow-2xl">
                {leadCard?.image_uris?.art_crop && (
                  <img
                    src={leadCard.image_uris.art_crop}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover object-[50%_20%] opacity-25 blur-[1px] pointer-events-none"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-canvas via-canvas/90 to-canvas/65 pointer-events-none" />

                <div className="relative flex flex-col md:flex-row gap-5 items-start">
                  <div className="w-36 sm:w-44 shrink-0 rounded-xl overflow-hidden border border-white/15 shadow-2xl mx-auto md:mx-0">
                    <CardImage
                      card={leadCard}
                      cardName={selectedPw.signatureCards[0] || selectedPw.name}
                      version="normal"
                      alt={selectedPw.name}
                      className="w-full h-auto block"
                    />
                  </div>

                  <div className="flex-1 space-y-3 min-w-0 select-text">
                    <div className="flex flex-wrap items-center gap-2">
                      <ColorIdentityDots colors={selectedPw.colors} />
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent-500/20 border border-accent-400/40 text-accent-200 inline-flex items-center gap-1">
                        <Compass className="w-3 h-3" />
                        Plano Natal: {selectedPw.homePlane}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent-500/15 border border-accent-400/35 text-accent-200">
                        {selectedPw.characterType === 'Lenda do Multiverso'
                          ? 'Lenda do Multiverso'
                          : `Centelha: ${selectedPw.sparkStatus}`}
                      </span>
                    </div>

                    <div>
                      <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight">
                        {selectedPw.name}
                      </h1>
                      <p className="text-xs sm:text-sm font-semibold text-accent-300">
                        {selectedPw.title}
                        {selectedPw.personality ? ` • ${selectedPw.personality}` : ''}
                      </p>
                    </div>

                    <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                      {selectedPw.bio}
                    </p>

                    {selectedPw.currentDilemma && (
                      <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-accent-500/10 border border-accent-400/25">
                        <Flame className="w-4 h-4 text-accent-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-zinc-200 leading-relaxed">
                          <strong className="text-accent-200">Conflito & Momento Atual:</strong>{' '}
                          {selectedPw.currentDilemma}
                        </p>
                      </div>
                    )}

                    {selectedPw.quote && (
                      <blockquote className="border-l-2 border-accent-400/70 pl-3.5 py-0.5">
                        <p className="text-xs sm:text-sm italic text-accent-100/95">
                          “{selectedPw.quote}”
                        </p>
                        {selectedPw.quoteSource && (
                          <footer className="text-[11px] text-zinc-400 mt-0.5 not-italic">
                            — {selectedPw.quoteSource}
                          </footer>
                        )}
                      </blockquote>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Participação na Linha do Tempo */}
          {(() => {
            const participatedEras = LORE_ERAS.filter((e) =>
              e.keyPlaneswalkers.includes(selectedPw.id)
            );
            if (participatedEras.length === 0) return null;
            return (
              <div className="bg-surface border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Participação na Linha do Tempo ({participatedEras.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {participatedEras.map((era) => (
                    <button
                      key={era.id}
                      type="button"
                      onClick={() => openEraInTimeline(era.id)}
                      className="px-3 py-1.5 rounded-xl bg-zinc-950/80 hover:bg-sky-500/15 border border-white/[0.08] hover:border-sky-400/40 text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span className="text-accent-300 font-bold">#{era.order}</span>
                      <span>{era.title}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Feitos Importantes */}
          <div className="bg-surface border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-accent-300 flex items-center gap-2">
              <Award className="w-4 h-4" />
              Feitos Importantes
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 select-text">
              {selectedPw.deeds.map((deed, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-xl bg-zinc-950/70 border border-white/[0.06] space-y-1"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-accent-300">
                    {deed.era}
                  </span>
                  <h4 className="text-sm font-bold text-white">{deed.title}</h4>
                  <p className="text-xs text-zinc-300 leading-relaxed">{deed.description}</p>
                </div>
              ))}
            </div>
          </div>

          <LoreSourcesPanel sources={selectedPw.sources} lastVerified={selectedPw.lastVerified} />

          {/* Afetos e Desafetos + O Porquê */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-surface border border-emerald-500/20 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                <Heart className="w-4 h-4" />
                Afetos & Aliados ({selectedPw.allies.length})
              </h3>
              <div className="space-y-2.5 select-text">
                {selectedPw.allies.map((ally, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/20 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {ally.id ? (
                        <button
                          type="button"
                          onClick={() => openPlaneswalker(ally.id!)}
                          className="text-sm font-bold text-emerald-200 hover:text-white inline-flex items-center gap-1 transition-colors"
                        >
                          <span>{ally.name}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-sm font-bold text-emerald-200">{ally.name}</span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-[11px] font-semibold text-emerald-300">
                        {ally.relation}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      <strong className="text-emerald-200/90">Por quê:</strong> {ally.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-surface border border-rose-500/20 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-2">
                <Swords className="w-4 h-4" />
                Desafetos & Rivais ({selectedPw.rivals.length})
              </h3>
              <div className="space-y-2.5 select-text">
                {selectedPw.rivals.map((rival, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/20 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {rival.id ? (
                        <button
                          type="button"
                          onClick={() => openPlaneswalker(rival.id!)}
                          className="text-sm font-bold text-rose-200 hover:text-white inline-flex items-center gap-1 transition-colors"
                        >
                          <span>{rival.name}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-sm font-bold text-rose-200">{rival.name}</span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-[11px] font-semibold text-rose-300">
                        {rival.relation}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      <strong className="text-rose-200/90">Por quê:</strong> {rival.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Ecos & Citações nas Cartas (Scryfall flavor_text) */}
          {(() => {
            const fullList = pwCardsById[selectedPw.id] || [];
            const seenFlavor = new Set<string>();
            const flavorEntries = fullList
              .map((c) => ({
                card: c,
                flavor:
                  (c as any).flavor_text ||
                  (c as any).card_faces?.[0]?.flavor_text ||
                  '',
              }))
              .filter((x) => {
                const clean = x.flavor.trim();
                if (!clean || seenFlavor.has(clean)) return false;
                seenFlavor.add(clean);
                return true;
              })
              .slice(0, 4);

            if (flavorEntries.length === 0) return null;
            return (
              <div className="bg-surface border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-accent-300 flex items-center gap-2">
                  <Quote className="w-4 h-4" />
                  Ecos & Citações nas Cartas
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 select-text">
                  {flavorEntries.map(({ card, flavor }) => (
                    <div
                      key={card.id}
                      className="p-3.5 rounded-xl bg-zinc-950/70 border border-white/[0.06] space-y-1.5"
                    >
                      <p className="text-xs italic text-zinc-200 leading-relaxed">
                        “{flavor}”
                      </p>
                      <button
                        type="button"
                        onClick={() => onInspectCard(card)}
                        className="text-[11px] font-semibold text-accent-300 hover:text-accent-200 inline-flex items-center gap-1 transition-colors"
                      >
                        <span>{card.name}</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* All Official Cards for this Character */}
          {(() => {
            const fullList = pwCardsById[selectedPw.id];
            const cardsToRender: { name: string; card?: Card }[] =
              fullList && fullList.length > 0
                ? fullList.map((c) => ({ name: c.name, card: c }))
                : selectedPw.signatureCards.map((cName) => ({
                    name: cName,
                    card: resolvedCards.get(normalizeDeckCardKey(cName)),
                  }));
            return (
              <div className="bg-surface border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Todas as Cartas de {selectedPw.name} ({cardsToRender.length})
                  </h3>
                  {loadingCards && <Loader2 className="w-3.5 h-3.5 text-accent-400 animate-spin" />}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {cardsToRender.map(({ name: cName, card: resolved }) => {
                    const owned = resolved && collection ? getOwnedCount(resolved, collection) : 0;
                    return (
                      <button
                        key={resolved?.id || cName}
                        type="button"
                        onClick={() => (resolved ? onInspectCard(resolved) : handleOpenCardByName(cName))}
                        className="group text-left bg-zinc-950/75 border border-white/[0.08] hover:border-accent-400/50 rounded-xl overflow-hidden transition-all flex flex-col"
                      >
                        <div className="relative aspect-[5/7] w-full bg-zinc-950">
                          <CardImage
                            card={resolved}
                            cardName={cName}
                            version="normal"
                            alt={cName}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                          />
                          {collection && (
                            <OwnershipBadge
                              ownedCount={owned}
                              rarity={resolved?.rarity || 'mythic'}
                              showMissing={true}
                              className="absolute top-1.5 right-1.5"
                            />
                          )}
                        </div>
                        <div className="p-2 w-full">
                          <p data-qa="lore-card-name" className="text-[11px] font-semibold text-zinc-100 truncate">{cName}</p>
                          {resolved?.set && (
                            <p className="text-[11px] text-zinc-500 uppercase truncate">
                              {resolved.set}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
