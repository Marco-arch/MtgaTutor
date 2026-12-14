import { useEffect, useMemo, useState } from 'react';
import type { Card, Deck } from '../types';
import { batchFetchScryfallCards, normalizeDeckCardKey } from '../services/deckLegality';

/** Carta sem texto de regras (ex.: decks sincronizados do MTG Arena vêm só com nome, custo e tipo). */
const isLean = (card: Card) => !card.oracle_text && !card.card_faces?.length;

/**
 * Completa em memória as cartas sem texto de regras com os dados do banco offline / Scryfall,
 * para a análise e o corte reconhecerem compra, proteção, tutores etc.
 * Não grava nada: os decks salvos continuam enxutos (o localStorage tem limite).
 * Mantém id, arena_id, edição e imagem da carta original (posse na coleção e arte do Arena).
 */
export function useFullDeckCards(deck: Deck): { deck: Deck; ready: boolean } {
  const missing = useMemo(() => {
    const names = new Set<string>();
    for (const dc of deck.cards) if (isLean(dc.card)) names.add(dc.card.name);
    if (deck.commander && isLean(deck.commander)) names.add(deck.commander.name);
    return [...names].sort();
  }, [deck.cards, deck.commander]);
  const missingKey = missing.join('|');

  // `key` diz para qual lista de cartas o resultado vale (troca de deck não reaproveita o anterior).
  const [full, setFull] = useState<{ key: string; map: Map<string, Card> } | null>(null);
  useEffect(() => {
    if (!missing.length) return;
    let cancelled = false;
    batchFetchScryfallCards(missing)
      .then((map) => {
        if (!cancelled) setFull({ key: missingKey, map });
      })
      // Sem rede e sem banco offline: segue com as cartas como vieram.
      .catch(() => {
        if (!cancelled) setFull({ key: missingKey, map: new Map() });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey]);

  const ready = !missing.length || full?.key === missingKey;
  const fullDeck = useMemo(() => {
    if (!missing.length || !full || full.key !== missingKey) return deck;
    const map = full.map;
    const enrich = (card: Card): Card => {
      if (!isLean(card)) return card;
      const front = card.name.split(' // ')[0].trim();
      const found = map.get(normalizeDeckCardKey(front)) || map.get(front.toLowerCase());
      if (!found) return card;
      return {
        ...found,
        id: card.id,
        arena_id: card.arena_id ?? found.arena_id,
        set: card.set || found.set,
        collector_number: card.collector_number || found.collector_number,
        image_uris: card.image_uris || found.image_uris,
      };
    };
    return {
      ...deck,
      commander: deck.commander ? enrich(deck.commander) : deck.commander,
      cards: deck.cards.map((dc) => (isLean(dc.card) ? { ...dc, card: enrich(dc.card) } : dc)),
    };
  }, [deck, full, missing.length, missingKey]);
  return { deck: fullDeck, ready };
}
