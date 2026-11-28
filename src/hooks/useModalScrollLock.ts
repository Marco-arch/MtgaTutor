import React from 'react';

let activeModalLocks = 0;
let prevHtmlOverflow = '';
let prevBodyOverflow = '';
let prevBodyOverscroll = '';

/**
 * Prevents background page scrolling and touch-through on mobile while a modal/drawer is open.
 * Uses a reference counter so stacked modals unlock cleanly only when the last modal closes.
 */
export function useModalScrollLock(isOpen: boolean): void {
  React.useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    if (activeModalLocks === 0) {
      const html = document.documentElement;
      const body = document.body;
      prevHtmlOverflow = html.style.overflow;
      prevBodyOverflow = body.style.overflow;
      prevBodyOverscroll = body.style.overscrollBehavior;
      html.style.overflow = 'hidden';
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
    }
    activeModalLocks += 1;

    return () => {
      activeModalLocks = Math.max(0, activeModalLocks - 1);
      if (activeModalLocks === 0 && typeof document !== 'undefined') {
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overflow = prevBodyOverflow;
        document.body.style.overscrollBehavior = prevBodyOverscroll;
      }
    };
  }, [isOpen]);
}
