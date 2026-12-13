import { useEffect, useRef, RefObject } from 'react';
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
  threshold = 10,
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

    let activePointer: { id: number; x: number; y: number } | null = null;

    const dispatchSwipe = (dx: number, dy: number) => {
      const dir: Direction =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'RIGHT'
            : 'LEFT'
          : dy > 0
          ? 'DOWN'
          : 'UP';

      onSwipeRef.current(dir);
    };

    // Passive Pointer Events + CSS touch-action: none never block the GPU compositor thread!
    const handlePointerDown = (e: PointerEvent) => {
      if (!enabledRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      activePointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!enabledRef.current || !activePointer || e.pointerId !== activePointer.id) {
        return;
      }

      const dx = e.clientX - activePointer.x;
      const dy = e.clientY - activePointer.y;

      if (Math.max(Math.abs(dx), Math.abs(dy)) >= thresholdRef.current) {
        activePointer = null;
        dispatchSwipe(dx, dy);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      // Unlock WebAudio inside discrete pointerup user activation (compliant across mobile Safari/Chrome)
      sound.unlock();

      if (!enabledRef.current || !activePointer || e.pointerId !== activePointer.id) {
        if (activePointer && e.pointerId === activePointer.id) {
          activePointer = null;
        }
        return;
      }

      const dx = e.clientX - activePointer.x;
      const dy = e.clientY - activePointer.y;
      activePointer = null;

      if (Math.max(Math.abs(dx), Math.abs(dy)) >= thresholdRef.current) {
        dispatchSwipe(dx, dy);
      }
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (activePointer && e.pointerId === activePointer.id) {
        activePointer = null;
      }
    };

    el.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerCancel, { passive: true });

    return () => {
      el.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [targetRef]);
}
