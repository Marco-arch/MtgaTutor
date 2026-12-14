/**
 * Dev-only: loads .devdata/collection.json (real MTGA collection exported by the
 * vite devdata plugin) into the app, once per new export. Never bundled in production.
 */
import { applyPcSyncData } from '../services/collectionStorage';

const STAMP_KEY = 'mtgatutor_devdata_stamp_v1';

export async function loadDevCollection(): Promise<void> {
  try {
    const res = await fetch('/.devdata/collection.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const stamp = `${data?.lastUpdated}|${data?.totalCards}`;
    if (!data?.cards || localStorage.getItem(STAMP_KEY) === stamp) return;
    applyPcSyncData(data);
    localStorage.setItem(STAMP_KEY, stamp);
    console.info(`[devdata] collection loaded: ${data.totalUniqueCards} unique cards`);
  } catch {
    // no export available: keep whatever the browser already has
  }
}
