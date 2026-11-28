import type { Card } from '../types';

const FAVORITES_KEY = 'mtga_tutor_favorite_cards_v1';

export function loadFavoriteCards(): Card[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isCardFavorite(cardName: string): boolean {
  const target = cardName.trim().toLowerCase();
  return loadFavoriteCards().some(c => c.name.trim().toLowerCase() === target);
}

export function toggleFavoriteCard(card: Card): { favorites: Card[]; isFavorite: boolean } {
  const list = loadFavoriteCards();
  const target = card.name.trim().toLowerCase();
  const exists = list.some(c => c.name.trim().toLowerCase() === target);
  const next = exists
    ? list.filter(c => c.name.trim().toLowerCase() !== target)
    : [card, ...list];
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {}
  return { favorites: next, isFavorite: !exists };
}
