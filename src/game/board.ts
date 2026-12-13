import { Direction, PowerupCounts, Tile } from '../types';

export const BOARD_SIZE = 4;
export const MAX_POWERUP_CHARGES = 2;

export interface MilestoneRewards {
  undoEarned: number;
  swapEarned: number;
  removeEarned: number;
}

export interface MoveOutcome {
  moved: boolean;
  slidingTiles: Tile[];
  mergedTiles: Tile[];
  scoreGained: number;
  nextId: number;
  has2048: boolean;
  rewards: MilestoneRewards;
}

/**
 * Computes updated powerup charges after earning rewards (strictly capped at 2 each).
 */
export function applyMilestoneRewards(
  current: PowerupCounts,
  rewards: MilestoneRewards
): PowerupCounts {
  return {
    undo: Math.min(MAX_POWERUP_CHARGES, current.undo + rewards.undoEarned),
    swap: Math.min(MAX_POWERUP_CHARGES, current.swap + rewards.swapEarned),
    remove: Math.min(MAX_POWERUP_CHARGES, current.remove + rewards.removeEarned),
  };
}

/**
 * Returns a 4x4 matrix of active tiles (excluding deleted/removing ones).
 */
export function getBoardMatrix(tiles: Tile[]): (Tile | null)[][] {
  const matrix: (Tile | null)[][] = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null)
  );

  for (const tile of tiles) {
    if (!tile.deleted && !tile.removing) {
      matrix[tile.row][tile.col] = tile;
    }
  }

  return matrix;
}

/**
 * Spawns a new tile in a random unoccupied cell.
 */
export function spawnRandomTile(tiles: Tile[], nextId: number): { tile: Tile | null; nextId: number } {
  const matrix = getBoardMatrix(tiles);
  const emptyCells: { r: number; c: number }[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!matrix[r][c]) {
        emptyCells.push({ r, c });
      }
    }
  }

  if (emptyCells.length === 0) {
    return { tile: null, nextId };
  }

  const chosen = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  const value = Math.random() < 0.9 ? 2 : 4;

  const newTile: Tile = {
    id: nextId,
    value,
    row: chosen.r,
    col: chosen.c,
    isNew: true,
  };

  return { tile: newTile, nextId: nextId + 1 };
}

/**
 * Initializes a new board with 2 random tiles.
 */
export function initBoard(): { tiles: Tile[]; nextId: number } {
  let nextId = 1;
  const tiles: Tile[] = [];

  const first = spawnRandomTile(tiles, nextId);
  if (first.tile) {
    tiles.push(first.tile);
    nextId = first.nextId;
  }

  const second = spawnRandomTile(tiles, nextId);
  if (second.tile) {
    tiles.push(second.tile);
    nextId = second.nextId;
  }

  return { tiles, nextId };
}

/**
 * Executes a move in the given direction.
 * Preserves persistent tile IDs and monotonic ordering for silky GPU sliding transitions.
 */
export function executeMove(
  currentTiles: Tile[],
  direction: Direction,
  initialNextId: number
): MoveOutcome {
  const activeTiles = currentTiles.filter((t) => !t.deleted && !t.removing);
  let nextId = initialNextId;
  let scoreGained = 0;
  let moved = false;
  let has2048 = false;
  let undoEarned = 0;
  let swapEarned = 0;
  let removeEarned = 0;

  const slidingResult: Tile[] = [];
  const mergedResult: Tile[] = [];

  const isHorizontal = direction === 'LEFT' || direction === 'RIGHT';
  const isForward = direction === 'RIGHT' || direction === 'DOWN';

  for (let primary = 0; primary < BOARD_SIZE; primary++) {
    const lineTiles = activeTiles.filter((t) =>
      isHorizontal ? t.row === primary : t.col === primary
    );

    lineTiles.sort((a, b) => {
      const posA = isHorizontal ? a.col : a.row;
      const posB = isHorizontal ? b.col : b.row;
      return isForward ? posB - posA : posA - posB;
    });

    let targetSecondary = isForward ? BOARD_SIZE - 1 : 0;
    const step = isForward ? -1 : 1;

    // Track last stationary/non-merged tile ahead so if an incoming tile collides into it,
    // both receive a physical impact bounce reaction.
    let lineHadMotion = false;

    for (let i = 0; i < lineTiles.length; i++) {
      const current = lineTiles[i];
      const next = lineTiles[i + 1];

      if (next && current.value === next.value) {
        const targetRow = isHorizontal ? primary : targetSecondary;
        const targetCol = isHorizontal ? targetSecondary : primary;

        const mergedValue = current.value * 2;
        scoreGained += mergedValue;
        moved = true;
        lineHadMotion = true;

        if (mergedValue === 2048) has2048 = true;
        if (mergedValue === 128) undoEarned++;
        else if (mergedValue === 256) swapEarned++;
        else if (mergedValue === 512) removeEarned++;

        // Phase 1: both tiles slide cleanly to target
        slidingResult.push({
          ...current,
          row: targetRow,
          col: targetCol,
          isNew: false,
          isMerged: false,
          impactDir: undefined,
        });

        slidingResult.push({
          ...next,
          row: targetRow,
          col: targetCol,
          deleted: true,
          isNew: false,
          isMerged: false,
          impactDir: undefined,
        });

        // Phase 2: survivor upgrades cleanly to mergedValue & triggers droplet merge
        mergedResult.push({
          ...current,
          row: targetRow,
          col: targetCol,
          value: mergedValue,
          isMerged: true,
          isNew: false,
          impactDir: undefined,
        });

        i++;
        targetSecondary += step;
      } else {
        const targetRow = isHorizontal ? primary : targetSecondary;
        const targetCol = isHorizontal ? targetSecondary : primary;
        const didTileMove = current.row !== targetRow || current.col !== targetCol;

        if (didTileMove) {
          moved = true;
          lineHadMotion = true;
        }

        // Sliding tile hits board edge or blocking tile -> impact bounce in swipe direction!
        // Stationary lead tile at edge doesn't bounce unless a moving tile hits it (handled below).
        const slidingTile: Tile = {
          ...current,
          row: targetRow,
          col: targetCol,
          isNew: false,
          isMerged: false,
          impactDir: undefined,
        };

        const settledTile: Tile = {
          ...slidingTile,
          impactDir: didTileMove ? direction : undefined,
        };

        // Mark preceding stationary non-merged tile ahead if this moving tile collided into it
        if (didTileMove && mergedResult.length > 0 && lineHadMotion) {
          const prevTile = mergedResult[mergedResult.length - 1];
          const isSameLineAhead = isHorizontal
            ? prevTile.row === targetRow && Math.abs(prevTile.col - targetCol) === 1
            : prevTile.col === targetCol && Math.abs(prevTile.row - targetRow) === 1;
          if (isSameLineAhead && !prevTile.isMerged && !prevTile.impactDir) {
            prevTile.impactDir = direction;
          }
        }

        slidingResult.push(slidingTile);
        mergedResult.push(settledTile);

        targetSecondary += step;
      }
    }
  }

  if (!moved) {
    return {
      moved: false,
      slidingTiles: currentTiles,
      mergedTiles: currentTiles,
      scoreGained: 0,
      nextId: initialNextId,
      has2048: false,
      rewards: { undoEarned: 0, swapEarned: 0, removeEarned: 0 },
    };
  }

  const spawnRes = spawnRandomTile(mergedResult, nextId);
  if (spawnRes.tile) {
    mergedResult.push(spawnRes.tile);
    nextId = spawnRes.nextId;
  }

  // Strictly maintain monotonic ID order so React never scrambles DOM nodes via insertBefore
  slidingResult.sort((a, b) => a.id - b.id);
  mergedResult.sort((a, b) => a.id - b.id);

  return {
    moved: true,
    slidingTiles: slidingResult,
    mergedTiles: mergedResult,
    scoreGained,
    nextId,
    has2048,
    rewards: { undoEarned, swapEarned, removeEarned },
  };
}

/**
 * Clean up deleted/removing tiles and reset animation flags.
 */
export function purgeDeletedTiles(tiles: Tile[]): Tile[] {
  return tiles
    .filter((t) => !t.deleted && !t.removing)
    .map((t) => ({
      ...t,
      isNew: false,
      isMerged: false,
      impactDir: undefined,
    }));
}

/**
 * Checks if there are any valid moves remaining on the board.
 */
export function canMove(tiles: Tile[]): boolean {
  const active = tiles.filter((t) => !t.deleted && !t.removing);
  if (active.length < BOARD_SIZE * BOARD_SIZE) {
    return true;
  }

  const matrix = getBoardMatrix(tiles);

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const tile = matrix[r][c];
      if (!tile) return true;

      if (c < BOARD_SIZE - 1 && matrix[r][c + 1]?.value === tile.value) {
        return true;
      }
      if (r < BOARD_SIZE - 1 && matrix[r + 1][c]?.value === tile.value) {
        return true;
      }
    }
  }

  return false;
}
