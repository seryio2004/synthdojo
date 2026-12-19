import { useCallback, useRef } from 'react';

/**
 * Callback ref that handles the mouse wheel on an element with a non-passive listener.
 * React registers `onWheel` as passive, so `preventDefault()` there cannot stop the page from scrolling
 * while a knob is turned with the wheel.
 */
export function useWheel<T extends HTMLElement>(handler: (event: WheelEvent) => void) {
  const live = useRef(handler);
  live.current = handler;
  const detach = useRef<(() => void) | null>(null);
  return useCallback((node: T | null) => {
    detach.current?.();
    detach.current = null;
    if (!node) return;
    const listener = (event: WheelEvent) => live.current(event);
    node.addEventListener('wheel', listener, { passive: false });
    detach.current = () => node.removeEventListener('wheel', listener);
  }, []);
}
