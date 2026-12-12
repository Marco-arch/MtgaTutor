import type { PlayerCollection, Card, Deck, DeckCraftingReport } from '../types';
import { upsertSyncedMtgaDecks } from './deckStorage';
import { seedArenaMetaBatch } from './scryfallImageCache';
import { mergeIncomingMatchHistory } from './matchHistoryStorage';
import { freeDisposableStorage } from './storageHygiene';

const STORAGE_KEY = 'mtgatutor_player_collection_v1';
const PC_SYNC_ADDR_KEY = 'mtgatutor_pc_sync_addr_v1';

export function savePcSyncAddress(addr: string): void {
  localStorage.setItem(PC_SYNC_ADDR_KEY, addr.trim());
}

export function getSavedPcSyncAddress(): string {
  return localStorage.getItem(PC_SYNC_ADDR_KEY) || '';
}

/**
 * Salva somando à coleção existente (nunca regride): quantidades ficam no máximo entre a atual e a
 * nova, nomes já resolvidos são mantidos e um inventário vazio (log sem saldos) não zera curingas.
 * Retorna a coleção efetivamente salva.
 */
export function savePlayerCollection(collection: PlayerCollection): PlayerCollection {
  let toSave = collection;
  try {
    const existing = getPlayerCollection();
    const inv = collection.inventory;
    const incomingHasInventory = Boolean(
      inv && (inv.wcCommon || inv.wcUncommon || inv.wcRare || inv.wcMythic || inv.gold || inv.gems || inv.vaultProgress)
    );
    if (collection.complete && Object.keys(collection.cards || {}).length > 0) {
      // Retrato completo: é a verdade. Somar manteria cartas "fantasma" de syncs antigos
      // (ex.: cartas de decks salvos no Arena que o jogador não tem).
      toSave = {
        ...collection,
        inventory: incomingHasInventory ? collection.inventory : existing?.inventory || collection.inventory,
        accountName: collection.accountName || existing?.accountName,
        totalUniqueCards: Object.keys(collection.cards).length,
        totalCards: Object.values(collection.cards).reduce((a, b) => a + b, 0),
      };
    } else if (existing && existing.cards && Object.keys(existing.cards).length > 0) {
      // Sobre um retrato completo, um envio parcial só atualiza quantidades: cartas novas dele
      // podem ser "fantasmas" (ex.: leitura que caiu nas cartas dos decks jogados, que o
      // jogador não tem). Cartas novas de verdade chegam no próximo retrato completo.
      const keepComplete = existing.complete === true;
      const mergedCards: Record<string, number> = { ...existing.cards };
      for (const [id, qty] of Object.entries(collection.cards || {})) {
        if (keepComplete && mergedCards[id] === undefined) continue;
        mergedCards[id] = Math.max(mergedCards[id] || 0, qty);
      }
      const mergedNames: Record<string, number> | undefined =
        existing.cardNames || collection.cardNames
          ? { ...(existing.cardNames || {}) }
          : undefined;
      if (mergedNames && collection.cardNames) {
        for (const [name, qty] of Object.entries(collection.cardNames)) {
          if (keepComplete && mergedNames[name] === undefined) continue;
          mergedNames[name] = Math.max(mergedNames[name] || 0, qty);
        }
      }
      toSave = {
        ...collection,
        inventory: incomingHasInventory ? collection.inventory : existing.inventory,
        accountName: collection.accountName || existing.accountName,
        cards: mergedCards,
        cardNames: mergedNames,
        complete: keepComplete,
        totalUniqueCards: Object.keys(mergedCards).length,
        totalCards: Object.values(mergedCards).reduce((a, b) => a + b, 0),
      };
    }
    const payload = JSON.stringify(toSave);
    try {
      localStorage.setItem(STORAGE_KEY, payload);
    } catch {
      // Evict disposable caches if browser localStorage quota (~5MB) is full so collection ALWAYS saves
      try {
        freeDisposableStorage();
        localStorage.setItem(STORAGE_KEY, payload);
      } catch (retryErr) {
        console.error('Falha ao salvar acervo no localStorage mesmo após limpar cache:', retryErr);
      }
    }
    window.dispatchEvent(new CustomEvent('mtga_collection_updated', { detail: toSave }));
  } catch (err) {
    console.error('Falha ao salvar acervo no localStorage:', err);
  }
  return toSave;
}

export function getPlayerCollection(): PlayerCollection | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.error('Falha ao ler acervo do localStorage:', err);
    return null;
  }
}

export function clearPlayerCollection(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('mtga_collection_updated', { detail: null }));
  } catch (err) {
    console.error('Falha ao limpar acervo:', err);
  }
}

/**
 * Aplica a resposta do MtgaTutor PC Sync (coleção, nomes, decks do MTGA, partidas).
 * Usada pelo sync por Wi-Fi e pelo agente automático do PC (via código de pareamento).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyPcSyncData(data: any): PlayerCollection {
  if (!data?.cards || !data?.inventory) {
    throw new Error('Resposta inválida do MtgaTutor PC Sync.');
  }

  // Normalize numeric keys for cards dictionary
  const normalizedCards: Record<number, number> = {};
  for (const [k, v] of Object.entries(data.cards)) {
    const id = parseInt(k, 10);
    const count = typeof v === 'number' ? v : parseInt(String(v), 10);
    if (!isNaN(id) && !isNaN(count) && count > 0) {
      normalizedCards[id] = count;
    }
  }

  // Normalize optional pre-resolved cardNames map from PC Sync (extracted from MTGA's local CardDatabase)
  let preResolvedNames: Record<string, number> | undefined;
  if (data.cardNames && typeof data.cardNames === 'object') {
    const mapped: Record<string, number> = {};
    for (const [k, v] of Object.entries(data.cardNames)) {
      const norm = k.toLowerCase().trim();
      const cnt = typeof v === 'number' ? v : parseInt(String(v), 10);
      if (norm && !isNaN(cnt) && cnt > 0) {
        mapped[norm] = cnt;
      }
    }
    if (Object.keys(mapped).length > 0) {
      preResolvedNames = mapped;
    }
  }

  const collection: PlayerCollection = {
    cards: normalizedCards,
    cardNames: preResolvedNames,
    inventory: {
      wcCommon: Number(data.inventory.wcCommon || 0),
      wcUncommon: Number(data.inventory.wcUncommon || 0),
      wcRare: Number(data.inventory.wcRare || 0),
      wcMythic: Number(data.inventory.wcMythic || 0),
      gold: Number(data.inventory.gold || 0),
      gems: Number(data.inventory.gems || 0),
      vaultProgress: Number(data.inventory.vaultProgress || 0),
      lastUpdated: new Date().toISOString(),
    },
    totalUniqueCards: Object.keys(normalizedCards).length,
    totalCards: Object.values(normalizedCards).reduce((a, b) => a + b, 0),
    lastUpdated: new Date().toISOString(),
    accountName: data.accountName || 'Jogador MTGA',
    complete: data.complete === true,
  };

  if (data.arenaMeta && typeof data.arenaMeta === 'object') {
    try {
      const idNames: Record<string, string> = {};
      for (const [gid, info] of Object.entries(data.arenaMeta as Record<string, any>)) {
        if (info?.n) idNames[gid] = info.n;
      }
      if (Object.keys(idNames).length > 0) {
        // Atualiza também o cache em memória: senão o mapa antigo sobrescreveria este na próxima gravação.
        saveArenaNameMap({ ...loadArenaNameMap(), ...idNames });
      }
      seedArenaMetaBatch(data.arenaMeta);
    } catch {
      // ignore storage errors
    }
  }

  savePlayerCollection(collection);
  if (Array.isArray(data.decks) && data.decks.length > 0) {
    upsertSyncedMtgaDecks(data.decks as Deck[]);
  }
  if (data.seasonRank || Array.isArray(data.courseActivity) || Array.isArray(data.matches)) {
    mergeIncomingMatchHistory({
      seasonRank: data.seasonRank || null,
      courseActivity: Array.isArray(data.courseActivity) ? data.courseActivity : [],
      matches: Array.isArray(data.matches) ? data.matches : [],
    });
  }
  // Warm card name index in the background only if PC Sync didn't already include cardNames
  if (!preResolvedNames) {
    resolveCollectionCardNames(collection).catch(() => {});
  }
  return collection;
}

/**
 * Connects over local Wi-Fi to MtgaTutor PC Sync server reading the Windows Player.log
 */
export async function syncFromPcServer(address: string): Promise<PlayerCollection> {
  let cleanAddr = address.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!cleanAddr.includes(':')) {
    cleanAddr = `${cleanAddr}:4747`;
  }

  const url = `http://${cleanAddr}/collection`;
  const controller = new AbortController();
  // Player.log grande (40+ MB) leva ~8 s só para o PC processar; 8 s cortava o sync pelo Wi-Fi.
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Servidor respondeu com erro ${res.status}`);
    }

    const data = await res.json();
    if (data.error) {
      throw new Error(data.error);
    }

    if (!data.cards || !data.inventory) {
      throw new Error('Resposta inválida do MtgaTutor PC Sync.');
    }

    savePcSyncAddress(cleanAddr);
    return applyPcSyncData(data);
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new Error('Tempo esgotado. Verifique se o PC e o celular estão no mesmo Wi-Fi e se o script MtgaTutor-Sync está aberto.');
    }
    throw new Error(err?.message || 'Não foi possível conectar ao PC Sync.');
  } finally {
    clearTimeout(timeout);
  }
}

const ARENA_NAME_MAP_KEY = 'mtgatutor_arena_id_names_v1';
let arenaIdNameCache: Record<string, string> | null = null;
let pendingResolvePromise: Promise<PlayerCollection> | null = null;

function loadArenaNameMap(): Record<string, string> {
  if (arenaIdNameCache) return arenaIdNameCache;
  try {
    const raw = localStorage.getItem(ARENA_NAME_MAP_KEY);
    arenaIdNameCache = raw ? JSON.parse(raw) : {};
  } catch {
    arenaIdNameCache = {};
  }
  return arenaIdNameCache!;
}

/** Mapa arenaId → nome já resolvido (somente leitura). */
export function getArenaIdNameMap(): Readonly<Record<string, string>> {
  return loadArenaNameMap();
}

/** Acrescenta nomes resolvidos ao mapa arenaId → nome. */
export function rememberArenaIdNames(entries: Record<string, string>): void {
  if (Object.keys(entries).length === 0) return;
  saveArenaNameMap({ ...loadArenaNameMap(), ...entries });
}

function saveArenaNameMap(map: Record<string, string>): void {
  arenaIdNameCache = map;
  try {
    localStorage.setItem(ARENA_NAME_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Resolves Arena grpIds in collection.cards into normalized cardNames using Scryfall's batch /cards/collection endpoint.
 * Enables accurate deck comparison even when external decklists (e.g. Moxfield) omit arena_id.
 */
export async function resolveCollectionCardNames(
  collection: PlayerCollection
): Promise<PlayerCollection> {
  if (collection.cardNames && Object.keys(collection.cardNames).length > 0) {
    return collection;
  }

  const arenaIds = Object.keys(collection.cards || {}).filter(id => (collection.cards[Number(id)] || 0) > 0);
  if (arenaIds.length === 0) {
    return collection;
  }

  if (pendingResolvePromise) {
    return pendingResolvePromise;
  }

  pendingResolvePromise = (async () => {
    const idMap = loadArenaNameMap();
    const missingIds = arenaIds.filter(id => !idMap[id]);

    let resolvedAny = false;
    if (missingIds.length > 0) {
      try {
        const { getOfflineCardByArenaId } = await import('./offlineDb');
        for (const id of missingIds.slice(0, 500)) {
          const card = await getOfflineCardByArenaId(Number(id)).catch(() => null);
          if (card?.name) {
            idMap[id] = card.name;
            resolvedAny = true;
          }
        }
      } catch {
        // offlineDb unavailable
      }
    }

    if (resolvedAny) {
      saveArenaNameMap(idMap);
    }

    const cardNames: Record<string, number> = {};
    for (const id of arenaIds) {
      const count = collection.cards[Number(id)] || 0;
      const fullName = idMap[id];
      if (!fullName || count <= 0) continue;

      const normFull = fullName.toLowerCase().trim();
      cardNames[normFull] = (cardNames[normFull] || 0) + count;

      const front = normFull.split(' // ')[0].trim();
      if (front && front !== normFull) {
        cardNames[front] = (cardNames[front] || 0) + count;
      }
    }

    const updated: PlayerCollection = {
      ...collection,
      cardNames,
    };

    if (Object.keys(cardNames).length > 0) {
      savePlayerCollection(updated);
    }
    return updated;
  })().finally(() => {
    pendingResolvePromise = null;
  });

  return pendingResolvePromise;
}

/**
 * Returns how many copies of this card the player owns in MTGA
 */
export function getOwnedCount(card: Card, collection: PlayerCollection | null): number {
  if (!collection) return 0;

  const typeLine = (card.type_line || '').toLowerCase();
  if (typeLine.includes('basic') && typeLine.includes('land')) {
    return 4;
  }

  if (card.arena_id && collection.cards && collection.cards[card.arena_id] !== undefined) {
    return collection.cards[card.arena_id];
  }

  if (collection.cardNames && card.name) {
    const cleanName = card.name.toLowerCase().trim();
    if (collection.cardNames[cleanName] !== undefined) {
      return collection.cardNames[cleanName];
    }
    const frontName = cleanName.split(' // ')[0].trim();
    if (frontName && collection.cardNames[frontName] !== undefined) {
      return collection.cardNames[frontName];
    }
    const noAlchemy = frontName.replace(/^a-/i, '').trim();
    if (noAlchemy && collection.cardNames[noAlchemy] !== undefined) {
      return collection.cardNames[noAlchemy];
    }
    if (noAlchemy && collection.cardNames[`a-${noAlchemy}`] !== undefined) {
      return collection.cardNames[`a-${noAlchemy}`];
    }
  }

  return 0;
}

/**
 * Compares an entire Deck against the player's real MTGA collection
 */
export function compareDeckWithCollection(deck: Deck, collection: PlayerCollection | null): DeckCraftingReport {
  let totalDeckCards = 0;
  let ownedDeckCards = 0;
  let missingDeckCards = 0;

  const missingByRarity = {
    common: 0,
    uncommon: 0,
    rare: 0,
    mythic: 0,
    basicLands: 0,
  };

  const inventoryAvailable = {
    common: collection?.inventory.wcCommon ?? 0,
    uncommon: collection?.inventory.wcUncommon ?? 0,
    rare: collection?.inventory.wcRare ?? 0,
    mythic: collection?.inventory.wcMythic ?? 0,
  };

  const missingCommanders: string[] = [];

  for (const item of deck.cards) {
    const count = item.count;
    totalDeckCards += count;

    const isBasicLand = (item.card.type_line || '').toLowerCase().includes('basic');
    if (isBasicLand) {
      ownedDeckCards += count;
      continue;
    }

    const owned = collection ? getOwnedCount(item.card, collection) : 0;
    const applicableOwned = Math.min(owned, count);
    const missing = Math.max(0, count - applicableOwned);

    ownedDeckCards += applicableOwned;
    missingDeckCards += missing;
    if (missing > 0 && item.section === 'commander') missingCommanders.push(item.card.name);

    if (missing > 0) {
      const rarity = item.card.rarity || 'common';
      if (rarity === 'mythic') missingByRarity.mythic += missing;
      else if (rarity === 'rare') missingByRarity.rare += missing;
      else if (rarity === 'uncommon') missingByRarity.uncommon += missing;
      else missingByRarity.common += missing;
    }
  }

  const missingWildcards = {
    mythic: Math.max(0, missingByRarity.mythic - inventoryAvailable.mythic),
    rare: Math.max(0, missingByRarity.rare - inventoryAvailable.rare),
    uncommon: Math.max(0, missingByRarity.uncommon - inventoryAvailable.uncommon),
    common: Math.max(0, missingByRarity.common - inventoryAvailable.common),
  };

  const canCraft =
    missingWildcards.mythic === 0 &&
    missingWildcards.rare === 0 &&
    missingWildcards.uncommon === 0 &&
    missingWildcards.common === 0;

  return {
    totalDeckCards,
    ownedDeckCards,
    missingDeckCards,
    missingByRarity,
    inventoryAvailable,
    canCraft,
    missingCommanders,
    missingWildcards,
  };
}
