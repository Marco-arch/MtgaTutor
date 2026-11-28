import React from 'react';
import { Search, Loader2, BookOpen, ExternalLink, Globe, Clock, ChevronRight, Feather } from 'lucide-react';
import {
  autocompleteCards,
  fetchLoreCard,
  findLoreCharacter,
  findMentionedCharacters,
  findWikiLore,
  resolveSetLore,
  translateWikiText,
  needsTranslation,
  targetLanguage,
  type SetLoreInfo,
  type LoreCard,
  type WikiExtract,
} from '../services/cardLore';
import type { LorePlaneswalker } from '../data/loreData';
import { ColorIdentityDots } from './ManaSymbols';

const KIND_LABEL: Record<WikiExtract['kind'], string> = {
  personagem: 'Página do personagem',
  carta: 'Página da carta',
  tipo: 'Página do tipo de criatura (a carta não tem página própria)',
  plano: 'Página do plano do set (a carta não tem página própria)',
};

interface CardLoreViewProps {
  onOpenCharacter: (id: string) => void;
  onOpenEra: (eraId: string) => void;
}

const CharacterChip: React.FC<{ pw: LorePlaneswalker; onOpen: (id: string) => void }> = ({ pw, onOpen }) => (
    <button
      type="button"
      onClick={() => onOpen(pw.id)}
      className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-accent-500/20 border border-white/[0.08] hover:border-accent-400/40 text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
    >
      <ColorIdentityDots colors={pw.colors} />
      <span>{pw.name}</span>
      <ChevronRight className="w-3 h-3 text-zinc-500" />
    </button>
  );

export const CardLoreView: React.FC<CardLoreViewProps> = ({ onOpenCharacter, onOpenEra }) => {
  const [query, setQuery] = React.useState('');
  const [suggestions, setSuggestions] = React.useState<string[]>([]);
  const [card, setCard] = React.useState<LoreCard | null>(null);
  const [wiki, setWiki] = React.useState<WikiExtract | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [wikiLoading, setWikiLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const selectedName = card?.name;
  const [setInfo, setSetInfo] = React.useState<SetLoreInfo | null>(null);
  const [translated, setTranslated] = React.useState<string | null>(null);
  const [translateFailed, setTranslateFailed] = React.useState(false);
  const [showOriginal, setShowOriginal] = React.useState(false);

  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || q === selectedName) return;
    const t = window.setTimeout(() => {
      autocompleteCards(q).then(setSuggestions).catch(() => setSuggestions([]));
    }, 300);
    return () => window.clearTimeout(t);
  }, [query, selectedName]);

  const lookup = async (name: string) => {
    if (!name.trim()) return;
    setSuggestions([]);
    setLoading(true);
    setError(null);
    setWiki(null);
    setSetInfo(null);
    setTranslated(null);
    setTranslateFailed(false);
    setShowOriginal(false);
    try {
      const c = await fetchLoreCard(name);
      setCard(c);
      setQuery(c.name);
      setWikiLoading(true);
      const info = await resolveSetLore(c.set, c.set_name);
      setSetInfo(info);
      findWikiLore(c, info.plane?.id)
        .then((w) => {
          setWiki(w);
          if (w && needsTranslation()) {
            translateWikiText(w.extract)
              .then(setTranslated)
              .catch(() => setTranslateFailed(true));
          }
        })
        .finally(() => setWikiLoading(false));
    } catch {
      setCard(null);
      setError(`Nenhuma carta encontrada para "${name}".`);
    } finally {
      setLoading(false);
    }
  };

  const plane = setInfo?.plane;
  const era = setInfo?.era;
  const planeLabel = plane?.name ?? setInfo?.planeName ?? setInfo?.note ?? 'Buscando plano do set...';
  const character = card ? findLoreCharacter(card) : undefined;
  const mentioned = card ? findMentionedCharacters(card, character?.id) : [];
  const art = card?.image_uris?.art_crop ?? card?.card_faces?.[0]?.image_uris?.art_crop;
  const flavor = card?.flavor_text ?? card?.card_faces?.find((f) => f.flavor_text)?.flavor_text;


  return (
    <div className="space-y-4" data-qa="card-lore">
      <form
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(query);
        }}
      >
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Digite qualquer carta (ex: Xenagos, Llanowar Elves) e pressione Enter..."
          className="w-full pl-9 pr-4 py-2 rounded-xl bg-zinc-950/80 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-accent-400/60"
          aria-label="Buscar carta para ver a lore"
        />
        {suggestions.length > 0 && query.trim().length >= 2 && (
          <ul className="absolute z-20 mt-1 w-full max-h-64 overflow-y-auto rounded-xl bg-elevated border border-white/[0.1] shadow-xl">
            {suggestions.slice(0, 10).map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => void lookup(s)}
                  className="w-full text-left px-3 py-2 text-sm text-zinc-200 hover:bg-accent-500/15"
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-accent-400" /> Buscando carta...
        </div>
      )}
      {error && <p className="text-sm text-zinc-400">{error}</p>}

      {!card && !loading && !error && (
        <p className="text-sm text-zinc-400">
          Pesquise uma carta para ver a arte, o flavor text, o plano e a era do set, os personagens ligados e o resumo da MTG Wiki.
        </p>
      )}

      {card && !loading && (
        <div className="bg-surface border border-white/[0.06] rounded-2xl overflow-hidden">
          {art && <img src={art} alt={card.name} className="w-full max-h-72 object-cover" loading="lazy" />}
          <div className="p-4 sm:p-5 space-y-4 select-text">
            <div>
              <h3 className="font-display text-lg font-bold text-accent-100" data-qa="card-lore-name">{card.name}</h3>
              <p className="text-xs text-zinc-400">{card.type_line}</p>
              <p className="text-xs text-zinc-500 mt-1">
                {card.set_name} ({card.set.toUpperCase()}) · {card.released_at?.slice(0, 4)}
                {card.artist && <> · Ilustração: {card.artist}</>}
              </p>
            </div>

            {flavor && (
              <blockquote className="px-3.5 py-2.5 rounded-xl bg-elevated border-l-2 border-accent-400/50 text-sm italic text-zinc-200 whitespace-pre-line">
                <Feather className="w-3.5 h-3.5 inline mr-1.5 text-accent-300" />
                {flavor}
              </blockquote>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-zinc-300 inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-sky-300" />
                {planeLabel}
                {setInfo?.via === 'wiki' && <span className="text-zinc-500">(infobox da MTG Wiki)</span>}
                {setInfo?.via === 'set-pai' && <span className="text-zinc-500">(pelo set-pai)</span>}
              </span>
              {era ? (
                <button
                  type="button"
                  onClick={() => onOpenEra(era.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-accent-500/10 border border-accent-400/30 text-accent-200 hover:bg-accent-500/20 inline-flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5" /> {era.title}
                  <ChevronRight className="w-3 h-3" />
                </button>
              ) : (
                <span className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-zinc-400">
                  {setInfo?.note ? 'Sem era única da história' : 'Era da história não definida para este set'}
                </span>
              )}
            </div>

            {(character || mentioned.length > 0) && (
              <div className="space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block">Personagens ligados</span>
                <div className="flex flex-wrap gap-1.5">
                  {character && <CharacterChip pw={character} onOpen={onOpenCharacter} />}
                  {mentioned.map((pw) => (
                    <CharacterChip key={pw.id} pw={pw} onOpen={onOpenCharacter} />
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> Lore na MTG Wiki
                {wikiLoading && <Loader2 className="w-3 h-3 animate-spin text-accent-400" />}
              </span>
              {wiki ? (
                <div className="px-3.5 py-3 rounded-xl bg-elevated border border-white/[0.06] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-accent-300">
                      {KIND_LABEL[wiki.kind]}: <strong>{wiki.title}</strong>
                    </p>
                    {translated && (
                      <button
                        type="button"
                        onClick={() => setShowOriginal((v) => !v)}
                        className="text-[11px] text-zinc-400 hover:text-white underline underline-offset-2"
                      >
                        {showOriginal ? 'Ver tradução' : 'Ver original'}
                      </button>
                    )}
                  </div>
                  {!translated && !translateFailed && needsTranslation() && (
                    <p className="text-[11px] text-zinc-500 inline-flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> Traduzindo...
                    </p>
                  )}
                  {translateFailed && (
                    <p className="text-[11px] text-zinc-400">Não foi possível traduzir agora; exibindo o texto original em inglês.</p>
                  )}
                  <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-line">
                    {translated && !showOriginal ? translated : wiki.extract}
                  </p>
                  {translated && !showOriginal && (
                    <p className="text-[10px] text-zinc-500">Tradução automática (MyMemory) para {targetLanguage()}, o idioma do sistema.</p>
                  )}
                  <a
                    href={wiki.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-accent-300 hover:text-accent-200 underline underline-offset-2 inline-flex items-center gap-1"
                  >
                    Fonte: {wiki.url} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ) : (
                !wikiLoading && (
                  <p className="text-sm text-zinc-400">
                    Não encontramos lore desta carta na MTG Wiki. Acima está só o que a própria carta mostra.
                  </p>
                )
              )}
            </div>

            <a
              href={card.scryfall_uri}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-zinc-500 hover:text-zinc-300 underline underline-offset-2 inline-flex items-center gap-1"
            >
              Ver carta na Scryfall <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
