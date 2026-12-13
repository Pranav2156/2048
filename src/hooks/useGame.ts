import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Direction,
  GameSnapshot,
  GameStatus,
  PowerupCounts,
  PowerupType,
  ScorePopup,
  Tile,
} from '../types';
import {
  applyMilestoneRewards,
  canMove,
  executeMove,
  initBoard,
  MergeEvent,
  MilestoneRewards,
  purgeDeletedTiles,
} from '../game/board';
import { sound } from '../utils/sound';
import { fireWinConfetti } from '../utils/confetti';

const STORAGE_KEY_STATE = '2048_game_state_v1';
const STORAGE_KEY_BEST = '2048_best_score_v1';

const SLIDE_FALLBACK_MS = 175;
const PERSIST_IDLE_MS = 350;
const REMOVE_DURATION_MS = 150;
const MAX_UNDO_HISTORY = 10;

const INITIAL_POWERUPS: PowerupCounts = {
  undo: 0,
  swap: 0,
  remove: 0,
};

interface PendingMoveState {
  token: number;
  snapshot: GameSnapshot;
  mergedTiles: Tile[];
  spawnedTile: Tile | null;
  scoreGained: number;
  nextId: number;
  rewards: MilestoneRewards;
  shouldWin: boolean;
  isGameOver: boolean;
}

function sanitizePowerups(raw: unknown): PowerupCounts {
  if (!raw || typeof raw !== 'object') return { ...INITIAL_POWERUPS };
  const p = raw as Partial<PowerupCounts>;
  return {
    undo: typeof p.undo === 'number' ? Math.max(0, Math.min(2, p.undo)) : 0,
    swap: typeof p.swap === 'number' ? Math.max(0, Math.min(2, p.swap)) : 0,
    remove: typeof p.remove === 'number' ? Math.max(0, Math.min(2, p.remove)) : 0,
  };
}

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
  const [undoHistory, setUndoHistory] = useState<GameSnapshot[]>([]);
  const [powerups, setPowerups] = useState<PowerupCounts>({ ...INITIAL_POWERUPS });
  const [activePowerup, setActivePowerup] = useState<PowerupType | null>(null);
  const [swapFirstTileId, setSwapFirstTileId] = useState<number | null>(null);
  const [powerupNotice, setPowerupNotice] = useState<string | null>(null);
  const [unlockedFlash, setUnlockedFlash] = useState<Partial<Record<'undo' | 'swap' | 'remove', boolean>>>({});
  const [isGameOverDismissed, setIsGameOverDismissed] = useState<boolean>(false);

  const timerRef = useRef<number | null>(null);
  const mergeTimersRef = useRef<number[]>([]);
  const noticeTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const pendingMoveRef = useRef<PendingMoveState | null>(null);
  const removePendingTilesRef = useRef<Tile[] | null>(null);
  const moveTokenCounterRef = useRef<number>(0);
  const impactParityRef = useRef<number>(0);
  const skipNextPersistRef = useRef<boolean>(false);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (mergeTimersRef.current.length > 0) {
      mergeTimersRef.current.forEach((id) => window.clearTimeout(id));
      mergeTimersRef.current = [];
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimer();
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, [clearPendingTimer]);

  const showNotice = useCallback((msg: string, duration = 2000) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setPowerupNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setPowerupNotice(null);
      noticeTimerRef.current = null;
    }, duration);
  }, []);

  const triggerRewardUnlock = useCallback(
    (prevCounts: PowerupCounts, rewards: MilestoneRewards): PowerupCounts => {
      const next = applyMilestoneRewards(prevCounts, rewards);
      const gained: string[] = [];
      const flash: Partial<Record<'undo' | 'swap' | 'remove', boolean>> = {};

      if (next.undo > prevCounts.undo) {
        gained.push(`+${next.undo - prevCounts.undo} Undo (128)`);
        flash.undo = true;
      }
      if (next.swap > prevCounts.swap) {
        gained.push(`+${next.swap - prevCounts.swap} Swap (256)`);
        flash.swap = true;
      }
      if (next.remove > prevCounts.remove) {
        gained.push(`+${next.remove - prevCounts.remove} Remove # (512)`);
        flash.remove = true;
      }

      if (gained.length > 0) {
        showNotice(`Unlocked: ${gained.join(' • ')}`, 2200);
        if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
        setUnlockedFlash(flash);
        flashTimerRef.current = window.setTimeout(() => {
          setUnlockedFlash({});
          flashTimerRef.current = null;
        }, 900);
      }

      return next;
    },
    [showNotice]
  );

  // Restore saved state or start fresh (0 starting powerups)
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
          setPowerups(sanitizePowerups(parsed.powerups));
          return;
        }
      } catch {
        // Fallback to fresh board if corrupted
      }
    }

    const initial = initBoard();
    setTiles(initial.tiles);
    setNextId(initial.nextId);
  }, []);

  const latestStateRef = useRef({
    tiles,
    score,
    status,
    wonAcknowledged,
    nextId,
    powerups,
  });
  latestStateRef.current = {
    tiles,
    score,
    status,
    wonAcknowledged,
    nextId,
    powerups,
  };

  // Idle-debounce localStorage persistence so JSON serialization never hitches active animations
  useEffect(() => {
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    if (tiles.length === 0 || pendingMoveRef.current !== null || removePendingTilesRef.current !== null) {
      return;
    }
    const persistTimer = window.setTimeout(() => {
      if (pendingMoveRef.current !== null || removePendingTilesRef.current !== null) return;
      const cleanTiles = purgeDeletedTiles(tiles);
      localStorage.setItem(
        STORAGE_KEY_STATE,
        JSON.stringify({
          tiles: cleanTiles,
          score,
          status,
          wonAcknowledged,
          nextId,
          powerups,
        })
      );
    }, PERSIST_IDLE_MS);

    return () => window.clearTimeout(persistTimer);
  }, [tiles, score, status, wonAcknowledged, nextId, powerups]);

  useEffect(() => {
    const handleUnload = () => {
      const s = latestStateRef.current;
      const pending = pendingMoveRef.current;
      const resolvedTiles = pending?.mergedTiles || removePendingTilesRef.current || s.tiles;
      if (resolvedTiles.length === 0) return;

      const resolvedPowerups = pending
        ? applyMilestoneRewards(s.powerups, pending.rewards)
        : s.powerups;

      localStorage.setItem(
        STORAGE_KEY_STATE,
        JSON.stringify({
          tiles: purgeDeletedTiles(resolvedTiles),
          score: pending ? s.score + pending.scoreGained : s.score,
          status: s.status,
          wonAcknowledged: s.wonAcknowledged,
          nextId: pending ? pending.nextId : s.nextId,
          powerups: resolvedPowerups,
        })
      );
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      localStorage.setItem(STORAGE_KEY_BEST, score.toString());
    }
  }, [score, bestScore]);

  const addScorePopup = useCallback((value: number) => {
    const id = Date.now() + Math.random();
    setScorePopups((prev) => [...prev, { id, value }]);
    window.setTimeout(() => {
      setScorePopups((prev) => prev.filter((p) => p.id !== id));
    }, 750);
  }, []);

  const pushSnapshot = useCallback((snapshot: GameSnapshot) => {
    setUndoHistory((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), snapshot]);
  }, []);

  // Commit Phase 2 cleanly the exact instant GPU transform transition ends
  const commitPendingPhase2 = useCallback(() => {
    const pending = pendingMoveRef.current;
    if (!pending) return;

    pendingMoveRef.current = null;
    clearPendingTimer();

    setTiles((prev) => {
      // Preserve any already-merged tiles untouched so their ongoing dropletMerge never restarts
      const impactById = new Map<number, Tile>();
      const mergedFallbackById = new Map<number, Tile>();
      for (const t of pending.mergedTiles) {
        if (t.impactDir) impactById.set(t.id, t);
        if (t.isMerged) mergedFallbackById.set(t.id, t);
      }

      const settled: Tile[] = [];
      const seenIds = new Set<number>();

      for (const cur of prev) {
        if (cur.deleted) continue;
        seenIds.add(cur.id);

        const impactSrc = impactById.get(cur.id);
        if (impactSrc) {
          settled.push(impactSrc);
          continue;
        }

        // Fallback if transitionend ran slightly early (e.g. reduced-motion) before merge timer
        const fallbackMerged = mergedFallbackById.get(cur.id);
        if (fallbackMerged && !cur.isMerged) {
          settled.push(fallbackMerged);
          continue;
        }

        settled.push(cur);
      }

      if (pending.spawnedTile && !seenIds.has(pending.spawnedTile.id)) {
        settled.push(pending.spawnedTile);
      }

      settled.sort((a, b) => a.id - b.id);
      return settled;
    });

    setNextId(pending.nextId);
    pushSnapshot(pending.snapshot);

    if (pending.scoreGained > 0) {
      addScorePopup(pending.scoreGained);
      setScore((prev) => prev + pending.scoreGained);
    }

    if (
      pending.rewards.undoEarned + pending.rewards.swapEarned + pending.rewards.removeEarned > 0
    ) {
      setPowerups((prev) => triggerRewardUnlock(prev, pending.rewards));
    }

    if (pending.shouldWin) {
      setStatus('WON');
      sound.playWin();
      fireWinConfetti();
    } else if (pending.isGameOver) {
      setIsGameOverDismissed(false);
      setStatus('GAME_OVER');
      sound.playGameOver();
    }
  }, [clearPendingTimer, pushSnapshot, addScorePopup, triggerRewardUnlock]);

  const handleSlideEnd = useCallback(() => {
    if (pendingMoveRef.current) {
      commitPendingPhase2();
    }
  }, [commitPendingPhase2]);

  // Execute directional move
  const move = useCallback(
    (direction: Direction) => {
      if (status === 'GAME_OVER' || activePowerup !== null) return;

      clearPendingTimer();

      // Synchronously finalize an interrupted previous slide before planning next move
      let currentScore = score;
      let currentNextId = nextId;
      let baseTiles = tiles;

      if (pendingMoveRef.current) {
        const prevPending = pendingMoveRef.current;
        pendingMoveRef.current = null;

        pushSnapshot(prevPending.snapshot);
        baseTiles = prevPending.mergedTiles;
        currentScore += prevPending.scoreGained;
        currentNextId = prevPending.nextId;

        if (prevPending.scoreGained > 0) {
          addScorePopup(prevPending.scoreGained);
          setScore(currentScore);
        }

        if (
          prevPending.rewards.undoEarned +
            prevPending.rewards.swapEarned +
            prevPending.rewards.removeEarned >
          0
        ) {
          setPowerups((prev) => triggerRewardUnlock(prev, prevPending.rewards));
        }

        if (prevPending.shouldWin) {
          setTiles(baseTiles);
          setNextId(currentNextId);
          setStatus('WON');
          sound.playWin();
          fireWinConfetti();
          return;
        }
      } else if (removePendingTilesRef.current) {
        baseTiles = removePendingTilesRef.current;
        removePendingTilesRef.current = null;
      }

      const currentCleanTiles = purgeDeletedTiles(baseTiles);

      const snapshot: GameSnapshot = {
        tiles: currentCleanTiles,
        score: currentScore,
        status,
        wonAcknowledged,
        nextId: currentNextId,
      };

      const outcome = executeMove(currentCleanTiles, direction, currentNextId);

      // Blocked move: physical wall/edge compression nudge so input always feels responsive!
      if (!outcome.moved) {
        impactParityRef.current = 1 - impactParityRef.current;
        const parity = impactParityRef.current;
        skipNextPersistRef.current = true;
        setTiles(
          currentCleanTiles.map((t) => ({
            ...t,
            impactDir: direction,
            impactParity: parity,
          }))
        );
        return;
      }

      if (outcome.scoreGained > 0) {
        sound.playMerge(outcome.scoreGained);
      } else {
        sound.playMove();
      }

      impactParityRef.current = 1 - impactParityRef.current;
      const parity = impactParityRef.current;
      const finalMergedTiles = outcome.mergedTiles.map((t) =>
        t.impactDir ? { ...t, impactParity: parity } : t
      );

      const token = ++moveTokenCounterRef.current;
      const shouldWin = outcome.has2048 && !wonAcknowledged;
      const isGameOver = !shouldWin && !canMove(finalMergedTiles);

      pendingMoveRef.current = {
        token,
        snapshot,
        mergedTiles: finalMergedTiles,
        spawnedTile: outcome.spawnedTile,
        scoreGained: outcome.scoreGained,
        nextId: outcome.nextId,
        rewards: outcome.rewards,
        shouldWin,
        isGameOver,
      };

      // Phase 1: ONLY update Board tiles! Header & PowerupBar stay skipped until Phase 2.
      setTiles(outcome.slidingTiles);

      // Schedule instant droplet fusion right at contact (58/70/78ms along 115ms slide)
      // while leaving non-merging sibling slides completely untouched!
      if (outcome.mergeEvents.length > 0) {
        const byTouchTime = new Map<number, MergeEvent[]>();
        for (const ev of outcome.mergeEvents) {
          const list = byTouchTime.get(ev.touchMs) || [];
          list.push(ev);
          byTouchTime.set(ev.touchMs, list);
        }

        for (const [touchMs, batch] of byTouchTime.entries()) {
          const mergeTimer = window.setTimeout(() => {
            if (pendingMoveRef.current?.token !== token) return;
            const targetUpdates = new Map(batch.map((b) => [b.targetId, b.mergedValue]));
            const absorbedIds = new Set(batch.map((b) => b.absorbedId));

            setTiles((prev) =>
              prev.map((t) => {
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
              })
            );
          }, touchMs);

          mergeTimersRef.current.push(mergeTimer);
        }
      }

      // Fallback timer guarantees Phase 2 runs cleanly even if transitions are disabled
      timerRef.current = window.setTimeout(() => {
        if (pendingMoveRef.current?.token === token) {
          commitPendingPhase2();
        }
      }, SLIDE_FALLBACK_MS);
    },
    [
      tiles,
      status,
      wonAcknowledged,
      nextId,
      score,
      activePowerup,
      clearPendingTimer,
      pushSnapshot,
      addScorePopup,
      triggerRewardUnlock,
      commitPendingPhase2,
    ]
  );

  // Undo (requires earned 128 charge, max 2)
  const undo = useCallback(() => {
    if (powerups.undo <= 0 || undoHistory.length === 0) return;

    clearPendingTimer();
    pendingMoveRef.current = null;
    removePendingTilesRef.current = null;
    setActivePowerup(null);
    setSwapFirstTileId(null);

    const lastSnapshot = undoHistory[undoHistory.length - 1];
    setUndoHistory((prev) => prev.slice(0, -1));
    setPowerups((prev) => ({ ...prev, undo: Math.max(0, prev.undo - 1) }));

    setTiles(lastSnapshot.tiles);
    setScore(lastSnapshot.score);
    setStatus(lastSnapshot.status);
    setWonAcknowledged(lastSnapshot.wonAcknowledged);
    setNextId(lastSnapshot.nextId);
    setIsGameOverDismissed(false);
    sound.playMove();
  }, [powerups.undo, undoHistory, clearPendingTimer]);

  const togglePowerup = useCallback(
    (type: PowerupType) => {
      if (pendingMoveRef.current !== null || removePendingTilesRef.current !== null) return;

      if (activePowerup === type) {
        setActivePowerup(null);
        setSwapFirstTileId(null);
        return;
      }

      const activeCount = purgeDeletedTiles(tiles).length;
      if (type === 'SWAP') {
        if (powerups.swap <= 0) return;
        if (activeCount < 2) {
          showNotice('Need at least 2 tiles on the board to swap');
          return;
        }
        setActivePowerup('SWAP');
        setSwapFirstTileId(null);
      } else {
        if (powerups.remove <= 0) return;
        setActivePowerup('REMOVE');
        setSwapFirstTileId(null);
      }
    },
    [activePowerup, powerups.swap, powerups.remove, tiles, showNotice]
  );

  const cancelPowerup = useCallback(() => {
    setActivePowerup(null);
    setSwapFirstTileId(null);
  }, []);

  const handleTileClick = useCallback(
    (tileId: number) => {
      if (
        !activePowerup ||
        pendingMoveRef.current !== null ||
        removePendingTilesRef.current !== null
      ) {
        return;
      }

      const cleanTiles = purgeDeletedTiles(tiles);
      const clicked = cleanTiles.find((t) => t.id === tileId);
      if (!clicked) return;

      if (activePowerup === 'SWAP') {
        if (swapFirstTileId === null) {
          setSwapFirstTileId(tileId);
          return;
        }
        if (swapFirstTileId === tileId) {
          setSwapFirstTileId(null);
          return;
        }

        const firstTile = cleanTiles.find((t) => t.id === swapFirstTileId);
        if (!firstTile) {
          setSwapFirstTileId(tileId);
          return;
        }

        pushSnapshot({
          tiles: cleanTiles,
          score,
          status,
          wonAcknowledged,
          nextId,
        });

        const swappedTiles = cleanTiles
          .map((t) => {
            if (t.id === firstTile.id) {
              return { ...t, row: clicked.row, col: clicked.col };
            }
            if (t.id === clicked.id) {
              return { ...t, row: firstTile.row, col: firstTile.col };
            }
            return t;
          })
          .sort((a, b) => a.id - b.id);

        setPowerups((prev) => ({ ...prev, swap: Math.max(0, prev.swap - 1) }));
        setTiles(swappedTiles);
        setActivePowerup(null);
        setSwapFirstTileId(null);
        sound.playMove();
        showNotice(`Swapped ${firstTile.value} ↔ ${clicked.value}`);

        if (status === 'GAME_OVER') {
          if (canMove(swappedTiles)) {
            setStatus('PLAYING');
          }
          setIsGameOverDismissed(false);
        }
        return;
      }

      if (activePowerup === 'REMOVE') {
        const targetValue = clicked.value;
        const remaining = cleanTiles.filter((t) => t.value !== targetValue);

        if (remaining.length === 0) {
          showNotice('At least one other number must remain on the board');
          return;
        }

        const removedCount = cleanTiles.length - remaining.length;
        pushSnapshot({
          tiles: cleanTiles,
          score,
          status,
          wonAcknowledged,
          nextId,
        });

        setPowerups((prev) => ({ ...prev, remove: Math.max(0, prev.remove - 1) }));
        setActivePowerup(null);
        setSwapFirstTileId(null);
        sound.playMerge(targetValue);

        removePendingTilesRef.current = remaining;
        setTiles(
          cleanTiles.map((t) =>
            t.value === targetValue ? { ...t, removing: true } : t
          )
        );

        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          removePendingTilesRef.current = null;
          setTiles(remaining);
          showNotice(
            `Removed ${removedCount} ${removedCount === 1 ? 'tile' : 'tiles'} of ${targetValue}`
          );

          if (status === 'GAME_OVER') {
            if (canMove(remaining)) {
              setStatus('PLAYING');
            }
            setIsGameOverDismissed(false);
          }
        }, REMOVE_DURATION_MS);
      }
    },
    [
      activePowerup,
      tiles,
      swapFirstTileId,
      score,
      status,
      wonAcknowledged,
      nextId,
      pushSnapshot,
      showNotice,
    ]
  );

  const dismissGameOverForPowerup = useCallback(() => {
    setIsGameOverDismissed(true);
  }, []);

  const reopenGameOver = useCallback(() => {
    setActivePowerup(null);
    setSwapFirstTileId(null);
    setIsGameOverDismissed(false);
  }, []);

  const continueGame = useCallback(() => {
    setWonAcknowledged(true);
    setStatus('PLAYING');
  }, []);

  const restart = useCallback(() => {
    clearPendingTimer();
    pendingMoveRef.current = null;
    removePendingTilesRef.current = null;

    const initial = initBoard();
    setTiles(initial.tiles);
    setNextId(initial.nextId);
    setScore(0);
    setStatus('PLAYING');
    setWonAcknowledged(false);
    setUndoHistory([]);
    setPowerups({ ...INITIAL_POWERUPS });
    setActivePowerup(null);
    setSwapFirstTileId(null);
    setPowerupNotice(null);
    setUnlockedFlash({});
    setIsGameOverDismissed(false);
    localStorage.removeItem(STORAGE_KEY_STATE);
  }, [clearPendingTimer]);

  return {
    tiles,
    score,
    bestScore,
    status,
    wonAcknowledged,
    scorePopups,
    powerups,
    activePowerup,
    swapFirstTileId,
    powerupNotice,
    unlockedFlash,
    canUndo: powerups.undo > 0 && undoHistory.length > 0,
    canUseSwap: powerups.swap > 0 && purgeDeletedTiles(tiles).length >= 2,
    canUseRemove: powerups.remove > 0 && tiles.length > 0,
    showGameOverModal: status === 'GAME_OVER' && !isGameOverDismissed,
    isGameOverRescuing: status === 'GAME_OVER' && isGameOverDismissed,
    move,
    handleSlideEnd,
    undo,
    togglePowerup,
    cancelPowerup,
    handleTileClick,
    dismissGameOverForPowerup,
    reopenGameOver,
    continueGame,
    restart,
  };
}
