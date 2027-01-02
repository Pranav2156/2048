import { useEffect, useRef, RefObject } from 'react';
import { flushSync } from 'react-dom';
import { Direction } from '../types';
import { sound } from '../utils/sound';

interface TouchGestureOptions {
  targetRef: RefObject<HTMLDivElement | null>;
  onSwipe: (direction: Direction) => void;
  enabled?: boolean;
  moveThreshold?: number;
  endThreshold?: number;
}

export function useTouchGesture({
  targetRef,
  onSwipe,
  enabled = true,
  moveThreshold = 26,
  endThreshold = 10,
}: TouchGestureOptions) {
  const onSwipeRef = useRef(onSwipe);
  const enabledRef = useRef(enabled);
  const moveThresholdRef = useRef(moveThreshold);
  const endThresholdRef = useRef(endThreshold);

  onSwipeRef.current = onSwipe;
  enabledRef.current = enabled;
  moveThresholdRef.current = moveThreshold;
  endThresholdRef.current = endThreshold;

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;

    let touchStart: { id: number; x: number; y: number } | null = null;
    let mouseStart: { x: number; y: number } | null = null;
    let lastTouchTime = 0;
    let pendingRaf: number | null = null;

    const dispatchSwipe = (dx: number, dy: number) => {
      const dir: Direction =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'RIGHT'
            : 'LEFT'
          : dy > 0
          ? 'DOWN'
          : 'UP';

      if (pendingRaf !== null) {
        window.cancelAnimationFrame(pendingRaf);
      }
      pendingRaf = window.requestAnimationFrame(() => {
        pendingRaf = null;
        flushSync(() => {
          onSwipeRef.current(dir);
        });
      });
    };

    const handleTouchStart = (e: TouchEvent) => {
      lastTouchTime = performance.now();
      if (!enabledRef.current) return;
      if (e.touches.length !== 1) {
        touchStart = null;
        return;
      }

      const t = e.touches[0];
      touchStart = { id: t.identifier, x: t.clientX, y: t.clientY };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!enabledRef.current || !touchStart) return;

      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (t.identifier === touchStart.id) {
          const dx = t.clientX - touchStart.x;
          const dy = t.clientY - touchStart.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) >= moveThresholdRef.current) {
            touchStart = null;
            dispatchSwipe(dx, dy);
          }
          break;
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      lastTouchTime = performance.now();
      sound.unlock();

      if (!enabledRef.current || !touchStart) {
        touchStart = null;
        return;
      }

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchStart.id) {
          const dx = t.clientX - touchStart.x;
          const dy = t.clientY - touchStart.y;
          touchStart = null;

          if (Math.max(Math.abs(dx), Math.abs(dy)) >= endThresholdRef.current) {
            dispatchSwipe(dx, dy);
          }
          break;
        }
      }
    };

    const handleTouchCancel = () => {
      touchStart = null;
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (performance.now() - lastTouchTime < 800) return;
      if (!enabledRef.current || e.button !== 0) return;
      mouseStart = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!enabledRef.current || !mouseStart) return;
      if (e.buttons !== 1) {
        mouseStart = null;
        return;
      }

      const dx = e.clientX - mouseStart.x;
      const dy = e.clientY - mouseStart.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= moveThresholdRef.current) {
        mouseStart = null;
        dispatchSwipe(dx, dy);
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (performance.now() - lastTouchTime < 800) {
        mouseStart = null;
        return;
      }
      sound.unlock();
      if (!enabledRef.current || !mouseStart) {
        mouseStart = null;
        return;
      }
      const dx = e.clientX - mouseStart.x;
      const dy = e.clientY - mouseStart.y;
      mouseStart = null;

      if (Math.max(Math.abs(dx), Math.abs(dy)) >= endThresholdRef.current) {
        dispatchSwipe(dx, dy);
      }
    };

    // Passive touch listeners let the mobile compositor animate without blocking on main-thread JS
    // (CSS touch-action: none + overscroll-behavior: none prevent scrolling/zooming natively).
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: true });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    el.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      if (pendingRaf !== null) {
        window.cancelAnimationFrame(pendingRaf);
      }
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchCancel);
      el.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [targetRef]);
}
