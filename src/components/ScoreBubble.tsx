import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ScorePopup } from '../types';

interface ScoreBubbleProps {
  score: number;
}

export const ScoreBubble: React.FC<ScoreBubbleProps> = memo(({ score }) => {
  const [popups, setPopups] = useState<ScorePopup[]>([]);
  const prevScoreRef = useRef<number>(score);
  const nextPopupIdRef = useRef<number>(0);

  useEffect(() => {
    const delta = score - prevScoreRef.current;
    prevScoreRef.current = score;

    if (delta > 0) {
      const id = ++nextPopupIdRef.current;
      setPopups((prev) => [...prev.slice(-2), { id, value: delta }]);
    } else if (score === 0) {
      setPopups((prev) => (prev.length > 0 ? [] : prev));
    }
  }, [score]);

  const handleAnimationEnd = useCallback((id: number) => {
    setPopups((prev) => prev.filter((p) => p.id !== id));
  }, []);

  return (
    <div className="score-popups-container" aria-hidden="true">
      {popups.map((popup) => (
        <span
          key={popup.id}
          className="score-popup-item"
          onAnimationEnd={() => handleAnimationEnd(popup.id)}
        >
          +{popup.value}
        </span>
      ))}
    </div>
  );
});
