import { useState, useEffect, useRef, useCallback } from 'react';
import { Direction, GameSnapshot, GameStatus, ScorePopup, Tile } from '../types';
import {
  canMove,
  executeMove,
  initBoard,
  MergeEvent,
  purgeDeletedTiles,
} from '../game/board';
import { sound } from '../utils/sound';
import { fireWinConfetti } from '../utils/confetti';

const STORAGE_KEY_STATE = '2048_game_state_v1';
const STORAGE_KEY_BEST = '2048_best_score_v1';

export function useGame() {
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [nextId, setNextId] = useState<number>(1);
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_BEST);
    return saved ? parseInt(saved, 10) : 0;
  });
  const [status, setStatus] = useState<GameStatus>('PLAYING');
  const [wonAcknowledged, setWonAcknowledged] = useState<boolean>(false);
  const [scorePopups, setScorePopups] = useState<ScorePopup[]>([]);
  const [undoSnapshot, setUndoSnapshot] = useState<GameSnapshot | null>(null);

  const animationTimersRef = useRef<number[]>([]);
  const pendingMergedTilesRef = useRef<Tile[] | null>(null);
  const pendingWinRef = useRef<boolean>(false);

  const clearAnimationTimers = useCallback(() => {
    if (animationTimersRef.current.length > 0) {
      animationTimersRef.current.forEach((id) => window.clearTimeout(id));
      animationTimersRef.current = [];
    }
  }, []);

  useEffect(() => clearAnimationTimers, [clearAnimationTimers]);

  // Initialize board or restore from localStorage on mount
  useEffect(() => {
    const savedState = localStorage.getItem(STORAGE_KEY_STATE);
    if (savedState) {
      try {
        const parsed = JSON.parse(savedState);
        if (parsed.tiles && Array.isArray(parsed.tiles) && parsed.tiles.length > 0) {
          setTiles(parsed.tiles);
          setScore(parsed.score || 0);
          setStatus(parsed.status || 'PLAYING');
          setWonAcknowledged(parsed.wonAcknowledged || false);
          setNextId(parsed.nextId || 100);
          return;
        }
      } catch {
        // Fallback to fresh board if corrupted
      }
    }

    // Fresh start
    const initial = initBoard();
    setTiles(initial.tiles);
    setNextId(initial.nextId);
  }, []);

  // Sync final resolved state to localStorage whenever state changes
  useEffect(() => {
    if (tiles.length === 0) return;
    const resolvedTiles = pendingMergedTilesRef.current || tiles;
    const cleanTiles = purgeDeletedTiles(resolvedTiles);
    const stateToSave = {
      tiles: cleanTiles,
      score,
      status,
      wonAcknowledged,
      nextId,
    };
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(stateToSave));
  }, [tiles, score, status, wonAcknowledged, nextId]);

  // Sync best score
  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      localStorage.setItem(STORAGE_KEY_BEST, score.toString());
    }
  }, [score, bestScore]);

  // Remove expired score popups after 750ms
  const addScorePopup = useCallback((value: number) => {
    const id = Date.now() + Math.random();
    setScorePopups((prev) => [...prev, { id, value }]);
    setTimeout(() => {
      setScorePopups((prev) => prev.filter((p) => p.id !== id));
    }, 750);
  }, []);

  // Execute a directional move
  const move = useCallback(
    (direction: Direction) => {
      if (status === 'GAME_OVER') return;

      // Cancel any pending timers from previous move immediately
      clearAnimationTimers();

      // Guarantee pending win celebration triggers if interrupted mid-flight
      if (pendingWinRef.current && !wonAcknowledged) {
        pendingWinRef.current = false;
        setStatus('WON');
        sound.playWin();
        fireWinConfetti();
        return;
      }

      const hadPending = pendingMergedTilesRef.current !== null;
      const baseTiles = pendingMergedTilesRef.current || tiles;
      pendingMergedTilesRef.current = null;

      // Prior to calculating next move, clean up previous turn's animation flags
      const currentCleanTiles = purgeDeletedTiles(baseTiles);

      const snapshot: GameSnapshot = {
        tiles: currentCleanTiles,
        score,
        status,
        wonAcknowledged,
        nextId,
      };

      const outcome = executeMove(currentCleanTiles, direction, nextId);

      if (!outcome.moved) {
        if (hadPending) {
          setTiles(currentCleanTiles);
        }
        return;
      }

      setUndoSnapshot(snapshot);
      pendingMergedTilesRef.current = outcome.mergedTiles;

      // Sound and score
      if (outcome.scoreGained > 0) {
        sound.playMerge(outcome.scoreGained);
        addScorePopup(outcome.scoreGained);
        setScore((prev) => prev + outcome.scoreGained);
      } else {
        sound.playMove();
      }

      // Phase 1 (0ms): render sliding tiles cleanly at constant DOM order
      setTiles(outcome.slidingTiles);
      setNextId(outcome.nextId);

      // Group merges by exact contact timestamp so adjacent tiles combine instantly on touch
      const eventsByTime = new Map<number, MergeEvent[]>();
      for (const ev of outcome.mergeEvents) {
        const list = eventsByTime.get(ev.impactMs) || [];
        list.push(ev);
        eventsByTime.set(ev.impactMs, list);
      }

      const milestoneTimes = new Set<number>(eventsByTime.keys());
      milestoneTimes.add(outcome.spawnDelayMs);
      const sortedTimes = Array.from(milestoneTimes).sort((a, b) => a - b);

      const shouldWin = outcome.has2048 && !wonAcknowledged;
      const isGameOver = !shouldWin && !canMove(outcome.mergedTiles);
      if (shouldWin) {
        pendingWinRef.current = true;
      }

      for (const timeMs of sortedTimes) {
        const timerId = window.setTimeout(() => {
          const batch = eventsByTime.get(timeMs) || [];
          const spawnHere =
            outcome.spawnedTile && timeMs === outcome.spawnDelayMs ? outcome.spawnedTile : null;

          if (batch.length > 0 || spawnHere) {
            setTiles((prev) => {
              const targetUpdates = new Map(batch.map((b) => [b.targetId, b.mergedValue]));
              const absorbedIds = new Set(batch.map((b) => b.absorbedId));

              const updated = prev.map((t) => {
                const mergedVal = targetUpdates.get(t.id);
                if (mergedVal !== undefined) {
                  return {
                    ...t,
                    value: mergedVal,
                    isMerged: true,
                    isNew: false,
                  };
                }
                if (absorbedIds.has(t.id)) {
                  return {
                    ...t,
                    absorbed: true,
                  };
                }
                return t;
              });

              if (spawnHere && !updated.some((t) => t.id === spawnHere.id)) {
                updated.push(spawnHere);
                updated.sort((a, b) => a.id - b.id);
              }

              return updated;
            });
          }

          if (timeMs === outcome.spawnDelayMs) {
            if (shouldWin) {
              pendingWinRef.current = false;
              setStatus('WON');
              sound.playWin();
              fireWinConfetti();
            } else if (isGameOver) {
              setStatus('GAME_OVER');
              sound.playGameOver();
            }
          }
        }, timeMs);

        animationTimersRef.current.push(timerId);
      }

      // Final settle cleanup after every CSS slide transition completes: prune hidden absorbed ghosts
      const cleanupTimer = window.setTimeout(() => {
        setTiles((prev) => prev.filter((t) => !t.deleted));
        pendingMergedTilesRef.current = null;
        animationTimersRef.current = [];
      }, outcome.cleanupDelayMs);

      animationTimersRef.current.push(cleanupTimer);
    },
    [tiles, status, wonAcknowledged, nextId, score, addScorePopup, clearAnimationTimers]
  );

  // Continue playing after reaching 2048
  const continueGame = useCallback(() => {
    setWonAcknowledged(true);
    setStatus('PLAYING');
  }, []);

  // Restart new game
  const restart = useCallback(() => {
    clearAnimationTimers();
    pendingMergedTilesRef.current = null;
    pendingWinRef.current = false;
    const initial = initBoard();
    setTiles(initial.tiles);
    setNextId(initial.nextId);
    setScore(0);
    setStatus('PLAYING');
    setWonAcknowledged(false);
    setUndoSnapshot(null);
    localStorage.removeItem(STORAGE_KEY_STATE);
  }, [clearAnimationTimers]);

  // Undo move
  const undo = useCallback(() => {
    if (!undoSnapshot) return;
    clearAnimationTimers();
    pendingMergedTilesRef.current = null;
    pendingWinRef.current = false;

    setTiles(undoSnapshot.tiles);
    setScore(undoSnapshot.score);
    setStatus(undoSnapshot.status);
    setWonAcknowledged(undoSnapshot.wonAcknowledged);
    setNextId(undoSnapshot.nextId);
    setUndoSnapshot(null);
  }, [undoSnapshot, clearAnimationTimers]);

  return {
    tiles,
    score,
    bestScore,
    status,
    wonAcknowledged,
    scorePopups,
    canUndo: !!undoSnapshot && status !== 'GAME_OVER',
    move,
    continueGame,
    restart,
    undo,
  };
}
