import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  CloseIcon3D,
  TrophyIcon3D,
  RestartIcon3D,
  CheckIcon3D,
} from './Icons3D';
import {
  LeaderboardEntry,
  LeaderboardFilter,
  fetchLeaderboard,
  getCurrentPlayerId,
  getLeaderboardRunKey,
  getStoredAlias,
  isLeaderboardConfigured,
  isValidAlias,
  renameLeaderboardAlias,
  sanitizeAlias,
  submitLeaderboardScore,
} from '../utils/leaderboard';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentScore: number;
  maxTile: number;
  powerupsUsedCount: number;
  onScoreUploaded?: (runKey: string) => void;
}

const FILTER_LABELS: { id: LeaderboardFilter; label: string }[] = [
  { id: 'all', label: 'All Runs' },
  { id: 'classic', label: 'Pure Classic' },
  { id: 'powerups', label: 'Power-Ups' },
];

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  onClose,
  currentScore,
  maxTile,
  powerupsUsedCount,
  onScoreUploaded,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const configured = isLeaderboardConfigured();
  const currentPlayerId = getCurrentPlayerId();

  const [filter, setFilter] = useState<LeaderboardFilter>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [alias, setAlias] = useState<string>(() => getStoredAlias());
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadEntries = useCallback(
    async (activeFilter: LeaderboardFilter) => {
      if (!configured) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchLeaderboard(activeFilter, 25);
        setEntries(res.entries);
        setTotalCount(res.totalCount);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reach leaderboard.');
      } finally {
        setLoading(false);
      }
    },
    [configured]
  );

  useEffect(() => {
    if (!isOpen) return;
    setAlias(getStoredAlias());
    setFeedback(null);
    loadEntries(filter);
  }, [isOpen, filter, loadEntries]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSaveAlias = async () => {
    const clean = sanitizeAlias(alias);
    if (clean.toLowerCase() === 'anonymous') {
      setFeedback({
        type: 'error',
        text: '"Anonymous" is reserved for unnamed players. Pick a unique name.',
      });
      return;
    }
    if (!isValidAlias(clean)) {
      setFeedback({ type: 'error', text: 'Alias must be 2–16 characters.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await renameLeaderboardAlias(clean);
      if (res.ok) {
        setAlias(clean);
        setFeedback({
          type: 'success',
          text: res.syncedToBoard
            ? `Updated your name to "${clean}".`
            : `Name "${clean}" is available and saved for your next score.`,
        });
        if (configured && res.syncedToBoard) {
          await loadEntries(filter);
        }
      } else {
        setFeedback({ type: 'error', text: res.error || 'Could not save unique alias.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Server unavailable while checking alias.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCurrentRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured || currentScore <= 0) return;

    const clean = sanitizeAlias(alias);
    if (clean.length === 1) {
      setFeedback({ type: 'error', text: 'Enter 2–16 characters (or leave blank for Anonymous).' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await submitLeaderboardScore({
        alias: clean || undefined,
        score: currentScore,
        maxTile,
        usedPowerups: powerupsUsedCount,
      });

      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Could not post score.' });
      } else {
        const postedAs = res.entry?.alias || 'Anonymous';
        onScoreUploaded?.(getLeaderboardRunKey(currentScore, maxTile, powerupsUsedCount));
        if (clean && clean.toLowerCase() !== 'anonymous') {
          setAlias(clean);
        }
        setFeedback({
          type: 'success',
          text: res.isNewBest
            ? `Posted ${currentScore.toLocaleString()} as "${postedAs}"!`
            : `Updated "${postedAs}". Higher record (${res.entry?.score.toLocaleString()}) stays ranked.`,
        });
        await loadEntries(filter);
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error while submitting score.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="leaderboard-title">
      <div className="modal-card leaderboard-modal-card modal-pop" ref={panelRef}>
        <div className="theme-modal-header">
          <div className="theme-title-wrap">
            <TrophyIcon3D size={26} />
            <h3 id="leaderboard-title">Global Leaderboard</h3>
          </div>
          <div className="leaderboard-header-actions">
            {configured && (
              <button
                type="button"
                className={`icon-btn-round ${loading ? 'is-spinning' : ''}`}
                onClick={() => loadEntries(filter)}
                disabled={loading}
                aria-label="Refresh leaderboard"
                title="Refresh scores"
              >
                <RestartIcon3D size={16} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn-round"
              onClick={onClose}
              aria-label="Close leaderboard"
            >
              <CloseIcon3D size={18} />
            </button>
          </div>
        </div>

        {/* Player Alias & Quick Post Bar */}
        <form className="leaderboard-alias-box" onSubmit={handleSubmitCurrentRun}>
          <div className="leaderboard-alias-row">
            <input
              type="text"
              className="leaderboard-input"
              placeholder="Alias (blank = Anonymous)"
              value={alias}
              maxLength={16}
              onChange={(e) => setAlias(e.target.value)}
              aria-label="Player alias"
            />
            <button
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={handleSaveAlias}
              disabled={submitting || !isValidAlias(alias)}
            >
              Save Name
            </button>
            {configured && currentScore > 0 && (
              <button
                type="submit"
                className="btn btn-primary btn-compact"
                disabled={submitting || sanitizeAlias(alias).length === 1}
                title="Post current run score"
              >
                {submitting ? 'Sending...' : `Post ${currentScore.toLocaleString()}`}
              </button>
            )}
          </div>

          <div className="leaderboard-run-meta">
            <span>
              Current run: <strong>{currentScore.toLocaleString()}</strong> (Max {maxTile})
            </span>
            <span className={`run-mode-pill ${powerupsUsedCount === 0 ? 'classic' : 'powerups'}`}>
              {powerupsUsedCount === 0 ? 'Pure Classic' : `⚡ ${powerupsUsedCount} Power-Up${powerupsUsedCount > 1 ? 's' : ''}`}
            </span>
          </div>

          {feedback && (
            <div className={`leaderboard-feedback ${feedback.type}`}>
              {feedback.type === 'success' && <CheckIcon3D size={15} />}
              <span>{feedback.text}</span>
            </div>
          )}
        </form>

        {/* Filter Tabs */}
        <div className="theme-filter-tabs" role="tablist" aria-label="Leaderboard category filter">
          {FILTER_LABELS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              className={`theme-filter-pill ${filter === tab.id ? 'active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scores List */}
        {!configured ? (
          <div className="leaderboard-empty-state">
            <p className="leaderboard-empty-title">Firebase Leaderboard Not Connected Yet</p>
            <p className="leaderboard-empty-desc">
              Enable <strong>Anonymous Auth</strong> + <strong>Firestore</strong> with <code>firestore.rules</code>, fill your Firebase keys in <code>.env</code>, and run <code>npm run build</code>.
            </p>
          </div>
        ) : loading && entries.length === 0 ? (
          <div className="leaderboard-status-box">
            <div className="leaderboard-spinner" aria-hidden="true" />
            <span>Loading scores from Firebase...</span>
          </div>
        ) : error ? (
          <div className="leaderboard-empty-state">
            <p className="leaderboard-empty-title">Could not load scores</p>
            <p className="leaderboard-empty-desc">{error}</p>
            <button
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={() => loadEntries(filter)}
            >
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="leaderboard-empty-state">
            <p className="leaderboard-empty-title">No scores posted yet</p>
            <p className="leaderboard-empty-desc">
              Be the first to claim #1 in this category!
            </p>
          </div>
        ) : (
          <div className="leaderboard-list">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isSelf = entry.playerId === currentPlayerId;
              const rankDisplay =
                rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;

              return (
                <div
                  key={`${entry.playerId}-${rank}`}
                  className={`leaderboard-row ${isSelf ? 'is-self' : ''} ${rank <= 3 ? `rank-top-${rank}` : ''}`}
                >
                  <span className="leaderboard-rank">{rankDisplay}</span>

                  <div className="leaderboard-player-info">
                    <div className="leaderboard-name-row">
                      <span className="leaderboard-alias">{entry.alias}</span>
                      {isSelf && <span className="leaderboard-you-tag">You</span>}
                    </div>
                    <div className="leaderboard-sub-row">
                      <span className="leaderboard-tile-badge">{entry.maxTile}</span>
                      <span className="leaderboard-mode-text">
                        {entry.usedPowerups === 0
                          ? 'Classic'
                          : `⚡ ${entry.usedPowerups} power-up${entry.usedPowerups > 1 ? 's' : ''}`}
                      </span>
                    </div>
                  </div>

                  <span className="leaderboard-score">{entry.score.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        )}

        {configured && totalCount > entries.length && (
          <p className="leaderboard-footer-note">
            Showing top {entries.length} of {totalCount} players
          </p>
        )}
      </div>
    </div>
  );
};
