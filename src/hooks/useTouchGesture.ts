import { useEffect, useRef, RefObject } from 'react';
import { flushSync } from 'react-dom';
import { Direction } from '../types';
import { sound } from '../utils/sound';

interface TouchGestureOptions {
  targetRef: RefObject<HTMLDivElement | null>;
  onSwipe: (direction: Direction) => void;
  enabled?: boolean;
  threshold?: number;
}

export function useTouchGesture({
  targetRef,
  onSwipe,
  enabled = true,
  threshold = 15,
}: TouchGestureOptions) {
  const onSwipeRef = useRef(onSwipe);
  const enabledRef = useRef(enabled);
  const thresholdRef = useRef(threshold);

  onSwipeRef.current = onSwipe;
  enabledRef.current = enabled;
  thresholdRef.current = threshold;

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;

    let touchStart: { x: number; y: number } | null = null;
    let mouseStart: { x: number; y: number } | null = null;

    const dispatchSwipe = (dx: number, dy: number) => {
      const dir: Direction =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'RIGHT'
            : 'LEFT'
          : dy > 0
          ? 'DOWN'
          : 'UP';

      // Commit synchronously via flushSync (matches keydown/click DiscreteEventPriority)
      flushSync(() => {
        onSwipeRef.current(dir);
      });
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (!enabledRef.current || e.touches.length !== 1) return;
      // Prevent browser scroll/zoom/back-swipe arbitration cleanly on non-passive listener
      if (e.cancelable) e.preventDefault();
      // Unlock WebAudio cleanly before slide starts so audio never hitches mid-animation
      sound.unlock();

      const touch = e.touches[0];
      touchStart = { x: touch.clientX, y: touch.clientY };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!enabledRef.current) return;
      if (e.cancelable) e.preventDefault();

      if (!touchStart || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - touchStart.x;
      const dy = touch.clientY - touchStart.y;

      if (Math.max(Math.abs(dx), Math.abs(dy)) >= thresholdRef.current) {
        touchStart = null;
        dispatchSwipe(dx, dy);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!enabledRef.current || !touchStart || e.changedTouches.length === 0) {
        touchStart = null;
        return;
      }

      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchStart.x;
      const dy = touch.clientY - touchStart.y;
      touchStart = null;

      if (Math.max(Math.abs(dx), Math.abs(dy)) >= thresholdRef.current) {
        dispatchSwipe(dx, dy);
      }
    };

    const handleTouchCancel = () => {
      touchStart = null;
    };

    const handleMouseDown = (e: MouseEvent) => {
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
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= thresholdRef.current) {
        mouseStart = null;
        dispatchSwipe(dx, dy);
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (!enabledRef.current || !mouseStart) {
        mouseStart = null;
        return;
      }
      const dx = e.clientX - mouseStart.x;
      const dy = e.clientY - mouseStart.y;
      mouseStart = null;

      if (Math.max(Math.abs(dx), Math.abs(dy)) >= thresholdRef.current) {
        dispatchSwipe(dx, dy);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: false });
    el.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    el.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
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
