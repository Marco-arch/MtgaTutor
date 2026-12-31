import React from 'react';
import { fetchCharacterQuote, type CharacterQuote } from '../services/cardLore';

/** Fala do personagem tirada do texto real de uma carta. Não ocupa espaço se não houver. */
export const LoreCharacterQuote: React.FC<{ characterId: string }> = ({ characterId }) => {
  const [loaded, setLoaded] = React.useState<{ id: string; quote: CharacterQuote | null } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    // Espera curta: passar o mouse pelos retratos não dispara uma busca para cada um.
    const timer = setTimeout(() => {
      fetchCharacterQuote(characterId).then((quote) => {
        if (!cancelled) setLoaded({ id: characterId, quote });
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [characterId]);

  const quote = loaded?.id === characterId ? loaded.quote : null;
  if (!quote) return null;
  return (
    <blockquote className="border-l-2 border-accent-400/70 pl-3.5 py-0.5" data-qa="lore-quote">
      <p className="text-xs sm:text-sm italic text-accent-100/95" translate="no">“{quote.text}”</p>
      <footer className="text-[11px] text-zinc-400 mt-0.5 not-italic">
        <span>Texto da carta</span> <span translate="no">{quote.cardName}</span> ({quote.ref.set.toUpperCase()})
      </footer>
    </blockquote>
  );
};
