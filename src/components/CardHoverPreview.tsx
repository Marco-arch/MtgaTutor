import React, { useEffect, useState } from 'react';

interface HoverPayload {
  src: string;
  alt: string;
  x: number;
  y: number;
  isTouch?: boolean;
}

export function showCardHoverPreview(payload: HoverPayload) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('mtga:cardHover', { detail: payload }));
}

export function hideCardHoverPreview() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('mtga:cardHover', { detail: null }));
}

export const CardHoverPreviewOverlay: React.FC = () => {
  const [preview, setPreview] = useState<HoverPayload | null>(null);

  useEffect(() => {
    const onHover = (e: Event) => {
      const detail = (e as CustomEvent<HoverPayload | null>).detail;
      setPreview(detail);
    };
    window.addEventListener('mtga:cardHover', onHover);
    return () => window.removeEventListener('mtga:cardHover', onHover);
  }, []);

  useEffect(() => {
    if (!preview?.isTouch) return;
    const hide = () => setPreview(null);
    window.addEventListener('touchend', hide, true);
    window.addEventListener('touchcancel', hide, true);
    window.addEventListener('scroll', hide, true);
    return () => {
      window.removeEventListener('touchend', hide, true);
      window.removeEventListener('touchcancel', hide, true);
      window.removeEventListener('scroll', hide, true);
    };
  }, [preview?.isTouch]);

  if (!preview || !preview.src) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardW = preview.isTouch ? 240 : 270;
  const cardH = Math.round(cardW * (680 / 488));

  let left = preview.x + 22;
  if (left + cardW > vw - 16) {
    left = preview.x - cardW - 22;
  }
  if (left < 16) {
    left = Math.max(16, Math.round((vw - cardW) / 2));
  }

  let top = preview.y - Math.round(cardH / 2);
  if (top + cardH > vh - 16) {
    top = vh - cardH - 16;
  }
  if (top < 16) {
    top = 16;
  }

  return (
    <div
      className="fixed z-[90] pointer-events-none transition-opacity duration-150"
      style={{ left, top, width: cardW }}
    >
      <div className="rounded-2xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)] ring-1 ring-white/20 bg-zinc-950">
        <img
          src={preview.src}
          alt={preview.alt}
          className="w-full aspect-[488/680] object-cover block"
        />
      </div>
    </div>
  );
};
