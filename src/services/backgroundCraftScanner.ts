import type { DeckCraftingReport, PlayerCollection } from '../types';
import { compareDeckWithCollection, resolveCollectionCardNames } from './collectionStorage';
import {
  fetchFullMoxfieldDeck,
  getCachedMoxfieldDeck,
  type MoxfieldDeckSummary,
} from './moxfieldSearch';

const REPORT_CACHE_KEY = 'mtgatutor_craft_reports_v2';
const MAX_CACHED_REPORTS = 400;

interface StoredCraftCache {
  fingerprint: string;
  reports: Record<string, DeckCraftingReport>;
}

export function getCollectionFingerprint(collection: PlayerCollection | null): string {
  if (!collection) return 'none';
  return `${collection.lastUpdated}:${collection.totalUniqueCards}:${Object.keys(collection.cardNames || {}).length}:${collection.inventory.wcCommon},${collection.inventory.wcUncommon},${collection.inventory.wcRare},${collection.inventory.wcMythic}`;
}

export function loadCachedCraftReports(fingerprint: string): Record<string, DeckCraftingReport> {
  try {
    const raw = localStorage.getItem(REPORT_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredCraftCache;
    if (parsed && parsed.fingerprint === fingerprint && parsed.reports) {
      return parsed.reports;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export function saveCachedCraftReports(
  fingerprint: string,
  reports: Record<string, DeckCraftingReport>
) {
  try {
    const entries = Object.entries(reports);
    const trimmed =
      entries.length > MAX_CACHED_REPORTS
        ? Object.fromEntries(entries.slice(entries.length - MAX_CACHED_REPORTS))
        : reports;
    const payload: StoredCraftCache = { fingerprint, reports: trimmed };
    localStorage.setItem(REPORT_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export interface BackgroundScanCallbacks {
  onProgress: (updates: Record<string, DeckCraftingReport>) => void;
  onRateLimited: (limited: boolean) => void;
  onStatusChange: (scanning: boolean) => void;
}

/**
 * Evaluates craftability for ALL provided Moxfield deck summaries in the background.
 * Uses in-memory full-deck cache first, then fetches uncached decks in gentle batches
 * with adaptive backoff on HTTP 429, without an artificial 16-deck cap.
 */
export function startBackgroundCraftScan(
  decks: MoxfieldDeckSummary[],
  collection: PlayerCollection,
  existingReports: Record<string, DeckCraftingReport>,
  callbacks: BackgroundScanCallbacks,
  prioritizeFast = false
): () => void {
  let cancelled = false;

  const run = async () => {
    if (decks.length === 0) {
      callbacks.onStatusChange(false);
      return;
    }

    callbacks.onStatusChange(true);
    callbacks.onRateLimited(false);

    const activeCol =
      collection.cardNames && Object.keys(collection.cardNames).length > 0
        ? collection
        : await resolveCollectionCardNames(collection);

    if (cancelled) return;

    // 1. Instant synchronous pass for decks already in memory
    const instantUpdates: Record<string, DeckCraftingReport> = {};
    for (const summary of decks) {
      if (!existingReports[summary.publicId]) {
        const cachedFull = getCachedMoxfieldDeck(summary.publicId);
        if (cachedFull) {
          instantUpdates[summary.publicId] = compareDeckWithCollection(cachedFull, activeCol);
        }
      }
    }
    if (Object.keys(instantUpdates).length > 0 && !cancelled) {
      callbacks.onProgress(instantUpdates);
    }

    // 2. Fetch uncached decks: all when filtering by craftability, or top 18 visible decks during normal browsing
    const allPending = decks.filter(
      (d) => !existingReports[d.publicId] && !instantUpdates[d.publicId]
    );
    const pending = prioritizeFast ? allPending : allPending.slice(0, 18);

    const batchSize = prioritizeFast ? 4 : 3;
    let delayMs = prioritizeFast ? 80 : 160;

    for (let i = 0; i < pending.length; i += batchSize) {
      if (cancelled) return;
      const batch = pending.slice(i, i + batchSize);
      let hitRateLimit = false;
      const batchUpdates: Record<string, DeckCraftingReport> = {};

      await Promise.all(
        batch.map(async (summary) => {
          try {
            const full = await fetchFullMoxfieldDeck(summary.publicId);
            if (!cancelled) {
              batchUpdates[summary.publicId] = compareDeckWithCollection(full, activeCol);
            }
          } catch (err: any) {
            if (err?.status === 429 || String(err?.message || '').includes('429')) {
              hitRateLimit = true;
            }
          }
        })
      );

      if (cancelled) return;

      if (Object.keys(batchUpdates).length > 0) {
        callbacks.onProgress(batchUpdates);
      }

      if (hitRateLimit) {
        callbacks.onRateLimited(true);
        // Back off gently instead of aborting permanently
        await new Promise((r) => setTimeout(r, 2500));
        delayMs = Math.min(delayMs * 1.5, 1200);
        callbacks.onRateLimited(false);
        continue;
      }

      if (i + batchSize < pending.length) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }

    if (!cancelled) {
      callbacks.onStatusChange(false);
    }
  };

  run();

  return () => {
    cancelled = true;
  };
}
