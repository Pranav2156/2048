import { Direction, Tile } from '../types';

export const BOARD_SIZE = 4;

export interface MergeEvent {
  impactMs: number;
  targetId: number;
  absorbedId: number;
  mergedValue: number;
}

export interface MoveOutcome {
  moved: boolean;
  slidingTiles: Tile[];
  mergedTiles: Tile[];
  mergeEvents: MergeEvent[];
  spawnedTile: Tile | null;
  spawnDelayMs: number;
  cleanupDelayMs: number;
  scoreGained: number;
  nextId: number;
  has2048: boolean;
}

/**
 * Physical distance-scaled slide duration (ms) so short 1-cell slides feel crisp
 * and long 3-cell slides glide gracefully across the board.
 */
export function getSlideDurationMs(distance: number): number {
  if (distance <= 0) return 0;
  if (distance === 1) return 85;
  if (distance === 2) return 115;
  return 145;
}

/**
 * Exact collision time (ms) along our easeOutQuad curve where merging tiles visually
 * close together & touch (~91-93% travel), eliminating pre-merge hesitation.
 */
export function getMergeImpactMs(distance: number): number {
  if (distance <= 1) return 60;
  if (distance === 2) return 88;
  return 112;
}

/**
 * Returns a 4x4 matrix of active tiles (excluding deleted ones).
 */
export function getBoardMatrix(tiles: Tile[]): (Tile | null)[][] {
  const matrix: (Tile | null)[][] = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null)
  );

  for (const tile of tiles) {
    if (!tile.deleted) {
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
 * Accurately tracks positions, animations, merges, and scores.
 */
export function executeMove(
  currentTiles: Tile[],
  direction: Direction,
  initialNextId: number
): MoveOutcome {
  // Only work with active tiles for calculating the move
  const activeTiles = currentTiles.filter((t) => !t.deleted);
  let nextId = initialNextId;
  let scoreGained = 0;
  let moved = false;
  let has2048 = false;

  const slidingResult: Tile[] = [];
  const mergedResult: Tile[] = [];
  const mergeEvents: MergeEvent[] = [];
  let maxMoveDistance = 0;

  // Determine iteration order based on direction
  const isHorizontal = direction === 'LEFT' || direction === 'RIGHT';
  const isForward = direction === 'RIGHT' || direction === 'DOWN';

  for (let primary = 0; primary < BOARD_SIZE; primary++) {
    // Collect tiles in the current line (row or column)
    const lineTiles = activeTiles.filter((t) =>
      isHorizontal ? t.row === primary : t.col === primary
    );

    // Sort by secondary coordinate
    lineTiles.sort((a, b) => {
      const posA = isHorizontal ? a.col : a.row;
      const posB = isHorizontal ? b.col : b.row;
      return isForward ? posB - posA : posA - posB;
    });

    let targetSecondary = isForward ? BOARD_SIZE - 1 : 0;
    const step = isForward ? -1 : 1;

    for (let i = 0; i < lineTiles.length; i++) {
      const current = lineTiles[i];
      const next = lineTiles[i + 1];

      // Check if current tile can merge with next tile
      if (next && current.value === next.value) {
        const targetRow = isHorizontal ? primary : targetSecondary;
        const targetCol = isHorizontal ? targetSecondary : primary;

        const distCurrent = Math.abs(current.row - targetRow) + Math.abs(current.col - targetCol);
        const distNext = Math.abs(next.row - targetRow) + Math.abs(next.col - targetCol);
        const pairDistance = Math.max(distCurrent, distNext);

        if (distCurrent > 0 || distNext > 0) {
          moved = true;
        }

        maxMoveDistance = Math.max(maxMoveDistance, pairDistance);

        const mergedValue = current.value * 2;
        scoreGained += mergedValue;
        moved = true;

        if (mergedValue === 2048) {
          has2048 = true;
        }

        // Phase 1 (Sliding): current slides to target, next slides into target on top
        slidingResult.push({
          ...current,
          row: targetRow,
          col: targetCol,
          isNew: false,
          isMerged: false,
          absorbed: false,
          moveDistance: distCurrent,
        });

        slidingResult.push({
          ...next,
          row: targetRow,
          col: targetCol,
          deleted: true,
          absorbed: false,
          isNew: false,
          isMerged: false,
          moveDistance: distNext,
        });

        // Final merged state: current retains its identity and upgrades to mergedValue
        mergedResult.push({
          ...current,
          row: targetRow,
          col: targetCol,
          value: mergedValue,
          isMerged: true,
          isNew: false,
          absorbed: false,
          moveDistance: distCurrent,
        });

        mergeEvents.push({
          impactMs: getMergeImpactMs(pairDistance),
          targetId: current.id,
          absorbedId: next.id,
          mergedValue,
        });

        // Skip the merged tile
        i++;
        targetSecondary += step;
      } else {
        // No merge, just slide to targetSecondary
        const targetRow = isHorizontal ? primary : targetSecondary;
        const targetCol = isHorizontal ? targetSecondary : primary;
        const distCurrent = Math.abs(current.row - targetRow) + Math.abs(current.col - targetCol);

        if (distCurrent > 0) {
          moved = true;
        }

        maxMoveDistance = Math.max(maxMoveDistance, distCurrent);

        const movedTile: Tile = {
          ...current,
          row: targetRow,
          col: targetCol,
          isNew: false,
          isMerged: false,
          absorbed: false,
          moveDistance: distCurrent,
        };

        slidingResult.push(movedTile);
        mergedResult.push(movedTile);

        targetSecondary += step;
      }
    }
  }

  // If nothing moved, return original state
  if (!moved) {
    return {
      moved: false,
      slidingTiles: currentTiles,
      mergedTiles: currentTiles,
      mergeEvents: [],
      spawnedTile: null,
      spawnDelayMs: 0,
      cleanupDelayMs: 0,
      scoreGained: 0,
      nextId: initialNextId,
      has2048: false,
    };
  }

  // Spawn a new tile once slides settle
  const spawnRes = spawnRandomTile(mergedResult, nextId);
  if (spawnRes.tile) {
    mergedResult.push(spawnRes.tile);
    nextId = spawnRes.nextId;
  }

  // Ensure stable ID ordering so React reconciler never scrambles DOM nodes
  slidingResult.sort((a, b) => a.id - b.id);
  mergedResult.sort((a, b) => a.id - b.id);

  const spawnDelayMs = getMergeImpactMs(maxMoveDistance);
  const cleanupDelayMs = getSlideDurationMs(maxMoveDistance) + 35;

  return {
    moved: true,
    slidingTiles: slidingResult,
    mergedTiles: mergedResult,
    mergeEvents,
    spawnedTile: spawnRes.tile,
    spawnDelayMs,
    cleanupDelayMs,
    scoreGained,
    nextId,
    has2048,
  };
}

/**
 * Clean up deleted tiles and reset animation flags after animation finishes.
 */
export function purgeDeletedTiles(tiles: Tile[]): Tile[] {
  return tiles
    .filter((t) => !t.deleted)
    .map((t) => ({
      ...t,
      isNew: false,
      isMerged: false,
      absorbed: false,
      moveDistance: 0,
    }));
}

/**
 * Checks if there are any valid moves remaining on the board.
 */
export function canMove(tiles: Tile[]): boolean {
  const active = tiles.filter((t) => !t.deleted);
  if (active.length < BOARD_SIZE * BOARD_SIZE) {
    return true; // There are empty cells
  }

  const matrix = getBoardMatrix(tiles);

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const tile = matrix[r][c];
      if (!tile) return true;

      // Check right neighbor
      if (c < BOARD_SIZE - 1 && matrix[r][c + 1]?.value === tile.value) {
        return true;
      }
      // Check down neighbor
      if (r < BOARD_SIZE - 1 && matrix[r + 1][c]?.value === tile.value) {
        return true;
      }
    }
  }

  return false;
}
