import React, { useState, useEffect, useCallback } from 'react';
import { useGame } from './hooks/useGame';
import { useKeyboard } from './hooks/useKeyboard';
import { Header } from './components/Header';
import { PowerupBar } from './components/PowerupBar';
import { Board } from './components/Board';
import { WinModal } from './components/WinModal';
import { GameOverModal } from './components/GameOverModal';
import { ThemeSelector } from './components/ThemeSelector';
import { HowToPlayModal } from './components/HowToPlayModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { AccountModal } from './components/AccountModal';
import { MobileControls } from './components/MobileControls';
import { THEMES } from './themes/themes';
import { ThemeId } from './types';
import { SmartphoneIcon3D } from './components/Icons3D';
import {
  AccountProfile,
  getDefaultGuestProfile,
  subscribeAccountProfile,
} from './utils/leaderboard';

const STORAGE_KEY_THEME = '2048_theme_id_v1';

export const App: React.FC = () => {
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_THEME) as ThemeId;
    return saved && THEMES[saved] ? saved : 'classic';
  });

  const [isThemeOpen, setIsThemeOpen] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [isAccountOpen, setIsAccountOpen] = useState<boolean>(false);
  const [showDpad, setShowDpad] = useState<boolean>(false);
  const [account, setAccount] = useState<AccountProfile>(() => getDefaultGuestProfile());

  const {
    tiles,
    score,
    bestScore,
    maxTile,
    status,
    scorePopups,
    powerups,
    powerupsUsedCount,
    activePowerup,
    swapFirstTileId,
    powerupNotice,
    unlockedFlash,
    canUndo,
    canUseSwap,
    canUseRemove,
    showGameOverModal,
    isGameOverRescuing,
    move,
    undo,
    togglePowerup,
    cancelPowerup,
    handleTileClick,
    dismissGameOverForPowerup,
    reopenGameOver,
    continueGame,
    restart,
    markRunUploaded,
    syncAccountState,
  } = useGame();

  useEffect(() => {
    return subscribeAccountProfile((nextProfile) => {
      setAccount(nextProfile);
      syncAccountState(nextProfile.isSignedIn, nextProfile.cloudBestScore);
    });
  }, [syncAccountState]);

  // Apply theme CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const themeConfig = THEMES[themeId] || THEMES.classic;

    Object.entries(themeConfig.variables).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });

    localStorage.setItem(STORAGE_KEY_THEME, themeId);
  }, [themeId]);

  // Keyboard navigation (disabled while targeting tiles for Swap/Remove or inside modals)
  useKeyboard({
    onMove: move,
    onUndo: undo,
    onRestart: restart,
    onCancelPowerup: cancelPowerup,
    enabled:
      !isThemeOpen &&
      !isHelpOpen &&
      !isLeaderboardOpen &&
      !isAccountOpen &&
      activePowerup === null &&
      !showGameOverModal,
  });

  const hasBoardPowerup = powerups.swap > 0 || powerups.remove > 0;
  const openThemeModal = useCallback(() => setIsThemeOpen(true), []);
  const openLeaderboardModal = useCallback(() => setIsLeaderboardOpen(true), []);
  const openAccountModal = useCallback(() => setIsAccountOpen(true), []);
  const openHelpModal = useCallback(() => setIsHelpOpen(true), []);

  return (
    <div className="game-wrapper" data-theme={themeId}>
      <div className="game-container">
        {/* Header with Title, Scores & Global Actions */}
        <Header
          score={score}
          bestScore={bestScore}
          scorePopups={scorePopups}
          currentTheme={themeId}
          account={account}
          onOpenTheme={openThemeModal}
          onOpenLeaderboard={openLeaderboardModal}
          onOpenAccount={openAccountModal}
          onOpenHelp={openHelpModal}
          onRestart={restart}
        />

        {/* Milestone Power-Up Bar (Undo @ 128, Swap @ 256, Remove Same # @ 512) */}
        <PowerupBar
          powerups={powerups}
          activePowerup={activePowerup}
          canUndo={canUndo}
          canUseSwap={canUseSwap}
          canUseRemove={canUseRemove}
          hasFirstSwapTile={swapFirstTileId !== null}
          powerupNotice={powerupNotice}
          unlockedFlash={unlockedFlash}
          isGameOverRescuing={isGameOverRescuing}
          onUndo={undo}
          onTogglePowerup={togglePowerup}
          onCancelPowerup={cancelPowerup}
          onReopenGameOver={reopenGameOver}
        />

        {/* The 2048 Board */}
        <main className="board-area">
          <Board
            tiles={tiles}
            activePowerup={activePowerup}
            swapFirstTileId={swapFirstTileId}
            onSwipe={move}
            onTileClick={handleTileClick}
          />

          {/* Win Modal: Greet the user when reaching 2048 and ask to continue or restart */}
          {status === 'WON' && (
            <WinModal
              score={score}
              onContinue={continueGame}
              onRestart={restart}
            />
          )}

          {/* Game Over Modal */}
          {showGameOverModal && (
            <GameOverModal
              score={score}
              bestScore={bestScore}
              maxTile={maxTile}
              powerupsUsedCount={powerupsUsedCount}
              account={account}
              canUndo={canUndo}
              hasBoardPowerup={hasBoardPowerup}
              onRestart={restart}
              onUndo={undo}
              onUsePowerup={dismissGameOverForPowerup}
              onOpenLeaderboard={openLeaderboardModal}
              onOpenAccount={openAccountModal}
              onScoreUploaded={markRunUploaded}
            />
          )}
        </main>

        {/* Footer controls & hints */}
        <footer className="game-footer">
          <div className="footer-tips">
            <span className="tip-desktop">
              Tip: Use <strong>Arrow keys</strong>, <strong>WASD</strong>, or <strong>Vim (HJKL)</strong> to move • <strong>Z</strong> to undo
            </span>
            <span className="tip-mobile">
              Swipe on the board in any direction to move tiles
            </span>
          </div>

          <div className="footer-tools">
            <button
              className={`btn btn-toggle-dpad ${showDpad ? 'active' : ''}`}
              onClick={() => setShowDpad((prev) => !prev)}
              aria-label="Toggle on-screen D-pad buttons"
            >
              <SmartphoneIcon3D size={17} />
              <span>{showDpad ? 'Hide Touch D-Pad' : 'Show Touch D-Pad'}</span>
            </button>
          </div>

          {showDpad && <MobileControls onMove={move} />}
        </footer>
      </div>

      {/* Theme Selector Modal */}
      {isThemeOpen && (
        <ThemeSelector
          currentTheme={themeId}
          onSelectTheme={setThemeId}
          isOpen={isThemeOpen}
          onClose={() => setIsThemeOpen(false)}
        />
      )}

      {/* Global Leaderboard Modal */}
      {isLeaderboardOpen && (
        <LeaderboardModal
          isOpen={isLeaderboardOpen}
          onClose={() => setIsLeaderboardOpen(false)}
          currentScore={score}
          maxTile={maxTile}
          powerupsUsedCount={powerupsUsedCount}
          account={account}
          onOpenAccount={openAccountModal}
          onScoreUploaded={markRunUploaded}
        />
      )}

      {/* Account / Auth Modal */}
      {isAccountOpen && (
        <AccountModal
          isOpen={isAccountOpen}
          onClose={() => setIsAccountOpen(false)}
          account={account}
        />
      )}

      {/* How to Play Modal */}
      {isHelpOpen && (
        <HowToPlayModal
          isOpen={isHelpOpen}
          onClose={() => setIsHelpOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
