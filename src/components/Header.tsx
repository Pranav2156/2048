import React, { useState, memo } from 'react';
import {
  PaletteIcon3D,
  VolumeOnIcon3D,
  VolumeOffIcon3D,
  HelpIcon3D,
  RestartIcon3D,
  TrophyIcon3D,
} from './Icons3D';
import { ScorePopup, ThemeId } from '../types';
import { ScoreBubble } from './ScoreBubble';
import { UserAvatar } from './UserAvatar';
import { THEMES } from '../themes/themes';
import { sound } from '../utils/sound';
import { AccountProfile } from '../utils/leaderboard';

interface HeaderActionsBarProps {
  isMuted: boolean;
  account: AccountProfile;
  onOpenTheme: () => void;
  onOpenLeaderboard: () => void;
  onToggleSound: () => void;
  onOpenHelp: () => void;
  onOpenAccount: () => void;
  onRestart: () => void;
}

const HeaderActionsBar: React.FC<HeaderActionsBarProps> = memo(
  ({
    isMuted,
    account,
    onOpenTheme,
    onOpenLeaderboard,
    onToggleSound,
    onOpenHelp,
    onOpenAccount,
    onRestart,
  }) => (
    <div className="header-actions-row">
      <div className="actions-group-left">
        <button
          className="btn btn-action"
          onClick={onOpenTheme}
          title="Change Theme"
          aria-label="Change Theme"
        >
          <PaletteIcon3D size={19} />
          <span className="btn-label-desktop">Theme</span>
        </button>

        <button
          className="btn btn-action"
          onClick={onOpenLeaderboard}
          title="Global Leaderboard"
          aria-label="Global Leaderboard"
        >
          <TrophyIcon3D size={19} />
          <span className="btn-label-desktop">Ranks</span>
        </button>

        <button
          className="btn btn-action"
          onClick={onToggleSound}
          title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          aria-label={isMuted ? 'Unmute Sound' : 'Mute Sound'}
        >
          {isMuted ? <VolumeOffIcon3D size={19} /> : <VolumeOnIcon3D size={19} />}
        </button>

        <button
          className="btn btn-action"
          onClick={onOpenHelp}
          title="How to play"
          aria-label="How to play"
        >
          <HelpIcon3D size={19} />
        </button>
      </div>

      <div className="actions-group-right">
        <button
          className="btn btn-action btn-account-pill"
          onClick={onOpenAccount}
          title={account.isSignedIn ? `Account: ${account.alias || account.email}` : 'Sign in / Profile'}
          aria-label={account.isSignedIn ? 'Open account profile' : 'Sign in'}
        >
          <UserAvatar
            alias={account.isSignedIn ? account.alias || account.email : 'Guest'}
            photoUrl={account.photoUrl}
            size={20}
          />
          <span className="btn-label-account">
            {account.isSignedIn ? (account.alias || 'Profile') : 'Sign In'}
          </span>
        </button>

        <button
          className="btn btn-primary btn-new-game"
          onClick={onRestart}
          title="Start new game (R)"
          aria-label="Start new game"
        >
          <RestartIcon3D size={19} />
          <span>New Game</span>
        </button>
      </div>
    </div>
  )
);

HeaderActionsBar.displayName = 'HeaderActionsBar';

interface HeaderProps {
  score: number;
  bestScore: number;
  scorePopups: ScorePopup[];
  currentTheme: ThemeId;
  account: AccountProfile;
  onOpenTheme: () => void;
  onOpenLeaderboard: () => void;
  onOpenAccount: () => void;
  onOpenHelp: () => void;
  onRestart: () => void;
}

export const Header: React.FC<HeaderProps> = memo(({
  score,
  bestScore,
  scorePopups,
  currentTheme,
  account,
  onOpenTheme,
  onOpenLeaderboard,
  onOpenAccount,
  onOpenHelp,
  onRestart,
}) => {
  const [isMuted, setIsMuted] = useState<boolean>(() => sound.getMuted());

  const handleToggleSound = React.useCallback(() => {
    const next = sound.toggleMute();
    setIsMuted(next);
  }, []);

  const activeTheme = THEMES[currentTheme];

  return (
    <header className="game-header">
      {/* Upper row: Title & Score Boards */}
      <div className="header-top-row">
        <div className="brand-section">
          <h1 className="brand-title">2048</h1>
          <span className="brand-badge" style={{ backgroundColor: activeTheme.previewColors[3] }}>
            {activeTheme.name}
          </span>
        </div>

        <div className="scores-wrapper">
          <div className="score-card current-score">
            <span className="score-label">SCORE</span>
            <span className="score-value">{score.toLocaleString()}</span>
            <ScoreBubble popups={scorePopups} />
          </div>

          <div className="score-card best-score">
            <span className="score-label">BEST</span>
            <span className="score-value">{bestScore.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <HeaderActionsBar
        isMuted={isMuted}
        account={account}
        onOpenTheme={onOpenTheme}
        onOpenLeaderboard={onOpenLeaderboard}
        onToggleSound={handleToggleSound}
        onOpenHelp={onOpenHelp}
        onOpenAccount={onOpenAccount}
        onRestart={onRestart}
      />
    </header>
  );
});

Header.displayName = 'Header';
