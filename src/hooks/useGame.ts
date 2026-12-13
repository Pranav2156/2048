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
  MilestoneRewards,
  purgeDeletedTiles,
} from '../game/board';
import { sound } from '../utils/sound';
import { fireWinConfetti } from '../utils/confetti';

const STORAGE_KEY_STATE = '2048_game_state_v1';
const STORAGE_KEY_BEST = '2048_best_score_v1';

// Unified 105ms ease-in-out glide matches play2048.co compositor smoothness
const SLIDE_DURATION_MS = 105;
const REMOVE_DURATION_MS = 150;
const MAX_UNDO_HISTORY = 10;

const INITIAL_POWERUPS: PowerupCounts = {
  undo: 0,
  swap: 0,
  remove: 0,
};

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

  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const pendingMergedTilesRef = useRef<Tile[] | null>(null);
  const pendingWinRef = useRef<boolean>(false);
  const pendingRewardsRef = useRef<MilestoneRewards | null>(null);

  const clearPendingMotion = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingMotion();
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, [clearPendingMotion]);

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
        gained.push(`+${next.remove - prevCounts.remove} Clear # (512)`);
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

  // Restore saved state or start fresh (starting with 0 powerups)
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

  // Latest resolved state ref for deferred storage writes (keeps sliding 100% stutter-free)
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

  // Persist to localStorage ONLY when no mid-slide animation is active (zero main-thread hitch)
  useEffect(() => {
    if (tiles.length === 0 || pendingMergedTilesRef.current !== null) return;
    const cleanTiles = purgeDeletedTiles(tiles);
    const stateToSave = {
      tiles: cleanTiles,
      score,
      status,
      wonAcknowledged,
      nextId,
      powerups,
    };
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(stateToSave));
  }, [tiles, score, status, wonAcknowledged, nextId, powerups]);

  // Flush resolved state if user refreshes mid-105ms slide
  useEffect(() => {
    const handleUnload = () => {
      const s = latestStateRef.current;
      const resolved = pendingMergedTilesRef.current || s.tiles;
      if (resolved.length === 0) return;
      const pendingR = pendingRewardsRef.current;
      const resolvedPowerups = pendingR ? applyMilestoneRewards(s.powerups, pendingR) : s.powerups;
      localStorage.setItem(
        STORAGE_KEY_STATE,
        JSON.stringify({
          tiles: purgeDeletedTiles(resolved),
          score: s.score,
          status: s.status,
          wonAcknowledged: s.wonAcknowledged,
          nextId: s.nextId,
          powerups: resolvedPowerups,
        })
      );
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  // Sync best score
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

  // Execute directional move
  const move = useCallback(
    (direction: Direction) => {
      if (status === 'GAME_OVER' || activePowerup !== null) return;

      clearPendingMotion();

      // Guarantee win triggers even if rushed immediately after hitting 2048
      if (pendingWinRef.current && !wonAcknowledged) {
        pendingWinRef.current = false;
        setStatus('WON');
        sound.playWin();
        fireWinConfetti();
        return;
      }

      // Flush any earned rewards from an interrupted previous slide
      if (pendingRewardsRef.current) {
        const rewards = pendingRewardsRef.current;
        pendingRewardsRef.current = null;
        setPowerups((prev) => triggerRewardUnlock(prev, rewards));
      }

      const hadPending = pendingMergedTilesRef.current !== null;
      const baseTiles = pendingMergedTilesRef.current || tiles;
      pendingMergedTilesRef.current = null;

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

      pushSnapshot(snapshot);
      pendingMergedTilesRef.current = outcome.mergedTiles;
      pendingRewardsRef.current =
        outcome.rewards.undoEarned + outcome.rewards.swapEarned + outcome.rewards.removeEarned > 0
          ? outcome.rewards
          : null;

      if (outcome.scoreGained > 0) {
        sound.playMerge(outcome.scoreGained);
        addScorePopup(outcome.scoreGained);
        setScore((prev) => prev + outcome.scoreGained);
      } else {
        sound.playMove();
      }

      // Phase 1 (0ms): single clean commit; CSS GPU compositor glides all tiles in lockstep
      setTiles(outcome.slidingTiles);
      setNextId(outcome.nextId);

      const shouldWin = outcome.has2048 && !wonAcknowledged;
      const isGameOver = !shouldWin && !canMove(outcome.mergedTiles);
      if (shouldWin) {
        pendingWinRef.current = true;
      }

      // Sync timer start to exact browser paint frame so transition reaches ~100% seamlessly
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          setTiles(outcome.mergedTiles);
          pendingMergedTilesRef.current = null;

          if (pendingRewardsRef.current) {
            const rewards = pendingRewardsRef.current;
            pendingRewardsRef.current = null;
            setPowerups((prev) => triggerRewardUnlock(prev, rewards));
          }

          if (shouldWin) {
            pendingWinRef.current = false;
            setStatus('WON');
            sound.playWin();
            fireWinConfetti();
          } else if (isGameOver) {
            setIsGameOverDismissed(false);
            setStatus('GAME_OVER');
            sound.playGameOver();
          }
        }, SLIDE_DURATION_MS);
      });
    },
    [
      tiles,
      status,
      wonAcknowledged,
      nextId,
      score,
      activePowerup,
      addScorePopup,
      clearPendingMotion,
      pushSnapshot,
      triggerRewardUnlock,
    ]
  );

  // Undo (requires earned 128 charge, max 2)
  const undo = useCallback(() => {
    if (powerups.undo <= 0 || undoHistory.length === 0) return;

    clearPendingMotion();
    pendingMergedTilesRef.current = null;
    pendingWinRef.current = false;
    pendingRewardsRef.current = null;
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
  }, [powerups.undo, undoHistory, clearPendingMotion]);

  // Toggle Swap (256) or Remove Same Number (512) targeting mode
  const togglePowerup = useCallback(
    (type: PowerupType) => {
      if (pendingMergedTilesRef.current !== null) return;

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

  // Execute interactive powerup click on a tile
  const handleTileClick = useCallback(
    (tileId: number) => {
      if (!activePowerup || pendingMergedTilesRef.current !== null) return;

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

        // Swap grid positions while retaining IDs so both tiles glide smoothly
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
            setIsGameOverDismissed(false);
          } else {
            setIsGameOverDismissed(false);
          }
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

        // Phase 1: shrink/fade all tiles of targetValue simultaneously
        pendingMergedTilesRef.current = remaining;
        setTiles(
          cleanTiles.map((t) =>
            t.value === targetValue ? { ...t, removing: true } : t
          )
        );

        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            setTiles(remaining);
            pendingMergedTilesRef.current = null;
            showNotice(
              `Removed ${removedCount} ${removedCount === 1 ? 'tile' : 'tiles'} of ${targetValue}`
            );

            if (status === 'GAME_OVER') {
              if (canMove(remaining)) {
                setStatus('PLAYING');
                setIsGameOverDismissed(false);
              } else {
                setIsGameOverDismissed(false);
              }
            }
          }, REMOVE_DURATION_MS);
        });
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
    clearPendingMotion();
    pendingMergedTilesRef.current = null;
    pendingWinRef.current = false;
    pendingRewardsRef.current = null;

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
  }, [clearPendingMotion]);

  const hasRescuingPowerup =
    (powerups.undo > 0 && undoHistory.length > 0) ||
    powerups.swap > 0 ||
    powerups.remove > 0;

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
    hasRescuingPowerup,
    move,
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
