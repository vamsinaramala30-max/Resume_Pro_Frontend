import { useEffect, useState } from 'react';

/**
 * Detects whether the active primary pointer is coarse (touchscreen) or touch-only.
 * Used to make drag-and-drop optional on touch devices while always offering Move Up / Move Down buttons.
 */
export function isCoarsePointerDevice() {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const noHover = window.matchMedia('(hover: none)').matches;
    if (coarse || noHover) return true;
  }
  return false;
}

export function useTouchDevice() {
  const [isTouch, setIsTouch] = useState(isCoarsePointerDevice);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(pointer: coarse)');
    const update = () => setIsTouch(isCoarsePointerDevice());
    update();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener?.(update);
    return () => mq.removeListener?.(update);
  }, []);

  return isTouch;
}
