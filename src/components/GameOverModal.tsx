import React, { useEffect, useRef, useState } from 'react';
import {
  RestartIcon3D,
  UndoIcon3D,
  SwapIcon3D,
  FrownIcon3D,
  TrophyIcon3D,
  CheckIcon3D,
} from './Icons3D';
import { UserAvatar } from './UserAvatar';
import {
  AccountProfile,
  SubmitScoreResult,
  getLeaderboardRunKey,
  isLeaderboardConfigured,
  isValidAlias,
  sanitizeAlias,
  submitLeaderboardScore,
  updateAccountProfile,
} from '../utils/leaderboard';

interface GameOverModalProps {
  score: number;
  bestScore: number;
  maxTile: number;
  powerupsUsedCount: number;
  account: AccountProfile;
  canUndo: boolean;
  hasBoardPowerup: boolean;
  onRestart: () => void;
  onUndo: () => void;
  onUsePowerup: () => void;
  onOpenLeaderboard: () => void;
  onOpenAccount: () => void;
  onScoreUploaded?: (runKey: string) => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  score,
  bestScore,
  maxTile,
  powerupsUsedCount,
  account,
  canUndo,
  hasBoardPowerup,
  onRestart,
  onUndo,
  onUsePowerup,
  onOpenLeaderboard,
  onOpenAccount,
  onScoreUploaded,
}) => {
  const isNewBest = score >= bestScore && score > 0;
  const configured = isLeaderboardConfigured();

  const [alias, setAlias] = useState<string>(() => account.alias);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [autoSaved, setAutoSaved] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const autoSubmitRef = useRef<{ key: string; promise: Promise<SubmitScoreResult> } | null>(null);

  useEffect(() => {
    if (account.isSignedIn && account.alias) {
      setAlias((prev) => prev || account.alias);
    } else if (!account.isSignedIn) {
      setAutoSaved(false);
      setFeedback(null);
      autoSubmitRef.current = null;
    }
  }, [account.isSignedIn, account.alias]);

  useEffect(() => {
    if (!configured || !account.isSignedIn || score <= 0) return;

    const runKey = `${account.uid}:${getLeaderboardRunKey(score, maxTile, powerupsUsedCount)}`;
    let cancelled = false;

    setSubmitting(true);
    setFeedback(null);

    if (!autoSubmitRef.current || autoSubmitRef.current.key !== runKey) {
      autoSubmitRef.current = {
        key: runKey,
        promise: submitLeaderboardScore({
          score,
          maxTile,
          usedPowerups: powerupsUsedCount,
        }),
      };
    }

    autoSubmitRef.current.promise
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setAutoSaved(false);
          setFeedback({ type: 'error', text: res.error || 'Could not auto-save score.' });
          autoSubmitRef.current = null;
        } else {
          const usedAlias = res.entry?.alias || account.alias;
          setAutoSaved(true);
          onScoreUploaded?.(getLeaderboardRunKey(score, maxTile, powerupsUsedCount));
          setFeedback({
            type: 'success',
            text: res.isNewBest
              ? `Auto-saved as "${usedAlias}" — new leaderboard record!`
              : `Auto-saved as "${usedAlias}". Your best (${res.entry?.score.toLocaleString()}) stays ranked.`,
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setAutoSaved(false);
        setFeedback({ type: 'error', text: 'Network error while auto-saving score.' });
        autoSubmitRef.current = null;
      })
      .finally(() => {
        if (!cancelled) setSubmitting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [configured, account.isSignedIn, account.uid, account.alias, score, maxTile, powerupsUsedCount, onScoreUploaded]);

  const handleSaveOrRetry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured || !account.isSignedIn || score <= 0 || submitting) return;

    const clean = sanitizeAlias(alias);
    if (!isValidAlias(clean)) {
      setFeedback({ type: 'error', text: 'Username must be 2–16 characters.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      if (autoSaved) {
        const res = await updateAccountProfile({ alias: clean });
        if (!res.ok) {
          setFeedback({ type: 'error', text: res.error || 'Could not update username.' });
        } else {
          setAlias(clean);
          setFeedback({
            type: 'success',
            text: `Updated leaderboard username to "${clean}"!`,
          });
        }
      } else {
        const res = await submitLeaderboardScore({
          alias: clean,
          score,
          maxTile,
          usedPowerups: powerupsUsedCount,
        });
        if (!res.ok) {
          setFeedback({ type: 'error', text: res.error || 'Could not save score.' });
        } else {
          setAlias(clean);
          setAutoSaved(true);
          onScoreUploaded?.(getLeaderboardRunKey(score, maxTile, powerupsUsedCount));
          setFeedback({
            type: 'success',
            text: `Saved score as "${res.entry?.alias || clean}"!`,
          });
        }
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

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

        {score > 0 && (
          <form className="gameover-submit-card" onSubmit={handleSaveOrRetry}>
            <div className="gameover-submit-top">
              <span className="gameover-submit-label">
                <UserAvatar
                  alias={account.isSignedIn ? account.alias || account.email : 'Guest'}
                  photoUrl={account.photoUrl}
                  size={18}
                />
                <span>Global Leaderboard</span>
              </span>
              <span className={`run-mode-pill ${powerupsUsedCount === 0 ? 'classic' : 'powerups'}`}>
                Max {maxTile} • {powerupsUsedCount === 0 ? 'Classic' : `⚡ ${powerupsUsedCount} used`}
              </span>
            </div>

            {!configured ? (
              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={onOpenLeaderboard}
              >
                <TrophyIcon3D size={16} />
                <span>View Leaderboard Setup</span>
              </button>
            ) : account.isSignedIn ? (
              <div className="gameover-submit-row">
                <input
                  type="text"
                  className="leaderboard-input"
                  placeholder="Update username (2-16 chars)"
                  value={alias}
                  maxLength={16}
                  onChange={(e) => setAlias(e.target.value)}
                  aria-label="Username for leaderboard"
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-compact"
                  disabled={submitting || !isValidAlias(alias)}
                >
                  {submitting ? 'Saving...' : autoSaved ? 'Save Name' : 'Retry Save'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  onClick={onOpenLeaderboard}
                >
                  <TrophyIcon3D size={15} />
                  <span>Ranks</span>
                </button>
              </div>
            ) : (
              <div className="gameover-guest-cta">
                <p className="gameover-guest-text">
                  Guest scores stay local only. Sign in with Google or Email to post this score!
                </p>
                <div className="gameover-submit-row">
                  <button
                    type="button"
                    className="btn btn-primary btn-compact"
                    onClick={onOpenAccount}
                  >
                    Sign In to Post
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-compact"
                    onClick={onOpenLeaderboard}
                  >
                    <TrophyIcon3D size={15} />
                    <span>View Ranks</span>
                  </button>
                </div>
              </div>
            )}

            {feedback && (
              <div className={`leaderboard-feedback ${feedback.type}`}>
                {feedback.type === 'success' && <CheckIcon3D size={15} />}
                <span>{feedback.text}</span>
              </div>
            )}
          </form>
        )}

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
