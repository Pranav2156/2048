import React from 'react';
import { RestartIcon3D, UndoIcon3D, SwapIcon3D, FrownIcon3D } from './Icons3D';

interface GameOverModalProps {
  score: number;
  bestScore: number;
  canUndo: boolean;
  hasBoardPowerup: boolean;
  onRestart: () => void;
  onUndo: () => void;
  onUsePowerup: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  score,
  bestScore,
  canUndo,
  hasBoardPowerup,
  onRestart,
  onUndo,
  onUsePowerup,
}) => {
  const isNewBest = score >= bestScore && score > 0;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
      <div className="modal-card modal-pop">
        <div className="modal-icon-badge game-over-badge">
          <FrownIcon3D size={44} />
        </div>

        <h2 id="game-over-title" className="modal-title">
          Game Over!
        </h2>

        <p className="modal-subtitle">
          No more legal moves left on the grid.
          {isNewBest && (
            <span className="modal-new-best"> 🏆 That&apos;s a brand new high score!</span>
          )}
        </p>

        <div className="modal-stats">
          <div className="modal-stat-box">
            <span className="modal-stat-label">Final Score</span>
            <span className="modal-stat-val">{score.toLocaleString()}</span>
          </div>
          <div className="modal-stat-box">
            <span className="modal-stat-label">Best Score</span>
            <span className="modal-stat-val">{bestScore.toLocaleString()}</span>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn btn-primary btn-lg" onClick={onRestart} autoFocus>
            <RestartIcon3D size={20} />
            <span>Try Again</span>
          </button>

          {canUndo && (
            <button className="btn btn-secondary btn-lg" onClick={onUndo}>
              <UndoIcon3D size={20} />
              <span>Undo</span>
            </button>
          )}

          {hasBoardPowerup && (
            <button className="btn btn-secondary btn-lg" onClick={onUsePowerup}>
              <SwapIcon3D size={20} />
              <span>Power-Up</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
