import React, { useState, useEffect, useRef } from 'react';
import { Direction, PowerupType, Tile } from '../types';
import { TileView } from './TileView';
import { useTouchGesture } from '../hooks/useTouchGesture';

interface BoardProps {
  tiles: Tile[];
  activePowerup: PowerupType | null;
  swapFirstTileId: number | null;
  onSwipe: (dir: Direction) => void;
  onSlideEnd: () => void;
  onTileClick: (tileId: number) => void;
}

export const Board: React.FC<BoardProps> = ({
  tiles,
  activePowerup,
  swapFirstTileId,
  onSwipe,
  onSlideEnd,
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

  const handleTransitionEnd = (e: React.TransitionEvent<HTMLDivElement>) => {
    if (
      e.propertyName === 'transform' &&
      e.target instanceof HTMLElement &&
      e.target.classList.contains('tile')
    ) {
      onSlideEnd();
    }
  };

  // 16 background grid slots
  const backgroundCells = Array.from({ length: 16 }, (_, i) => i);

  // Maintain monotonic DOM ordering by persistent tile.id so CSS transitions never cancel
  const sortedTiles = [...tiles].sort((a, b) => a.id - b.id);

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
      {/* Background empty grid cells */}
      <div className="grid-background">
        {backgroundCells.map((i) => (
          <div key={`cell-${i}`} className="grid-cell" />
        ))}
      </div>

      {/* Dynamic Animated Tiles */}
      <div className="tiles-container" onTransitionEnd={handleTransitionEnd}>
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
              onSelect={onTileClick}
              onHover={activePowerup === 'REMOVE' ? setHoveredValue : undefined}
            />
          );
        })}
      </div>
    </div>
  );
};
