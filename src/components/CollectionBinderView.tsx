import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';
import type { Card } from '../types';
import type { LocalCardEntry } from '../services/scryfallCardFilter';
import { getCachedCardImage, cachedMetaToCard, normalizeCardImageKey } from '../services/scryfallImageCache';
import { getOfflineImageUrl } from '../services/offlineDb';
import { CardImage } from './CardImage';

interface CollectionBinderViewProps {
  entries: LocalCardEntry[];
  imgCacheTick: number;
  onInspectCard: (card: Card) => void;
}

const FLIP_DURATION_MS = 560;

export const CollectionBinderView: React.FC<CollectionBinderViewProps> = ({
  entries,
  imgCacheTick,
  onInspectCard,
}) => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [flipDir, setFlipDir] = useState<'next' | 'prev' | null>(null);
  const [flipAngle, setFlipAngle] = useState<0 | 180>(0);
  const [dragX, setDragX] = useState(0);
  const swipeRef = useRef<{ x: number; y: number; active: boolean; lockedAxis: 'x' | 'y' | null }>({
    x: 0,
    y: 0,
    active: false,
    lockedAxis: null,
  });

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const cardsPerPage = 9; // 3x3 pockets per binder sheet
  const cardsPerSpread = isDesktop ? 18 : 9;
  const totalSpreads = Math.max(1, Math.ceil(entries.length / cardsPerSpread));
  const safeSpread = Math.min(spreadIndex, totalSpreads - 1);

  const turnPage = useCallback(
    (dir: 'next' | 'prev') => {
      if (flipDir !== null) return;
      if (dir === 'next' && safeSpread >= totalSpreads - 1) return;
      if (dir === 'prev' && safeSpread <= 0) return;

      setFlipDir(dir);
      setFlipAngle(0);

      // Trigger CSS 3D transition on next animation frame
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlipAngle(180);
        });
      });

      setTimeout(() => {
        setSpreadIndex((s) =>
          dir === 'next' ? Math.min(totalSpreads - 1, s + 1) : Math.max(0, s - 1)
        );
        setFlipDir(null);
        setFlipAngle(0);
      }, FLIP_DURATION_MS);
    },
    [flipDir, safeSpread, totalSpreads]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') turnPage('next');
      if (e.key === 'ArrowLeft') turnPage('prev');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [turnPage]);

  const getSpreadSlices = (idx: number) => {
    const start = idx * cardsPerSpread;
    return {
      left: entries.slice(start, start + cardsPerPage),
      right: isDesktop ? entries.slice(start + cardsPerPage, start + cardsPerSpread) : [],
    };
  };

  const current = getSpreadSlices(safeSpread);
  const next = getSpreadSlices(Math.min(totalSpreads - 1, safeSpread + 1));
  const prev = getSpreadSlices(Math.max(0, safeSpread - 1));

  // Pre-warm offline IndexedDB blob URLs & browser image decode for adjacent spreads
  useEffect(() => {
    let cancelled = false;
    const adjacentIndices = [safeSpread - 1, safeSpread + 1, safeSpread + 2].filter(
      (idx) => idx >= 0 && idx < totalSpreads && idx !== safeSpread
    );
    const toPreload: LocalCardEntry[] = [];
    for (const idx of adjacentIndices) {
      const start = idx * cardsPerSpread;
      toPreload.push(...entries.slice(start, start + cardsPerSpread));
    }

    (async () => {
      for (const item of toPreload) {
        if (cancelled) return;
        const frontName = item.name.split(' // ')[0].trim();
        const nk = normalizeCardImageKey(frontName);
        const keys: string[] = [];
        if (item.grpId) {
          keys.push(`arena:${item.grpId}|normal`, `arena:${item.grpId}|small`);
        }
        if (nk) {
          keys.push(`${nk}|normal`, `${nk}|small`);
        }
        const blobUrl = await getOfflineImageUrl(keys);
        const urlToWarm =
          blobUrl ||
          getCachedCardImage(item.name, item.grpId, 'normal', Boolean(item.grpId)) ||
          getCachedCardImage(item.name, item.grpId, 'normal', false);
        if (urlToWarm && typeof Image !== 'undefined') {
          const img = new Image();
          img.src = urlToWarm;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [safeSpread, totalSpreads, cardsPerSpread, entries, imgCacheTick]);

  const renderPocket = (item: LocalCardEntry | undefined, idx: number) => {
    if (!item) {
      return (
        <div
          key={`empty-${idx}`}
          className="aspect-[488/680] rounded-lg border border-dashed border-white/[0.07] bg-zinc-950/40 flex items-center justify-center"
        >
          <span className="text-[11px] text-zinc-700 font-medium">Vazio</span>
        </div>
      );
    }

    const cachedUrl =
      getCachedCardImage(item.name, item.grpId, 'normal', Boolean(item.grpId)) ??
      getCachedCardImage(item.name, item.grpId, 'normal', false);

    return (
      <div
        key={`${item.key}-${imgCacheTick}`}
        onClick={() => {
          if (flipDir) return;
          if (item.meta) {
            onInspectCard(cachedMetaToCard(item.meta, item.name));
          } else {
            onInspectCard({
              id: item.name,
              arena_id: item.grpId ? Number(item.grpId) : undefined,
              name: item.name,
              cmc: 0,
              type_line: '',
              colors: [],
              color_identity: [],
              rarity: 'common',
              set: '',
              collector_number: '',
            });
          }
        }}
        className="group relative aspect-[488/680] rounded-lg overflow-hidden bg-zinc-950 border border-white/[0.14] shadow-[inset_0_0_12px_rgba(255,255,255,0.06)] hover:border-accent-400/70 hover:scale-[1.03] transition-all cursor-pointer"
        title={item.name}
      >
        <CardImage
          src={cachedUrl}
          card={!cachedUrl && item.grpId ? ({ arena_id: Number(item.grpId), name: item.name } as any) : undefined}
          cardName={item.name}
          alt={item.name}
          deferNameLookup={Boolean(cachedUrl)}
          className="w-full h-full object-cover"
        />
        {/* Sleeve plastic glare overlay */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.04] to-white/[0.12] opacity-80 group-hover:opacity-100 transition-opacity" />
        <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 border border-white/20 text-[11px] font-bold text-white shadow">
          {item.qty}x
        </div>
      </div>
    );
  };

  const renderSheet = (sheetCards: LocalCardEntry[], pageNumber: number, side: 'left' | 'right' | 'single') => (
    <div
      className={`w-full h-full bg-[#161821] border border-white/[0.09] p-3 sm:p-4 shadow-[0_10px_28px_rgba(0,0,0,0.65)] relative ${
        side === 'left'
          ? 'rounded-l-2xl rounded-r-md'
          : side === 'right'
          ? 'rounded-r-2xl rounded-l-md'
          : 'rounded-2xl'
      }`}
    >
      {/* Subtle spine shadow gradient */}
      {side !== 'single' && (
        <div
          className={`pointer-events-none absolute inset-y-0 w-6 z-10 ${
            side === 'left'
              ? 'right-0 bg-gradient-to-l from-black/45 to-transparent'
              : 'left-0 bg-gradient-to-r from-black/45 to-transparent'
          }`}
        />
      )}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {Array.from({ length: 9 }).map((_, idx) => renderPocket(sheetCards[idx], idx))}
      </div>
      <div className="mt-2.5 text-center text-[11px] text-zinc-500 font-medium">
        Página {pageNumber}
      </div>
    </div>
  );

  // Determine static base pages underneath the turning leaf
  const baseLeftCards = flipDir === 'prev' ? prev.left : current.left;
  const baseLeftPageNum =
    flipDir === 'prev'
      ? isDesktop
        ? (safeSpread - 1) * 2 + 1
        : safeSpread
      : isDesktop
      ? safeSpread * 2 + 1
      : safeSpread + 1;

  const baseRightCards = flipDir === 'next' ? next.right : current.right;
  const baseRightPageNum =
    flipDir === 'next' ? (safeSpread + 1) * 2 + 2 : safeSpread * 2 + 2;

  return (
    <div className="space-y-4">
      {/* Binder Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-white/[0.06] rounded-xl px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <BookOpen className="w-4 h-4 text-accent-400" />
          <span>
            Folha <strong className="text-white">{safeSpread + 1}</strong> de{' '}
            <strong className="text-white">{totalSpreads}</strong> ({entries.length} cartas)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safeSpread <= 0 || flipDir !== null}
            onClick={() => turnPage('prev')}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 disabled:opacity-35 flex items-center gap-1 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Folha Anterior</span>
          </button>
          <button
            type="button"
            disabled={safeSpread >= totalSpreads - 1 || flipDir !== null}
            onClick={() => turnPage('next')}
            className="px-3 py-1.5 rounded-lg bg-accent-600/20 hover:bg-accent-600/30 border border-accent-500/40 text-xs font-semibold text-accent-200 disabled:opacity-35 flex items-center gap-1 transition-colors"
          >
            <span>Próxima Folha</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Physical 3D Book/Binder Spread */}
      <div
        className="bg-canvas border-2 border-zinc-800/90 rounded-3xl p-3 sm:p-5 shadow-2xl overflow-x-clip touch-pan-y"
        onTouchStart={(e) => {
          if (flipDir !== null || e.touches.length !== 1) return;
          const t = e.touches[0];
          swipeRef.current = { x: t.clientX, y: t.clientY, active: true, lockedAxis: null };
        }}
        onTouchMove={(e) => {
          const s = swipeRef.current;
          if (!s.active || flipDir !== null || e.touches.length !== 1) return;
          const t = e.touches[0];
          const dx = t.clientX - s.x;
          const dy = t.clientY - s.y;
          if (!s.lockedAxis) {
            if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
            s.lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
          }
          if (s.lockedAxis === 'x') {
            if ((dx < 0 && safeSpread < totalSpreads - 1) || (dx > 0 && safeSpread > 0)) {
              setDragX(Math.max(-140, Math.min(140, dx)));
            }
          }
        }}
        onTouchEnd={() => {
          const s = swipeRef.current;
          if (!s.active) return;
          const finalDx = dragX;
          s.active = false;
          s.lockedAxis = null;
          setDragX(0);
          if (Math.abs(finalDx) >= 45 && flipDir === null) {
            turnPage(finalDx < 0 ? 'next' : 'prev');
          }
        }}
        onTouchCancel={() => {
          swipeRef.current.active = false;
          swipeRef.current.lockedAxis = null;
          setDragX(0);
        }}
      >
        {isDesktop ? (
          <div
            className="relative flex items-stretch"
            style={{ perspective: '2200px', transformStyle: 'preserve-3d' }}
          >
            {/* Left Static Base Sheet */}
            <div className="flex-1 min-w-0">
              {renderSheet(baseLeftCards, baseLeftPageNum, 'left')}
            </div>

            {/* Center Metallic 3-Ring Spine */}
            <div
              className="w-7 shrink-0 flex flex-col items-center justify-evenly py-10 bg-gradient-to-r from-black/70 via-zinc-900 to-black/70 border-y border-white/[0.06] z-40 relative"
              style={{ transform: 'translateZ(30px)' }}
            >
              {[0, 1, 2].map((ring) => (
                <div
                  key={ring}
                  className="w-7 h-3 rounded-full bg-gradient-to-b from-zinc-300 via-zinc-500 to-zinc-700 border border-zinc-200/40 shadow-md"
                />
              ))}
            </div>

            {/* Right Static Base Sheet */}
            <div className="flex-1 min-w-0">
              {renderSheet(baseRightCards, baseRightPageNum, 'right')}
            </div>

            {/* Turning Leaf Overlay (hinged at exact center of the 3-ring spine) */}
            {flipDir === 'next' && (
              <div
                className="absolute top-0 bottom-0 right-0 z-20 pointer-events-none"
                style={{
                  width: 'calc(50% - 14px)',
                  transformOrigin: '-14px center',
                  transformStyle: 'preserve-3d',
                  transform: `rotateY(-${flipAngle}deg)`,
                  transition: `transform ${FLIP_DURATION_MS}ms cubic-bezier(0.645, 0.045, 0.355, 1)`,
                }}
              >
                {/* Front of turning leaf (current right page) */}
                <div
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  {renderSheet(current.right, safeSpread * 2 + 2, 'right')}
                  <div
                    className="pointer-events-none absolute inset-0 rounded-r-2xl bg-black transition-opacity duration-500"
                    style={{ opacity: flipAngle === 180 ? 0.35 : 0 }}
                  />
                </div>
                {/* Back of turning leaf (next left page) */}
                <div
                  className="absolute inset-0"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  {renderSheet(next.left, (safeSpread + 1) * 2 + 1, 'left')}
                </div>
              </div>
            )}

            {flipDir === 'prev' && (
              <div
                className="absolute top-0 bottom-0 left-0 z-20 pointer-events-none"
                style={{
                  width: 'calc(50% - 14px)',
                  transformOrigin: 'calc(100% + 14px) center',
                  transformStyle: 'preserve-3d',
                  transform: `rotateY(${flipAngle}deg)`,
                  transition: `transform ${FLIP_DURATION_MS}ms cubic-bezier(0.645, 0.045, 0.355, 1)`,
                }}
              >
                {/* Front of turning leaf (current left page) */}
                <div
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  {renderSheet(current.left, safeSpread * 2 + 1, 'left')}
                  <div
                    className="pointer-events-none absolute inset-0 rounded-l-2xl bg-black transition-opacity duration-500"
                    style={{ opacity: flipAngle === 180 ? 0.35 : 0 }}
                  />
                </div>
                {/* Back of turning leaf (prev right page) */}
                <div
                  className="absolute inset-0"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  {renderSheet(prev.right, (safeSpread - 1) * 2 + 2, 'right')}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Mobile Single-Page 3D Page Turn */
          <div
            className="relative"
            style={{
              perspective: '1400px',
              transformStyle: 'preserve-3d',
              transform: dragX !== 0 && !flipDir ? `translateX(${dragX * 0.25}px) rotateY(${dragX * 0.12}deg)` : undefined,
              transition: dragX === 0 && !flipDir ? 'transform 180ms ease-out' : undefined,
            }}
          >
            <div>
              {renderSheet(
                flipDir === 'next' ? next.left : flipDir === 'prev' ? prev.left : current.left,
                flipDir === 'next'
                  ? safeSpread + 2
                  : flipDir === 'prev'
                  ? safeSpread
                  : safeSpread + 1,
                'single'
              )}
            </div>

            {flipDir && (
              <div
                className="absolute inset-0 z-20 pointer-events-none"
                style={{
                  transformOrigin: flipDir === 'next' ? 'left center' : 'right center',
                  transformStyle: 'preserve-3d',
                  transform:
                    flipDir === 'next'
                      ? `rotateY(-${flipAngle}deg)`
                      : `rotateY(${flipAngle}deg)`,
                  transition: `transform ${FLIP_DURATION_MS}ms cubic-bezier(0.645, 0.045, 0.355, 1)`,
                }}
              >
                <div
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                >
                  {renderSheet(current.left, safeSpread + 1, 'single')}
                  <div
                    className="pointer-events-none absolute inset-0 rounded-2xl bg-black transition-opacity duration-500"
                    style={{ opacity: flipAngle === 180 ? 0.45 : 0 }}
                  />
                </div>
                <div
                  className="absolute inset-0 rounded-2xl bg-[#101219] border border-white/[0.08] shadow-2xl flex items-center justify-center"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  <div className="w-12 h-12 rounded-full border border-accent-500/20 bg-accent-500/5 flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-accent-400/40" />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
