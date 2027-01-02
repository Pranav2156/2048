import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
import {
  getLeaderboardRunKey,
  isLeaderboardConfigured,
  submitLeaderboardScore,
} from '../utils/leaderboard';

const STORAGE_KEY_STATE = '2048_game_state_v1';
const STORAGE_KEY_BEST = '2048_best_score_v1';

const MODAL_REVEAL_DELAY_MS = 235;
// Delay idle ghost DOM cleanup & persistence well past rapid phone swipe cadence
// so neither interrupts active touch animations (executeMove purges ghosts per move).
const GHOST_CLEANUP_MS = 900;
const PERSIST_IDLE_MS = 1000;
const REMOVE_DURATION_MS = 150;
const MAX_UNDO_HISTORY = 10;

const INITIAL_POWERUPS: PowerupCounts = {
  undo: 0,
  swap: 0,
  remove: 0,
};

function saveGameState(state: {
  tiles: Tile[];
  score: number;
  bestScore: number;
  status: GameStatus;
  wonAcknowledged: boolean;
  nextId: number;
  powerups: PowerupCounts;
  powerupsUsedCount: number;
}): void {
  localStorage.setItem(STORAGE_KEY_BEST, state.bestScore.toString());
  localStorage.setItem(
    STORAGE_KEY_STATE,
    JSON.stringify({
      tiles: purgeDeletedTiles(state.tiles),
      score: state.score,
      status: state.status,
      wonAcknowledged: state.wonAcknowledged,
      nextId: state.nextId,
      powerups: state.powerups,
      powerupsUsedCount: state.powerupsUsedCount,
    })
  );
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
  const [powerupsUsedCount, setPowerupsUsedCount] = useState<number>(0);
  const [activePowerup, setActivePowerup] = useState<PowerupType | null>(null);
  const [swapFirstTileId, setSwapFirstTileId] = useState<number | null>(null);
  const [powerupNotice, setPowerupNotice] = useState<string | null>(null);
  const [unlockedFlash, setUnlockedFlash] = useState<Partial<Record<'undo' | 'swap' | 'remove', boolean>>>({});
  const [isGameOverDismissed, setIsGameOverDismissed] = useState<boolean>(false);

  const modalTimerRef = useRef<number | null>(null);
  const cleanupTimerRef = useRef<number | null>(null);
  const removeTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const removePendingTilesRef = useRef<Tile[] | null>(null);
  const pendingWinRef = useRef<boolean>(false);
  const pendingGameOverRef = useRef<boolean>(false);
  const lastUploadedKeyRef = useRef<string | null>(null);
  const isSignedInRef = useRef<boolean>(false);
  const bestScoreRef = useRef<number>(bestScore);
  bestScoreRef.current = bestScore;
  const impactParityRef = useRef<number>(0);
  const skipNextPersistRef = useRef<boolean>(false);

  const clearPendingTimers = useCallback(() => {
    if (modalTimerRef.current !== null) {
      window.clearTimeout(modalTimerRef.current);
      modalTimerRef.current = null;
    }
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    if (removeTimerRef.current !== null) {
      window.clearTimeout(removeTimerRef.current);
      removeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimers();
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, [clearPendingTimers]);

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
          const restoredTiles = purgeDeletedTiles(parsed.tiles);
          const restoredStatus: GameStatus = parsed.status || 'PLAYING';
          const restoredScore: number = parsed.score || 0;
          setTiles(restoredTiles);
          setScore(restoredScore);
          if (restoredScore > bestScoreRef.current) {
            bestScoreRef.current = restoredScore;
            setBestScore(restoredScore);
          }
          setStatus(
            restoredStatus === 'PLAYING' && !canMove(restoredTiles)
              ? 'GAME_OVER'
              : restoredStatus
          );
          setWonAcknowledged(parsed.wonAcknowledged || false);
          setNextId(parsed.nextId || 100);
          setPowerups(sanitizePowerups(parsed.powerups));
          setPowerupsUsedCount(
            typeof parsed.powerupsUsedCount === 'number' && parsed.powerupsUsedCount >= 0
              ? Math.floor(parsed.powerupsUsedCount)
              : 0
          );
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
    bestScore,
    status,
    wonAcknowledged,
    nextId,
    powerups,
    powerupsUsedCount,
  });
  latestStateRef.current = {
    tiles,
    score,
    bestScore,
    status,
    wonAcknowledged,
    nextId,
    powerups,
    powerupsUsedCount,
  };

  useEffect(() => {
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    if (tiles.length === 0 || removePendingTilesRef.current !== null) {
      return;
    }
    const persistTimer = window.setTimeout(() => {
      if (removePendingTilesRef.current !== null) return;
      saveGameState({
        tiles,
        score,
        bestScore,
        status,
        wonAcknowledged,
        nextId,
        powerups,
        powerupsUsedCount,
      });
    }, PERSIST_IDLE_MS);

    return () => window.clearTimeout(persistTimer);
  }, [tiles, score, bestScore, status, wonAcknowledged, nextId, powerups, powerupsUsedCount]);

  useEffect(() => {
    const flushState = () => {
      const s = latestStateRef.current;
      const resolvedTiles = removePendingTilesRef.current || s.tiles;
      if (resolvedTiles.length === 0) return;

      saveGameState({ ...s, tiles: resolvedTiles });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushState();
    };
    window.addEventListener('beforeunload', flushState);
    window.addEventListener('pagehide', flushState);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushState);
      window.removeEventListener('pagehide', flushState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const addScorePopup = useCallback((value: number) => {
    const id = Date.now() + Math.random();
    setScorePopups((prev) => [...prev.slice(-2), { id, value }]);
    window.setTimeout(() => {
      setScorePopups((prev) => prev.filter((p) => p.id !== id));
    }, 750);
  }, []);

  const pushSnapshot = useCallback((snapshot: GameSnapshot) => {
    setUndoHistory((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), snapshot]);
  }, []);

  // Single-commit GPU-driven directional move (matches play2048.co fluid architecture!)
  const move = useCallback(
    (direction: Direction) => {
      if (status === 'GAME_OVER' || activePowerup !== null) return;

      clearPendingTimers();

      if (pendingWinRef.current && !wonAcknowledged) {
        pendingWinRef.current = false;
        setStatus('WON');
        sound.playWin();
        fireWinConfetti();
        return;
      }

      let baseTiles = tiles;
      if (removePendingTilesRef.current) {
        baseTiles = removePendingTilesRef.current;
        removePendingTilesRef.current = null;
      }

      // Clean out any previous deleted ghosts and reset animation flags cleanly
      const currentCleanTiles = purgeDeletedTiles(baseTiles);

      // Guard against rapid swipes/presses during the 235ms Game Over delay or after Keep Playing on a full board
      if (pendingGameOverRef.current || !canMove(currentCleanTiles)) {
        pendingGameOverRef.current = false;
        setIsGameOverDismissed(false);
        setStatus('GAME_OVER');
        sound.playGameOver();
        return;
      }

      const snapshot: GameSnapshot = {
        tiles: currentCleanTiles,
        score,
        status,
        wonAcknowledged,
        nextId,
      };

      impactParityRef.current = 1 - impactParityRef.current;
      const parity = impactParityRef.current;

      const outcome = executeMove(currentCleanTiles, direction, nextId, parity);

      // Blocked move against edge or non-merging tiles: crisp physical edge compression nudge
      if (!outcome.moved) {
        skipNextPersistRef.current = true;
        setTiles(
          currentCleanTiles.map((t) => ({
            ...t,
            animDelayMs: 0,
            impactDir: direction,
            impactParity: parity,
          }))
        );
        return;
      }

      // Single unified React commit: GPU compositor runs slides, timed droplet merges, impacts, and spawn!
      pushSnapshot(snapshot);
      setTiles(outcome.tiles);
      setNextId(outcome.nextId);

      if (outcome.scoreGained > 0) {
        sound.playMerge(outcome.scoreGained);
        addScorePopup(outcome.scoreGained);
        const nextScore = score + outcome.scoreGained;
        setScore(nextScore);
        if (nextScore > bestScoreRef.current) {
          bestScoreRef.current = nextScore;
          setBestScore(nextScore);
        }
      } else {
        sound.playMove();
      }

      if (
        outcome.rewards.undoEarned + outcome.rewards.swapEarned + outcome.rewards.removeEarned > 0
      ) {
        setPowerups((prev) => triggerRewardUnlock(prev, outcome.rewards));
      }

      const shouldWin = outcome.has2048 && !wonAcknowledged;
      const isGameOver = !shouldWin && !canMove(outcome.tiles);

      if (shouldWin) {
        pendingWinRef.current = true;
        modalTimerRef.current = window.setTimeout(() => {
          pendingWinRef.current = false;
          setStatus('WON');
          sound.playWin();
          fireWinConfetti();
        }, MODAL_REVEAL_DELAY_MS);
      } else if (isGameOver) {
        pendingGameOverRef.current = true;
        modalTimerRef.current = window.setTimeout(() => {
          pendingGameOverRef.current = false;
          setIsGameOverDismissed(false);
          setStatus('GAME_OVER');
          sound.playGameOver();
        }, MODAL_REVEAL_DELAY_MS);
      }

      // Remove already-faded deleted DOM nodes quietly after all CSS animations have settled
      cleanupTimerRef.current = window.setTimeout(() => {
        cleanupTimerRef.current = null;
        setTiles((prev) => (prev.some((t) => t.deleted) ? prev.filter((t) => !t.deleted) : prev));
      }, GHOST_CLEANUP_MS);
    },
    [
      tiles,
      status,
      wonAcknowledged,
      nextId,
      score,
      activePowerup,
      clearPendingTimers,
      pushSnapshot,
      addScorePopup,
      triggerRewardUnlock,
    ]
  );

  // Undo (requires earned 128 charge, max 2)
  const undo = useCallback(() => {
    if (powerups.undo <= 0 || undoHistory.length === 0) return;

    clearPendingTimers();
    removePendingTilesRef.current = null;
    pendingWinRef.current = false;
    pendingGameOverRef.current = false;
    setActivePowerup(null);
    setSwapFirstTileId(null);

    const lastSnapshot = undoHistory[undoHistory.length - 1];
    setUndoHistory((prev) => prev.slice(0, -1));
    setPowerups((prev) => ({ ...prev, undo: Math.max(0, prev.undo - 1) }));
    setPowerupsUsedCount((prev) => prev + 1);

    setTiles(lastSnapshot.tiles);
    setScore(lastSnapshot.score);
    setStatus(lastSnapshot.status);
    setWonAcknowledged(lastSnapshot.wonAcknowledged);
    setNextId(lastSnapshot.nextId);
    setIsGameOverDismissed(false);
    sound.playMove();
  }, [powerups.undo, undoHistory, clearPendingTimers]);

  const togglePowerup = useCallback(
    (type: PowerupType) => {
      if (removePendingTilesRef.current !== null) return;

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
      if (!activePowerup || removePendingTilesRef.current !== null) {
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
        setPowerupsUsedCount((prev) => prev + 1);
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
        } else if (!canMove(swappedTiles)) {
          pendingGameOverRef.current = true;
          modalTimerRef.current = window.setTimeout(() => {
            pendingGameOverRef.current = false;
            setIsGameOverDismissed(false);
            setStatus('GAME_OVER');
            sound.playGameOver();
          }, MODAL_REVEAL_DELAY_MS);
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
        setPowerupsUsedCount((prev) => prev + 1);
        setActivePowerup(null);
        setSwapFirstTileId(null);
        sound.playMerge(targetValue);

        removePendingTilesRef.current = remaining;
        setTiles(
          cleanTiles.map((t) =>
            t.value === targetValue ? { ...t, removing: true } : t
          )
        );

        removeTimerRef.current = window.setTimeout(() => {
          removeTimerRef.current = null;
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

  const markRunUploaded = useCallback((runKey: string) => {
    lastUploadedKeyRef.current = runKey;
  }, []);

  const syncAccountState = useCallback((isSignedIn: boolean, cloudBest: number) => {
    isSignedInRef.current = isSignedIn;
    if (cloudBest <= 0) return;
    setBestScore((prev) => {
      if (cloudBest > prev) {
        localStorage.setItem(STORAGE_KEY_BEST, cloudBest.toString());
        return cloudBest;
      }
      return prev;
    });
  }, []);

  const continueGame = useCallback(() => {
    setWonAcknowledged(true);
    const activeTiles = purgeDeletedTiles(removePendingTilesRef.current || latestStateRef.current.tiles);
    if (!canMove(activeTiles)) {
      pendingGameOverRef.current = false;
      setIsGameOverDismissed(false);
      setStatus('GAME_OVER');
      sound.playGameOver();
      return;
    }
    setStatus('PLAYING');
  }, []);

  const restart = useCallback(() => {
    const prev = latestStateRef.current;
    const prevActive = purgeDeletedTiles(removePendingTilesRef.current || prev.tiles);
    const prevMaxTile = prevActive.reduce((max, t) => (t.value > max ? t.value : max), 2);
    const runKey = getLeaderboardRunKey(prev.score, prevMaxTile, prev.powerupsUsedCount);

    // Upload the previous run only when signed in with Google or Email (no guest submissions)
    if (
      prev.score > 0 &&
      isSignedInRef.current &&
      isLeaderboardConfigured() &&
      lastUploadedKeyRef.current !== runKey
    ) {
      lastUploadedKeyRef.current = runKey;
      void submitLeaderboardScore({
        score: prev.score,
        maxTile: prevMaxTile,
        usedPowerups: prev.powerupsUsedCount,
      });
    }

    lastUploadedKeyRef.current = null;
    clearPendingTimers();
    removePendingTilesRef.current = null;
    pendingWinRef.current = false;
    pendingGameOverRef.current = false;

    const initial = initBoard();
    setTiles(initial.tiles);
    setNextId(initial.nextId);
    setScore(0);
    setStatus('PLAYING');
    setWonAcknowledged(false);
    setUndoHistory([]);
    setPowerups({ ...INITIAL_POWERUPS });
    setPowerupsUsedCount(0);
    setActivePowerup(null);
    setSwapFirstTileId(null);
    setPowerupNotice(null);
    setUnlockedFlash({});
    setIsGameOverDismissed(false);
    localStorage.removeItem(STORAGE_KEY_STATE);
  }, [clearPendingTimers]);

  const { maxTile, activeTileCount } = useMemo(() => {
    let max = 2;
    let count = 0;
    for (const t of tiles) {
      if (!t.deleted && !t.removing) {
        count++;
        if (t.value > max) max = t.value;
      }
    }
    return { maxTile: max, activeTileCount: count };
  }, [tiles]);

  return {
    tiles,
    score,
    bestScore,
    maxTile,
    status,
    wonAcknowledged,
    scorePopups,
    powerups,
    powerupsUsedCount,
    activePowerup,
    swapFirstTileId,
    powerupNotice,
    unlockedFlash,
    canUndo: powerups.undo > 0 && undoHistory.length > 0,
    canUseSwap: powerups.swap > 0 && activeTileCount >= 2,
    canUseRemove: powerups.remove > 0 && activeTileCount > 0,
    showGameOverModal: status === 'GAME_OVER' && !isGameOverDismissed,
    isGameOverRescuing: status === 'GAME_OVER' && isGameOverDismissed,
    move,
    undo,
    togglePowerup,
    cancelPowerup,
    handleTileClick,
    dismissGameOverForPowerup,
    reopenGameOver,
    continueGame,
    restart,
    markRunUploaded,
    syncAccountState,
  };
}
