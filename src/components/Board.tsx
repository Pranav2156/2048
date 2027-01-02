import React, { memo, useState, useEffect, useMemo, useRef } from 'react';
import { Direction, PowerupType, Tile } from '../types';
import { TileView } from './TileView';
import { useTouchGesture } from '../hooks/useTouchGesture';

interface BoardProps {
  tiles: Tile[];
  activePowerup: PowerupType | null;
  swapFirstTileId: number | null;
  onSwipe: (dir: Direction) => void;
  onTileClick: (tileId: number) => void;
}

const GRID_CELL_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

const BackgroundGrid = memo(() => (
  <div className="grid-background">
    {GRID_CELL_INDICES.map((i) => (
      <div key={i} className="grid-cell" />
    ))}
  </div>
));
BackgroundGrid.displayName = 'BackgroundGrid';

export const Board: React.FC<BoardProps> = memo(({
  tiles,
  activePowerup,
  swapFirstTileId,
  onSwipe,
  onTileClick,
}) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const isTargeting = activePowerup !== null;

  useTouchGesture({
    targetRef: boardRef,
    onSwipe,
    enabled: !isTargeting,
  });

  const [hoveredValue, setHoveredValue] = useState<number | null>(null);

  useEffect(() => {
    if (activePowerup !== 'REMOVE') {
      setHoveredValue(null);
    }
  }, [activePowerup]);

  // Maintain monotonic DOM ordering by persistent tile.id without copying if already sorted
  const sortedTiles = useMemo(() => {
    for (let i = 1; i < tiles.length; i++) {
      if (tiles[i].id < tiles[i - 1].id) {
        return [...tiles].sort((a, b) => a.id - b.id);
      }
    }
    return tiles;
  }, [tiles]);

  return (
    <div
      ref={boardRef}
      className={`board-container ${isTargeting ? 'board-targeting' : ''} ${
        activePowerup === 'REMOVE' ? 'board-targeting-remove' : ''
      }`}
      tabIndex={0}
      role="region"
      aria-label="2048 Game Board"
    >
      <BackgroundGrid />

      {/* Dynamic Animated Tiles */}
      <div className="tiles-container">
        {sortedTiles.map((tile) => {
          const isInteractive = isTargeting && !tile.deleted && !tile.removing;
          return (
            <TileView
              key={tile.id}
              tile={tile}
              isInteractive={isInteractive}
              isSelected={activePowerup === 'SWAP' && tile.id === swapFirstTileId}
              isMatchHighlighted={
                activePowerup === 'REMOVE' && hoveredValue !== null && tile.value === hoveredValue
              }
              onSelect={isInteractive ? onTileClick : undefined}
              onHover={activePowerup === 'REMOVE' ? setHoveredValue : undefined}
            />
          );
        })}
      </div>
    </div>
  );
});

Board.displayName = 'Board';
