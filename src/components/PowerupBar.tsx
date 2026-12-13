import React, { memo } from 'react';
import { PowerupCounts, PowerupType } from '../types';
import { UndoIcon3D, SwapIcon3D, RemoveTilesIcon3D, CloseIcon3D } from './Icons3D';

interface PowerupBarProps {
  powerups: PowerupCounts;
  activePowerup: PowerupType | null;
  canUndo: boolean;
  canUseSwap: boolean;
  canUseRemove: boolean;
  hasFirstSwapTile: boolean;
  powerupNotice: string | null;
  unlockedFlash: Partial<Record<'undo' | 'swap' | 'remove', boolean>>;
  isGameOverRescuing: boolean;
  onUndo: () => void;
  onTogglePowerup: (type: PowerupType) => void;
  onCancelPowerup: () => void;
  onReopenGameOver: () => void;
}

const MAX_CHARGES = 2;

const ChargePips: React.FC<{ count: number }> = ({ count }) => (
  <span className="powerup-pips" aria-hidden="true">
    {Array.from({ length: MAX_CHARGES }, (_, idx) => (
      <span key={idx} className={`powerup-pip ${idx < count ? 'filled' : ''}`} />
    ))}
  </span>
);

export const PowerupBar: React.FC<PowerupBarProps> = memo(({
  powerups,
  activePowerup,
  canUndo,
  canUseSwap,
  canUseRemove,
  hasFirstSwapTile,
  powerupNotice,
  unlockedFlash,
  isGameOverRescuing,
  onUndo,
  onTogglePowerup,
  onCancelPowerup,
  onReopenGameOver,
}) => {
  return (
    <div className="powerup-bar-wrap">
      <div className="powerup-grid" role="toolbar" aria-label="Power-ups">
        {/* Undo Power-Up: Unlock every 128 tile (Max 2) */}
        <button
          type="button"
          className={`powerup-btn ${unlockedFlash.undo ? 'powerup-unlocked' : ''}`}
          onClick={onUndo}
          disabled={!canUndo}
          title={
            powerups.undo === 0
              ? 'Create a 128 tile to earn Undo (max 2)'
              : `Undo last move (${powerups.undo}/2)`
          }
          aria-label={`Undo, ${powerups.undo} of 2 charges`}
        >
          <div className="powerup-top-row">
            <UndoIcon3D size={19} />
            <ChargePips count={powerups.undo} />
          </div>
          <span className="powerup-name">Undo</span>
          <span className="powerup-sub">
            {powerups.undo === 0 ? 'Make 128' : `${powerups.undo}/2 left`}
          </span>
        </button>

        {/* Swap Power-Up: Unlock every 256 tile (Max 2) */}
        <button
          type="button"
          className={`powerup-btn ${activePowerup === 'SWAP' ? 'active' : ''} ${
            unlockedFlash.swap ? 'powerup-unlocked' : ''
          }`}
          onClick={() => onTogglePowerup('SWAP')}
          disabled={!canUseSwap && activePowerup !== 'SWAP'}
          aria-pressed={activePowerup === 'SWAP'}
          title={
            powerups.swap === 0
              ? 'Create a 256 tile to earn Swap (max 2)'
              : `Swap any 2 tiles (${powerups.swap}/2)`
          }
          aria-label={`Swap two tiles, ${powerups.swap} of 2 charges`}
        >
          <div className="powerup-top-row">
            <SwapIcon3D size={19} />
            <ChargePips count={powerups.swap} />
          </div>
          <span className="powerup-name">Swap</span>
          <span className="powerup-sub">
            {powerups.swap === 0 ? 'Make 256' : `${powerups.swap}/2 left`}
          </span>
        </button>

        {/* Remove All Same Number Power-Up: Unlock every 512 tile (Max 2) */}
        <button
          type="button"
          className={`powerup-btn ${activePowerup === 'REMOVE' ? 'active' : ''} ${
            unlockedFlash.remove ? 'powerup-unlocked' : ''
          }`}
          onClick={() => onTogglePowerup('REMOVE')}
          disabled={!canUseRemove && activePowerup !== 'REMOVE'}
          aria-pressed={activePowerup === 'REMOVE'}
          title={
            powerups.remove === 0
              ? 'Create a 512 tile to eliminate all tiles of a number (max 2)'
              : `Remove all tiles of the same number (${powerups.remove}/2)`
          }
          aria-label={`Remove all tiles of same number, ${powerups.remove} of 2 charges`}
        >
          <div className="powerup-top-row">
            <RemoveTilesIcon3D size={19} />
            <ChargePips count={powerups.remove} />
          </div>
          <span className="powerup-name">Remove #</span>
          <span className="powerup-sub">
            {powerups.remove === 0 ? 'Make 512' : `${powerups.remove}/2 left`}
          </span>
        </button>
      </div>

      {/* Interactive Power-Up Targeting Banner / Unlock Toast */}
      {activePowerup && (
        <div className={`powerup-banner ${activePowerup === 'SWAP' ? 'banner-swap' : 'banner-remove'}`}>
          <span>
            {activePowerup === 'SWAP'
              ? hasFirstSwapTile
                ? 'Now tap a second tile to swap positions'
                : 'Tap the first tile you want to swap'
              : 'Tap any tile to remove ALL tiles of that number'}
          </span>
          <button
            type="button"
            className="powerup-cancel-btn"
            onClick={onCancelPowerup}
            aria-label="Cancel power-up"
          >
            <CloseIcon3D size={13} />
            <span>Cancel</span>
          </button>
        </div>
      )}

      {!activePowerup && isGameOverRescuing && (
        <div className="powerup-banner banner-rescue">
          <span>Select Undo, Swap, or Remove # above to rescue this board</span>
          <button
            type="button"
            className="powerup-cancel-btn"
            onClick={onReopenGameOver}
          >
            <span>Summary</span>
          </button>
        </div>
      )}

      {!activePowerup && !isGameOverRescuing && powerupNotice && (
        <div className="powerup-toast" role="status">
          {powerupNotice}
        </div>
      )}
    </div>
  );
});

PowerupBar.displayName = 'PowerupBar';
