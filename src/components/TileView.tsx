import React, { memo } from 'react';
import { Tile } from '../types';

interface TileViewProps {
  tile: Tile;
  isInteractive?: boolean;
  isSelected?: boolean;
  isMatchHighlighted?: boolean;
  onSelect?: (id: number) => void;
  onHover?: (value: number | null) => void;
}

function areTilePropsEqual(prev: TileViewProps, next: TileViewProps): boolean {
  const a = prev.tile;
  const b = next.tile;
  return (
    a.id === b.id &&
    a.value === b.value &&
    a.row === b.row &&
    a.col === b.col &&
    a.isNew === b.isNew &&
    a.isMerged === b.isMerged &&
    a.deleted === b.deleted &&
    a.removing === b.removing &&
    a.animDelayMs === b.animDelayMs &&
    a.impactDir === b.impactDir &&
    a.impactParity === b.impactParity &&
    prev.isInteractive === next.isInteractive &&
    prev.isSelected === next.isSelected &&
    prev.isMatchHighlighted === next.isMatchHighlighted &&
    prev.onSelect === next.onSelect &&
    prev.onHover === next.onHover
  );
}

export const TileView: React.FC<TileViewProps> = memo(
  ({
    tile,
    isInteractive = false,
    isSelected = false,
    isMatchHighlighted = false,
    onSelect,
    onHover,
  }) => {
    const {
      id,
      value,
      row,
      col,
      isNew,
      isMerged,
      deleted,
      removing,
      animDelayMs,
      impactDir,
      impactParity,
    } = tile;

    const valueClass = value <= 2048 ? `tile-${value}` : 'tile-super';

    const digits = value.toString().length;
    let fontScaleClass = 'tile-font-lg';
    if (digits === 3) fontScaleClass = 'tile-font-md';
    else if (digits === 4) fontScaleClass = 'tile-font-sm';
    else if (digits >= 5) fontScaleClass = 'tile-font-xs';

    const statusClass = removing
      ? 'tile-removing'
      : deleted
      ? 'tile-deleted'
      : isNew
      ? 'tile-new tile-appear'
      : isMerged
      ? 'tile-merged tile-pop'
      : impactDir
      ? `tile-impact-${impactDir}-${impactParity ?? 0}`
      : '';

    const interactiveClass = isInteractive ? 'tile-interactive' : '';
    const selectedClass = isSelected ? 'tile-selected' : '';
    const matchClass = isMatchHighlighted ? 'tile-match-highlight' : '';

    const positionClass = `tile-position-${row + 1}-${col + 1} tile-pos-${row}-${col}`;

    const cssVars =
      animDelayMs && animDelayMs > 0
        ? ({ '--tile-delay': `${animDelayMs}ms` } as React.CSSProperties)
        : undefined;

    return (
      <div
        className={`tile ${valueClass} ${fontScaleClass} ${positionClass} ${statusClass} ${interactiveClass} ${selectedClass} ${matchClass}`}
        style={cssVars}
        data-value={value}
        aria-label={`Tile ${value}`}
        onClick={isInteractive && onSelect ? () => onSelect(id) : undefined}
        onMouseEnter={isInteractive && onHover ? () => onHover(value) : undefined}
        onMouseLeave={isInteractive && onHover ? () => onHover(null) : undefined}
      >
        <div className="tile-inner">{value}</div>
      </div>
    );
  },
  areTilePropsEqual
);

TileView.displayName = 'TileView';
