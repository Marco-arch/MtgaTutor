import { resolveCollectionCardNames, savePlayerCollection } from './collectionStorage';
import { parseMtgaLogFile } from './mtgaLogParser';
import type { PlayerCollection } from '../types';

let watchedHandle: any = null;
let lastKnownModified = 0;
let pollInterval: ReturnType<typeof setInterval> | null = null;

export function isWatchingPcLog(): boolean {
  return Boolean(watchedHandle && pollInterval);
}

export function stopPcLogWatcher(): void {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
  watchedHandle = null;
  lastKnownModified = 0;
}

/**
 * Watches a user-selected FileSystemFileHandle (Player.log on PC) every 15s and automatically
 * re-parses & syncs whenever MTG Arena writes new collection/match data.
 */
export function startPcLogWatcher(
  handle: any,
  initialLastModified: number,
  onUpdated: (col: PlayerCollection) => void
): void {
  stopPcLogWatcher();
  if (!handle || typeof handle.getFile !== 'function') return;

  watchedHandle = handle;
  lastKnownModified = initialLastModified;

  pollInterval = setInterval(async () => {
    if (!watchedHandle) return;
    try {
      const file: File = await watchedHandle.getFile();
      if (file.lastModified <= lastKnownModified) return;
      lastKnownModified = file.lastModified;

      const parsed = await parseMtgaLogFile(file);
      const hasData =
        parsed.totalUniqueCards > 0 ||
        parsed.inventory.gold > 0 ||
        parsed.inventory.gems > 0 ||
        parsed.inventory.wcRare > 0;
      if (!hasData) return;

      const merged = savePlayerCollection(parsed);
      onUpdated(merged);
      resolveCollectionCardNames(merged).catch(() => {});
    } catch {
      // ignore transient read locks while MTGA writes
    }
  }, 15000);
}
