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
  tiles: Tile[]; // Single unified render list: moving survivors + sliding deleted sources + merged droplets + spawned tile
  scoreGained: number;
  nextId: number;
  has2048: boolean;
  rewards: MilestoneRewards;
}

/**
 * Exact contact millisecond along our 130ms cubic-bezier(0.36, 0.05, 0.36, 1) glide
 * where source droplets visually touch & coalesce cleanly on the GPU compositor thread.
 */
export function getMergeTouchMs(pairDistance: number): number {
  if (pairDistance <= 1) return 65;
  if (pairDistance === 2) return 82;
  return 92;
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
export function spawnRandomTile(
  tiles: Tile[],
  nextId: number,
  animDelayMs = 0
): { tile: Tile | null; nextId: number } {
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
    animDelayMs,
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
 * Executes a move in ONE single deterministic pass (matching play2048.co architecture):
 * sliding survivors, sliding source pairs (`deleted`), timed droplet merges (`animDelayMs`),
 * impact collisions, and spawned tile are all committed once and executed purely on GPU compositor.
 */
export function executeMove(
  currentTiles: Tile[],
  direction: Direction,
  initialNextId: number,
  impactParity = 0
): MoveOutcome {
  const activeTiles = currentTiles.filter((t) => !t.deleted && !t.removing);
  let nextId = initialNextId;
  let scoreGained = 0;
  let moved = false;
  let has2048 = false;
  let undoEarned = 0;
  let swapEarned = 0;
  let removeEarned = 0;

  const resultTiles: Tile[] = [];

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
    let lineHadMotion = false;

    for (let i = 0; i < lineTiles.length; i++) {
      const current = lineTiles[i];
      const next = lineTiles[i + 1];

      if (next && current.value === next.value) {
        const targetRow = isHorizontal ? primary : targetSecondary;
        const targetCol = isHorizontal ? targetSecondary : primary;

        const distCurrent = Math.abs(current.row - targetRow) + Math.abs(current.col - targetCol);
        const distNext = Math.abs(next.row - targetRow) + Math.abs(next.col - targetCol);
        const touchMs = getMergeTouchMs(Math.max(distCurrent, distNext));

        const mergedValue = current.value * 2;
        scoreGained += mergedValue;
        moved = true;
        lineHadMotion = true;

        if (mergedValue === 2048) has2048 = true;
        if (mergedValue === 128) undoEarned++;
        else if (mergedValue === 256) swapEarned++;
        else if (mergedValue === 512) removeEarned++;

        // Both constituent tiles retain persistent IDs and slide into target together,
        // fading right as the fused droplet emerges on top at exact touchMs
        resultTiles.push({
          ...current,
          row: targetRow,
          col: targetCol,
          deleted: true,
          isNew: false,
          isMerged: false,
          animDelayMs: touchMs,
          impactDir: undefined,
        });

        resultTiles.push({
          ...next,
          row: targetRow,
          col: targetCol,
          deleted: true,
          isNew: false,
          isMerged: false,
          animDelayMs: touchMs,
          impactDir: undefined,
        });

        // Newly merged droplet tile emerges seamlessly at exact contact moment (touchMs)
        resultTiles.push({
          id: nextId++,
          value: mergedValue,
          row: targetRow,
          col: targetCol,
          isMerged: true,
          isNew: false,
          animDelayMs: touchMs,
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

        const movedTile: Tile = {
          ...current,
          row: targetRow,
          col: targetCol,
          isNew: false,
          isMerged: false,
          animDelayMs: didTileMove ? 112 : 0,
          impactDir: didTileMove ? direction : undefined,
          impactParity: didTileMove ? impactParity : undefined,
        };

        // Mark preceding stationary non-merged tile if this moving tile collided into it
        if (didTileMove && resultTiles.length > 0 && lineHadMotion) {
          const prevTile = resultTiles[resultTiles.length - 1];
          const isSameLineAhead = isHorizontal
            ? prevTile.row === targetRow && Math.abs(prevTile.col - targetCol) === 1
            : prevTile.col === targetCol && Math.abs(prevTile.row - targetRow) === 1;
          if (isSameLineAhead && !prevTile.deleted && !prevTile.isMerged && !prevTile.impactDir) {
            prevTile.impactDir = direction;
            prevTile.animDelayMs = 112;
            prevTile.impactParity = impactParity;
          }
        }

        resultTiles.push(movedTile);
        targetSecondary += step;
      }
    }
  }

  if (!moved) {
    return {
      moved: false,
      tiles: currentTiles,
      scoreGained: 0,
      nextId: initialNextId,
      has2048: false,
      rewards: { undoEarned: 0, swapEarned: 0, removeEarned: 0 },
    };
  }

  const spawnRes = spawnRandomTile(resultTiles, nextId, 110);
  if (spawnRes.tile) {
    resultTiles.push(spawnRes.tile);
    nextId = spawnRes.nextId;
  }

  // Strictly maintain monotonic ID order so React never scrambles DOM nodes via insertBefore
  resultTiles.sort((a, b) => a.id - b.id);

  return {
    moved: true,
    tiles: resultTiles,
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
      animDelayMs: undefined,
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
