import React from 'react';
import { ArrowIcon3D } from './Icons3D';
import { Direction } from '../types';

interface MobileControlsProps {
  onMove: (dir: Direction) => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({ onMove }) => {
  return (
    <div className="mobile-dpad-container" aria-label="Touch Direction Controls">
      <div className="dpad-grid">
        <button
          className="dpad-btn dpad-up"
          onClick={() => onMove('UP')}
          aria-label="Move Up"
        >
          <ArrowIcon3D direction="up" size={24} />
        </button>
        <button
          className="dpad-btn dpad-left"
          onClick={() => onMove('LEFT')}
          aria-label="Move Left"
        >
          <ArrowIcon3D direction="left" size={24} />
        </button>
        <button
          className="dpad-btn dpad-right"
          onClick={() => onMove('RIGHT')}
          aria-label="Move Right"
        >
          <ArrowIcon3D direction="right" size={24} />
        </button>
        <button
          className="dpad-btn dpad-down"
          onClick={() => onMove('DOWN')}
          aria-label="Move Down"
        >
          <ArrowIcon3D direction="down" size={24} />
        </button>
      </div>
    </div>
  );
};
