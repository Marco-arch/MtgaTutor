import React from 'react';
import { Search, X, Crown, Loader2, RotateCcw, Users, SlidersHorizontal } from 'lucide-react';
import type { MTGAFormat } from '../types';
import type { ScryfallFilterCriteria } from '../services/scryfallQueryEngine';
import {
  searchMoxfieldCommanders,
  searchPartnerOrCompanionCards,
  type MoxfieldCommanderOption,
} from '../services/moxfieldSearch';
import { ColorIdentityDots, ManaIcon } from './ManaSymbols';
import { CardImage } from './CardImage';
import { CustomSelect, type SelectOption } from './CustomSelect';
import { MTG_MECHANICS, fetchAllMtgMechanics } from '../services/mtgMechanics';
import { APP_LOCALE } from '../i18n/lang';

interface ScryfallFilterBarProps {
  criteria: ScryfallFilterCriteria;
  onChange: (criteria: ScryfallFilterCriteria) => void;
  resultCount: number;
  totalAvailable?: number;
  arenaOnly?: boolean;
}

const MANA_COLORS: { id: string; label: string }[] = [
  { id: 'W', label: 'Branco' },
  { id: 'U', label: 'Azul' },
  { id: 'B', label: 'Preto' },
  { id: 'R', label: 'Vermelho' },
  { id: 'G', label: 'Verde' },
  { id: 'C', label: 'Incolor' },
  { id: 'M', label: 'Multicolorido (Dourado)' },
];

export const ScryfallFilterBar: React.FC<ScryfallFilterBarProps> = ({
  criteria,
  onChange,
  resultCount,
  totalAvailable,
  arenaOnly = true,
}) => {
  const [rawText, setRawText] = React.useState(criteria.rawQuery || '');
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  // Commander filter autocomplete state
  const [commanderQuery, setCommanderQuery] = React.useState('');
  const [commanderResults, setCommanderResults] = React.useState<MoxfieldCommanderOption[]>([]);
  const [isSearchingCmd, setIsSearchingCmd] = React.useState(false);
  const [showCmdDropdown, setShowCmdDropdown] = React.useState(false);

  // Partner / Companion filter autocomplete state
  const [partnerQuery, setPartnerQuery] = React.useState(criteria.partnerCompanionName || '');
  const [partnerResults, setPartnerResults] = React.useState<MoxfieldCommanderOption[]>([]);
  const [isSearchingPartner, setIsSearchingPartner] = React.useState(false);
  const [showPartnerDropdown, setShowPartnerDropdown] = React.useState(false);
  const [mechanicOptions, setMechanicOptions] = React.useState<SelectOption[]>(MTG_MECHANICS);

  React.useEffect(() => {
    fetchAllMtgMechanics().then(setMechanicOptions);
  }, []);

  React.useEffect(() => {
    setRawText(criteria.rawQuery || '');
  }, [criteria.rawQuery]);

  // Debounced Moxfield commander search
  React.useEffect(() => {
    if (!commanderQuery || commanderQuery.trim().length < 2) {
      setCommanderResults([]);
      return;
    }

    let cancelled = false;
    setIsSearchingCmd(true);
    const timer = setTimeout(() => {
      searchMoxfieldCommanders(commanderQuery, arenaOnly)
        .then(res => {
          if (!cancelled) {
            setCommanderResults(res);
            setShowCmdDropdown(true);
          }
        })
        .finally(() => {
          if (!cancelled) setIsSearchingCmd(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [commanderQuery, arenaOnly]);

  // Debounced Moxfield Partner / Companion search
  React.useEffect(() => {
    if (!partnerQuery || partnerQuery.trim().length < 2) {
      setPartnerResults([]);
      return;
    }

    let cancelled = false;
    setIsSearchingPartner(true);
    const timer = setTimeout(() => {
      searchPartnerOrCompanionCards(partnerQuery, arenaOnly)
        .then(res => {
          if (!cancelled) {
            setPartnerResults(res);
            setShowPartnerDropdown(true);
          }
        })
        .finally(() => {
          if (!cancelled) setIsSearchingPartner(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [partnerQuery, arenaOnly]);

  const handleTextSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    onChange({
      ...criteria,
      rawQuery: rawText,
    });
  };

  const toggleColor = (color: string) => {
    const current = criteria.colors || [];
    let updated: string[];

    if (color === 'C') {
      // Colorless is mutually exclusive with WUBRG
      updated = current.includes('C') ? [] : ['C'];
    } else {
      const withoutC = current.filter(c => c !== 'C');
      if (withoutC.includes(color)) {
        updated = withoutC.filter(c => c !== color);
      } else {
        updated = [...withoutC, color];
      }
    }

    onChange({
      ...criteria,
      colors: updated.length > 0 ? updated : undefined,
      colorOperator: '=',
    });
  };

  const setFormat = (fmt: MTGAFormat | 'all', competitive = false) => {
    onChange({
      ...criteria,
      format: fmt,
      competitiveOnly: competitive,
    });
  };

  const clearAllFilters = () => {
    setRawText('');
    setCommanderQuery('');
    setShowCmdDropdown(false);
    setPartnerQuery('');
    setShowPartnerDropdown(false);
    onChange({
      rawQuery: '',
      format: 'brawl',
      competitiveOnly: true,
      commanderCardId: undefined,
      commanderName: undefined,
      commanderImageUrl: undefined,
      sortType: 'updated',
      colors: undefined,
      colorOperator: '=',
      craftableOnly: false,
      substitutableOnly: false,
      commanderMissingOnly: false,
      easiestToCraft: false,
      mechanic: undefined,
      partnerOnly: false,
      companionOnly: false,
      partnerCompanionCardId: undefined,
      partnerCompanionName: undefined,
      partnerCompanionImageUrl: undefined,
    });
  };

  // Competitive Brawl é o padrão da tela: só conta como filtro quando muda.
  const isDefaultFormat = criteria.format === 'brawl' && criteria.competitiveOnly === true;

  const hasActiveFilters =
    !isDefaultFormat ||
    (criteria.sortType && criteria.sortType !== 'updated') ||
    (criteria.colors && criteria.colors.length > 0) ||
    criteria.craftableOnly ||
    criteria.substitutableOnly ||
    criteria.commanderMissingOnly ||
    criteria.easiestToCraft ||
    criteria.partnerOnly ||
    criteria.companionOnly ||
    Boolean(criteria.partnerCompanionCardId) ||
    Boolean(criteria.partnerCompanionName) ||
    Boolean(criteria.mechanic) ||
    Boolean(criteria.commanderCardId) ||
    Boolean(criteria.commanderName) ||
    (criteria.rawQuery && criteria.rawQuery.trim().length > 0);

  const activeFilterCount = [
    !isDefaultFormat,
    (criteria.colors?.length ?? 0) > 0,
    criteria.craftableOnly,
    criteria.substitutableOnly,
    criteria.commanderMissingOnly,
    criteria.easiestToCraft,
    criteria.partnerOnly,
    criteria.companionOnly,
    Boolean(criteria.partnerCompanionCardId || criteria.partnerCompanionName),
    Boolean(criteria.mechanic),
    Boolean(criteria.commanderCardId || criteria.commanderName),
  ].filter(Boolean).length;

  return (
    <div className="space-y-2.5 bg-surface border border-white/[0.08] rounded-2xl p-3 shadow-sm">
      {/* Row 1: Search Deck / Card + Commander + Sort (Moxfield-style) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 relative z-20">
        {/* Deck / Name Search */}
        <div className="md:col-span-5 flex items-center gap-2">
        <form onSubmit={handleTextSubmit} className="relative flex-1 flex items-center">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={rawText}
            onChange={e => {
              setRawText(e.target.value);
              onChange({ ...criteria, rawQuery: e.target.value });
            }}
            placeholder="Buscar deck ou carta..."
            className="w-full bg-elevated border border-white/[0.08] rounded-xl pl-9 pr-8 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-accent-500/60 transition-colors"
          />
          {rawText && (
            <button
              type="button"
              onClick={() => {
                setRawText('');
                onChange({ ...criteria, rawQuery: '' });
              }}
              className="absolute right-2.5 p-1 text-zinc-500 hover:text-zinc-300 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
          {/* Mobile: os demais filtros ficam recolhidos atrás deste botão */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            className={`md:hidden shrink-0 h-[34px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              mobileFiltersOpen || activeFilterCount > 0
                ? 'bg-accent-400/10 border-accent-400/40 text-accent-200'
                : 'bg-elevated border-white/[0.08] text-zinc-300'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filtros
            {activeFilterCount > 0 && (
              <span className="min-w-4 h-4 px-1 rounded-full bg-accent-400 text-zinc-950 text-[11px] font-bold leading-4 text-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Commander Autocomplete */}
        <div className={`relative md:col-span-7 ${mobileFiltersOpen ? '' : 'hidden md:block'}`}>
          {criteria.commanderCardId ? (
            <div className="w-full px-2.5 py-1.5 bg-accent-500/10 border border-accent-500/30 rounded-xl flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <CardImage
                  src={criteria.commanderImageUrl}
                  alt={criteria.commanderName || 'Comandante'}
                  cardName={criteria.commanderName}
                  version="art_crop"
                  className="w-9 h-7 rounded-md object-cover bg-zinc-950 border border-accent-500/40 shrink-0"
                />
                <Crown className="w-3.5 h-3.5 text-accent-400 shrink-0" />
                <strong className="text-accent-200 truncate">{criteria.commanderName}</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCommanderQuery('');
                  onChange({
                    ...criteria,
                    commanderCardId: undefined,
                    commanderName: undefined,
                    commanderImageUrl: undefined,
                  });
                }}
                className="p-1 text-accent-300 hover:text-white rounded"
                title="Remover comandante"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="relative">
              <Crown className="w-3.5 h-3.5 text-accent-400/80 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={commanderQuery}
                onFocus={() => commanderResults.length > 0 && setShowCmdDropdown(true)}
                onChange={e => setCommanderQuery(e.target.value)}
                placeholder="Comandante (ex: Nadu, Rusko, Kinnan)..."
                className="w-full bg-elevated border border-white/[0.08] rounded-xl pl-8 pr-8 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-accent-500/60 transition-colors"
              />
              {isSearchingCmd ? (
                <Loader2 className="w-3.5 h-3.5 text-accent-400 animate-spin absolute right-3 top-2.5" />
              ) : commanderQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setCommanderQuery('');
                    setCommanderResults([]);
                    setShowCmdDropdown(false);
                  }}
                  className="absolute right-2.5 top-2 p-0.5 text-zinc-500 hover:text-zinc-300 rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}

              {showCmdDropdown && commanderResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-elevated border border-white/[0.12] rounded-xl shadow-2xl overflow-hidden max-h-64 overflow-y-auto z-40">
                  {commanderResults.map(cmd => (
                    <button
                      key={cmd.id}
                      type="button"
                      onClick={() => {
                        setShowCmdDropdown(false);
                        setCommanderQuery('');
                        const shouldSwitchToCommander =
                          cmd.isArenaLegal === false &&
                          (!criteria.format || criteria.format === 'brawl' || criteria.format === 'standard_brawl');
                        onChange({
                          ...criteria,
                          commanderCardId: cmd.id,
                          commanderName: cmd.name,
                          commanderImageUrl: cmd.artCropUrl,
                          ...(shouldSwitchToCommander
                            ? { format: 'commander', competitiveOnly: false }
                            : {}),
                        });
                      }}
                      className="w-full px-3 py-2 hover:bg-zinc-800/80 flex items-center justify-between gap-2.5 text-left border-b border-white/[0.04] last:border-b-0 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CardImage
                          src={cmd.artCropUrl}
                          alt={cmd.name}
                          cardName={cmd.name}
                          version="art_crop"
                          className="w-9 h-7 rounded object-cover object-[50%_20%] bg-zinc-950 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-white truncate">
                              {cmd.name}
                            </span>
                            {cmd.isArenaLegal === false && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-[11px] font-bold text-sky-300 shrink-0">
                                Commander
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-zinc-400 block truncate">
                            {cmd.typeLine}
                          </span>
                        </div>
                      </div>
                      <ColorIdentityDots colors={cmd.colorIdentity} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Row 2: Fixed-grid Dropdowns (Format + Sort + Theme + Partner/Companion) */}
        <div className={`md:col-span-12 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 ${mobileFiltersOpen ? 'grid' : 'hidden md:grid'}`}>
          <CustomSelect
            value={
              criteria.format === 'brawl' && criteria.competitiveOnly
                ? 'brawl_comp'
                : criteria.format || 'all'
            }
            onChange={val => {
              if (val === 'brawl_comp') {
                setFormat('brawl', true);
              } else {
                setFormat(val as MTGAFormat | 'all', false);
              }
            }}
            prefix="Formato"
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'brawl_comp', label: 'Competitive Brawl' },
              { value: 'brawl', label: 'Brawl' },
              { value: 'standard_brawl', label: 'Standard Brawl' },
              { value: 'standard', label: 'Standard' },
              { value: 'timeless', label: 'Timeless' },
              { value: 'historic', label: 'Historic' },
              { value: 'explorer', label: 'Pioneer / Explorer' },
              { value: 'alchemy', label: 'Alchemy' },
              ...(!arenaOnly
                ? [
                    { value: 'commander', label: 'Commander (Papel)' },
                    { value: 'modern', label: 'Modern (Papel)' },
                    { value: 'legacy', label: 'Legacy (Papel)' },
                    { value: 'pauper', label: 'Pauper (Papel)' },
                  ]
                : []),
            ]}
            className="w-full"
            title="Formato"
          />

          <CustomSelect
            value={criteria.easiestToCraft ? 'easiest' : criteria.sortType || 'updated'}
            onChange={val => {
              if (val === 'easiest') {
                onChange({
                  ...criteria,
                  easiestToCraft: true,
                });
              } else {
                onChange({
                  ...criteria,
                  easiestToCraft: false,
                  sortType: val as 'likes' | 'views' | 'updated',
                });
              }
            }}
            prefix="Ordenar"
            options={[
              { value: 'updated', label: 'Mais recentes' },
              { value: 'likes', label: 'Mais curtidos' },
              { value: 'views', label: 'Mais vistos' },
              { value: 'easiest', label: 'Menos coringas faltando' },
            ]}
            className="w-full"
            title="Ordenação"
          />

          <CustomSelect
            value={criteria.mechanic || ''}
            onChange={val =>
              onChange({
                ...criteria,
                mechanic: val || undefined,
              })
            }
            prefix="Tema"
            options={mechanicOptions}
            searchable
            className="w-full"
            title="Tema do deck"
          />

          {/* Partner / Companion Card Search */}
          <div className="relative">
            {criteria.partnerCompanionCardId ? (
              <div className="w-full px-2.5 py-1.5 bg-accent-500/10 border border-accent-500/30 rounded-xl flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <CardImage
                    src={criteria.partnerCompanionImageUrl}
                    alt={criteria.partnerCompanionName || 'Companion / Partner'}
                    cardName={criteria.partnerCompanionName}
                    version="art_crop"
                    className="w-7 h-5 rounded object-cover bg-zinc-950 border border-accent-500/40 shrink-0"
                  />
                  <Users className="w-3.5 h-3.5 text-accent-400 shrink-0" />
                  <strong className="text-accent-200 truncate">{criteria.partnerCompanionName}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPartnerQuery('');
                    onChange({
                      ...criteria,
                      partnerCompanionCardId: undefined,
                      partnerCompanionName: undefined,
                      partnerCompanionImageUrl: undefined,
                    });
                  }}
                  className="p-0.5 text-accent-300/70 hover:text-accent-200"
                  title="Limpar Companion / Partner"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="relative">
                <div className="relative flex items-center">
                  <Users className="w-3.5 h-3.5 text-accent-400/80 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={partnerQuery}
                    onFocus={() => partnerResults.length > 0 && setShowPartnerDropdown(true)}
                    onBlur={() => setTimeout(() => setShowPartnerDropdown(false), 180)}
                    onChange={e => {
                      const val = e.target.value;
                      setPartnerQuery(val);
                      if (!val.trim()) {
                        onChange({
                          ...criteria,
                          partnerCompanionCardId: undefined,
                          partnerCompanionName: undefined,
                          partnerCompanionImageUrl: undefined,
                        });
                      }
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && partnerQuery.trim()) {
                        e.preventDefault();
                        setShowPartnerDropdown(false);
                        onChange({
                          ...criteria,
                          partnerCompanionName: partnerQuery.trim(),
                          partnerCompanionCardId: undefined,
                        });
                      }
                    }}
                    placeholder="Companion / Partner (ex: Lurrus)..."
                    className="w-full bg-elevated border border-white/[0.08] rounded-xl pl-8 pr-7 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-accent-500/60 transition-colors"
                  />
                  {isSearchingPartner ? (
                    <Loader2 className="w-3.5 h-3.5 text-accent-400 animate-spin absolute right-2.5" />
                  ) : partnerQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPartnerQuery('');
                        setPartnerResults([]);
                        setShowPartnerDropdown(false);
                        onChange({
                          ...criteria,
                          partnerCompanionCardId: undefined,
                          partnerCompanionName: undefined,
                          partnerCompanionImageUrl: undefined,
                        });
                      }}
                      className="absolute right-2 p-0.5 text-zinc-500 hover:text-zinc-300 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>

                {showPartnerDropdown && partnerResults.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-surface border border-white/[0.12] rounded-xl shadow-2xl overflow-hidden max-h-64 overflow-y-auto overscroll-contain">
                    {partnerResults.map(card => (
                      <button
                        key={card.id}
                        type="button"
                        onMouseDown={e => {
                          e.preventDefault();
                          setShowPartnerDropdown(false);
                          setPartnerQuery(card.name);
                          onChange({
                            ...criteria,
                            partnerCompanionCardId: card.id,
                            partnerCompanionName: card.name,
                            partnerCompanionImageUrl: card.artCropUrl,
                          });
                        }}
                        className="w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left hover:bg-accent-500/10 border-b border-white/[0.04] last:border-b-0 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CardImage
                            src={card.artCropUrl}
                            alt={card.name}
                            cardName={card.name}
                            version="art_crop"
                            className="w-9 h-7 rounded bg-zinc-950 object-cover shrink-0 border border-white/[0.08]"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-zinc-100 block truncate">
                              {card.name}
                            </span>
                            <span className="text-[11px] text-zinc-500 block truncate">
                              {card.typeLine}
                            </span>
                          </div>
                        </div>
                        <ColorIdentityDots colors={card.colorIdentity} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Moxfield-Style Color Identity Symbols + Craftáveis Agora */}
      <div className={`flex-wrap items-center justify-between gap-2 pt-0.5 ${mobileFiltersOpen ? 'flex' : 'hidden md:flex'}`}>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-zinc-400">Cores:</span>
          <div className="flex items-center gap-1.5">
            {MANA_COLORS.map(c => {
              const isSelected = (criteria.colors || []).includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleColor(c.id)}
                  className={`rounded-full p-0.5 transition-all ${
                    isSelected
                      ? 'ring-2 ring-accent-400 scale-110 opacity-100 shadow-md'
                      : 'opacity-45 hover:opacity-90'
                  }`}
                  title={c.label}
                >
                  <ManaIcon color={c.id} size="md" />
                </button>
              );
            })}
          </div>
          {criteria.colors && criteria.colors.length > 0 && (
            <button
              type="button"
              onClick={() => onChange({ ...criteria, colors: undefined })}
              className="text-[11px] text-zinc-400 hover:text-white ml-1"
            >
              Limpar
            </button>
          )}
        </div>

        <div className="flex items-center bg-zinc-950 border border-white/[0.08] rounded-xl p-0.5 text-xs">
          <button
            type="button"
            onClick={() =>
              onChange({ ...criteria, craftableOnly: false, substitutableOnly: false, commanderMissingOnly: false })
            }
            className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
              !criteria.craftableOnly && !criteria.substitutableOnly && !criteria.commanderMissingOnly
                ? 'bg-zinc-800 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...criteria,
                craftableOnly: !criteria.craftableOnly,
                substitutableOnly: false,
                commanderMissingOnly: false,
              })
            }
            className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
              criteria.craftableOnly
                ? 'bg-accent-500/20 text-accent-300 font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
            title="Decks que você já consegue montar 100% agora com suas cartas + coringas"
          >
            Craftáveis Agora
          </button>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...criteria,
                substitutableOnly: !criteria.substitutableOnly,
                craftableOnly: false,
                commanderMissingOnly: false,
              })
            }
            className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
              criteria.substitutableOnly
                ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
            title="Decks onde você já possui 70% ou mais das cartas (fáceis de fechar com substituições)"
          >
            Quase completos (≥70%)
          </button>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...criteria,
                commanderMissingOnly: !criteria.commanderMissingOnly,
                craftableOnly: false,
                substitutableOnly: false,
              })
            }
            className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
              criteria.commanderMissingOnly
                ? 'bg-amber-500/20 text-amber-300 font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
            title="Decks em que você não tem o comandante, começando pelos que falta menos do resto"
          >
            Falta o comandante
          </button>
        </div>
      </div>

      {/* Result Status Strip */}
      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1 border-t border-white/[0.05]">
        <span>
          Mostrando <strong className="text-zinc-300">{resultCount}</strong>
          {totalAvailable && totalAvailable > resultCount
            ? ` de ${totalAvailable.toLocaleString(APP_LOCALE)}+`
            : ''}{' '}
          deck{resultCount === 1 ? '' : 's'}
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-accent-300 hover:text-accent-200 font-semibold flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Resetar Filtros</span>
          </button>
        )}
      </div>
    </div>
  );
};
