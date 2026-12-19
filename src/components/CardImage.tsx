import React from 'react';
import type { Card } from '../types';
import { getCachedCardImage, normalizeCardImageKey } from '../services/scryfallImageCache';
import {
  cacheImageUrlOffline,
  getOfflineCardByArenaId,
  getOfflineCardByName,
  getOfflineImageSyncUrl,
  getOfflineImageUrl,
} from '../services/offlineDb';
import { showCardHoverPreview, hideCardHoverPreview } from './CardHoverPreview';
import { peekCdnImageUrl, resolveCdnImageUrl, scryfallCdnUrlFromId, useCdnImageUrl } from '../services/scryfallImageResolver';

interface CardImageProps {
  card?: Card;
  src?: string;
  alt: string;
  cardName?: string;
  scryfallId?: string;
  version?: 'small' | 'normal' | 'large' | 'art_crop';
  className?: string;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
  fallback?: React.ReactNode;
  deferNameLookup?: boolean;
  enableHoverPreview?: boolean;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildImageCandidates({
  card,
  src,
  alt,
  cardName,
  scryfallId,
  version = 'normal',
  deferNameLookup = false,
}: Pick<CardImageProps, 'card' | 'src' | 'alt' | 'cardName' | 'scryfallId' | 'version' | 'deferNameLookup'>): string[] {
  const candidates: string[] = [];
  const add = (url?: string) => {
    if (url && !candidates.includes(url)) {
      candidates.push(url);
    }
  };

  const scryVer = version === 'art_crop' ? 'art_crop' : version === 'large' ? 'large' : 'normal';
  const rawName = (card?.name || cardName || alt || '').trim();
  const frontName = rawName.split(' // ')[0].trim();

  // 1. Check batched CDN cache first (cards.scryfall.io, zero rate limit).
  // When arena_id is known, require exact printing match first so a generic card name never shadows the specific edition.
  const hasArenaId = Boolean(card?.arena_id && Number(card.arena_id) > 0);
  const cachedCdnUrl = getCachedCardImage(frontName, card?.arena_id, scryVer, hasArenaId);
  add(cachedCdnUrl);

  add(src);

  if (card) {
    if (version === 'art_crop') {
      add(card.image_uris?.art_crop);
      add(card.card_faces?.[0]?.image_uris?.art_crop);
      add(card.image_uris?.normal);
      add(card.card_faces?.[0]?.image_uris?.normal);
    } else {
      add(card.image_uris?.[version]);
      add(card.image_uris?.normal);
      add(card.image_uris?.large);
      add(card.image_uris?.small);
      add(card.card_faces?.[0]?.image_uris?.[version]);
      add(card.card_faces?.[0]?.image_uris?.normal);
    }
  }

  const resolvedId = scryfallId || (card?.id && UUID_REGEX.test(card.id) ? card.id : undefined);

  if (resolvedId && UUID_REGEX.test(resolvedId)) {
    add(scryfallCdnUrlFromId(resolvedId, scryVer));
  }

  // Fallback to exact MTGA printing by arena_id when CDN URLs are not yet on the card object
  if (card?.arena_id && Number(card.arena_id) > 0) {
    add(`https://api.scryfall.com/cards/arena/${card.arena_id}?format=image&version=${scryVer}`);
  }

  if (card?.set && card?.collector_number && card.set.toUpperCase() !== 'MTGA') {
    add(`https://api.scryfall.com/cards/${encodeURIComponent(card.set.toLowerCase())}/${encodeURIComponent(card.collector_number)}?format=image&version=${scryVer}`);
  }

  if (!deferNameLookup && frontName && frontName.toLowerCase() !== 'unknown card') {
    if (hasArenaId) {
      add(getCachedCardImage(frontName, undefined, scryVer));
    }
    const cleanName = frontName.replace(/^A-/i, '').trim();
    const aSpaceName = /^a-/i.test(frontName) ? frontName.replace(/^A-/i, 'A ').trim() : '';
    if (cleanName) {
      add(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(cleanName)}&format=image&version=${scryVer}`);
      if (aSpaceName) {
        add(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(aSpaceName)}&format=image&version=${scryVer}`);
      }
      add(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(cleanName)}&format=image&version=${scryVer}`);
      if (scryVer !== 'normal') {
        add(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(cleanName)}&format=image&version=normal`);
      }
    }
  }

  return candidates;
}

export const CardImage: React.FC<CardImageProps> = ({
  card,
  src,
  alt,
  cardName,
  scryfallId,
  version = 'normal',
  className = 'w-full h-full object-cover',
  loading = 'lazy',
  draggable,
  fallback,
  deferNameLookup = false,
  enableHoverPreview,
}) => {
  const shouldPreview = enableHoverPreview ?? version !== 'art_crop';
  const touchTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const touchPreviewShownRef = React.useRef(false);
  const rawName = (card?.name || cardName || alt || '').trim();
  const frontName = rawName.split(' // ')[0].trim();
  const imgVer = version === 'art_crop' ? 'art_crop' : version === 'large' ? 'large' : version === 'small' ? 'small' : 'normal';
  const offlineKeys = React.useMemo(() => {
    const keys: string[] = [];
    if (card?.arena_id && Number(card.arena_id) > 0) {
      keys.push(`arena:${card.arena_id}|${imgVer}`);
      if (imgVer !== 'art_crop') {
        if (imgVer !== 'small') keys.push(`arena:${card.arena_id}|small`);
        if (imgVer !== 'normal') keys.push(`arena:${card.arena_id}|normal`);
      }
    }
    const nk = normalizeCardImageKey(frontName);
    if (nk) {
      keys.push(`${nk}|${imgVer}`);
      if (imgVer !== 'art_crop') {
        if (imgVer !== 'small') keys.push(`${nk}|small`);
        if (imgVer !== 'normal') keys.push(`${nk}|normal`);
      }
    }
    return keys;
  }, [card?.arena_id, frontName, imgVer]);

  const [offlineBlobUrl, setOfflineBlobUrl] = React.useState<string | null>(() => {
    for (const k of offlineKeys) {
      const syncUrl = getOfflineImageSyncUrl(k);
      if (syncUrl) return syncUrl;
    }
    return null;
  });
  const [offlineChecked, setOfflineChecked] = React.useState<boolean>(() => {
    if (offlineKeys.length === 0) return true;
    return offlineKeys.some((k) => Boolean(getOfflineImageSyncUrl(k)));
  });

  const candidates = React.useMemo(
    () => buildImageCandidates({ card, src, alt, cardName, scryfallId, version, deferNameLookup }),
    [card, src, alt, cardName, scryfallId, version, deferNameLookup]
  );

  const [attemptIdx, setAttemptIdx] = React.useState(0);
  const [offlineCardMeta, setOfflineCardMeta] = React.useState<Card | null>(card || null);

  // Reset attempt index when candidate list changes
  const candidatesKey = candidates.join('|');
  React.useEffect(() => {
    setAttemptIdx(0);
  }, [candidatesKey]);

  React.useEffect(() => {
    let cancelled = false;
    let syncMatch: string | null = null;
    for (const k of offlineKeys) {
      const s = getOfflineImageSyncUrl(k);
      if (s) {
        syncMatch = s;
        break;
      }
    }
    setOfflineBlobUrl(syncMatch);
    if (syncMatch || offlineKeys.length === 0) {
      setOfflineChecked(true);
      return;
    }
    setOfflineChecked(false);
    getOfflineImageUrl(offlineKeys)
      .then((url) => {
        if (!cancelled && url) setOfflineBlobUrl(url);
      })
      .finally(() => {
        if (!cancelled) setOfflineChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [offlineKeys]);

  React.useEffect(() => {
    return () => {
      if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    };
  }, []);

  // URLs da API (?format=image) nunca vão direto pro <img>: são convertidas em lote
  // para cards.scryfall.io pelo scryfallImageResolver, que respeita os limites da API.
  const [, forceRender] = React.useReducer((x: number) => x + 1, 0);
  const rawCandidate = offlineChecked && !offlineBlobUrl ? candidates[attemptIdx] : undefined;
  const peeked = rawCandidate ? peekCdnImageUrl(rawCandidate) : undefined;
  const resolving = Boolean(rawCandidate) && peeked === undefined;

  React.useEffect(() => {
    if (!rawCandidate) return;
    const now = peekCdnImageUrl(rawCandidate);
    if (now === null) {
      setAttemptIdx((prev) => prev + 1);
      return;
    }
    if (now !== undefined) return;
    let cancelled = false;
    resolveCdnImageUrl(rawCandidate).then((url) => {
      if (cancelled) return;
      if (url) forceRender();
      else setAttemptIdx((prev) => prev + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [rawCandidate]);

  const currentSrc = offlineBlobUrl || peeked || undefined;

  React.useEffect(() => {
    if (currentSrc || offlineCardMeta?.oracle_text) return;
    let cancelled = false;
    (async () => {
      const found =
        (card?.arena_id ? await getOfflineCardByArenaId(Number(card.arena_id)) : null) ||
        (frontName ? await getOfflineCardByName(frontName) : null);
      if (!cancelled && found) setOfflineCardMeta(found);
    })();
    return () => {
      cancelled = true;
    };
  }, [currentSrc, offlineCardMeta?.oracle_text, card?.arena_id, frontName]);

  if (!currentSrc) {
    if (!offlineChecked || resolving) {
      return <div className={`${className} bg-zinc-900/70 animate-pulse`} />;
    }
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    const meta = offlineCardMeta || card;
    if (meta && (meta.type_line || meta.oracle_text)) {
      return (
        <div className={`${className} flex flex-col justify-between p-2.5 bg-zinc-900 border border-white/10 text-left overflow-hidden`}>
          <div>
            <div className="flex items-start justify-between gap-1 mb-1">
              <span className="text-[11px] font-bold text-zinc-100 leading-tight line-clamp-2">{meta.name}</span>
              {meta.mana_cost && (
                <span className="text-[11px] font-mono text-accent-300 shrink-0">{meta.mana_cost}</span>
              )}
            </div>
            {meta.type_line && (
              <div className="text-[11px] text-zinc-400 border-b border-white/10 pb-1 mb-1 truncate">
                {meta.type_line}
              </div>
            )}
            {meta.oracle_text && (
              <p className="text-[11px] text-zinc-300 leading-snug line-clamp-6 whitespace-pre-line">
                {meta.oracle_text}
              </p>
            )}
          </div>
          {(meta.power !== undefined || meta.loyalty !== undefined) && (
            <div className="text-right text-[11px] font-bold text-zinc-200 mt-1">
              {meta.power !== undefined ? `${meta.power}/${meta.toughness}` : `Lealdade ${meta.loyalty}`}
            </div>
          )}
        </div>
      );
    }
    return (
      <div className={`${className} flex items-center justify-center p-2 text-center bg-zinc-900 text-[11px] font-medium text-zinc-400`}>
        {cardName || card?.name || alt}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      draggable={draggable}
      className={shouldPreview ? `${className} select-none [-webkit-touch-callout:none]` : className}
      onLoad={() => {
        if (offlineBlobUrl && currentSrc === offlineBlobUrl) return;
        const primaryKey = offlineKeys[0];
        if (primaryKey && currentSrc && !currentSrc.startsWith('blob:')) {
          cacheImageUrlOffline(primaryKey, currentSrc).catch(() => {});
        }
      }}
      onError={() => {
        if (offlineBlobUrl && currentSrc === offlineBlobUrl) {
          setOfflineBlobUrl(null);
        } else {
          setAttemptIdx(prev => prev + 1);
        }
      }}
      onClick={
        shouldPreview
          ? (e) => {
              if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
              if (touchPreviewShownRef.current) {
                e.preventDefault();
                e.stopPropagation();
                touchPreviewShownRef.current = false;
              }
              hideCardHoverPreview();
            }
          : undefined
      }
      onContextMenu={
        shouldPreview
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
            }
          : undefined
      }
      onPointerEnter={
        shouldPreview
          ? (e) => {
              if (e.pointerType !== 'mouse') return;
              showCardHoverPreview({ src: currentSrc, alt, x: e.clientX, y: e.clientY });
            }
          : undefined
      }
      onPointerMove={
        shouldPreview
          ? (e) => {
              if (e.pointerType !== 'mouse') return;
              showCardHoverPreview({ src: currentSrc, alt, x: e.clientX, y: e.clientY });
            }
          : undefined
      }
      onPointerLeave={
        shouldPreview
          ? (e) => {
              if (e.pointerType !== 'mouse') return;
              hideCardHoverPreview();
            }
          : undefined
      }
      onTouchStart={
        shouldPreview
          ? (e) => {
              const t = e.touches[0];
              if (!t) return;
              touchPreviewShownRef.current = false;
              touchStartRef.current = { x: t.clientX, y: t.clientY };
              if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
              const x = t.clientX;
              const y = t.clientY;
              touchTimerRef.current = setTimeout(() => {
                touchPreviewShownRef.current = true;
                showCardHoverPreview({ src: currentSrc, alt, x, y, isTouch: true });
              }, 320);
            }
          : undefined
      }
      onTouchEnd={
        shouldPreview
          ? () => {
              if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
              touchStartRef.current = null;
              hideCardHoverPreview();
              setTimeout(() => {
                touchPreviewShownRef.current = false;
              }, 80);
            }
          : undefined
      }
      onTouchCancel={
        shouldPreview
          ? () => {
              if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
              touchStartRef.current = null;
              touchPreviewShownRef.current = false;
              hideCardHoverPreview();
            }
          : undefined
      }
      onTouchMove={
        shouldPreview
          ? (e) => {
              const t = e.touches[0];
              const start = touchStartRef.current;
              if (!t || !start) return;
              const dist = Math.hypot(t.clientX - start.x, t.clientY - start.y);
              if (dist > 12) {
                if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
                if (touchPreviewShownRef.current) {
                  hideCardHoverPreview();
                }
              }
            }
          : undefined
      }
    />
  );
};

/**
 * <img> simples que aceita URLs da API da Scryfall (?format=image) e as troca
 * pela URL do CDN antes de renderizar. Não renderiza nada enquanto resolve.
 */
export const CdnImg: React.FC<React.ImgHTMLAttributes<HTMLImageElement> & { src?: string }> = ({ src, ...rest }) => {
  const url = useCdnImageUrl(src);
  if (!url) return null;
  return <img src={url} {...rest} />;
};
