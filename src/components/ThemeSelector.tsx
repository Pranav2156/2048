import React, { useRef, useEffect, useState } from 'react';
import { PaletteIcon3D, CheckIcon3D, CloseIcon3D } from './Icons3D';
import { THEMES } from '../themes/themes';
import { ThemeId } from '../types';

interface ThemeSelectorProps {
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  isOpen: boolean;
  onClose: () => void;
}

type ThemeFilter = 'all' | 'light' | 'dark';

export const ThemeSelector: React.FC<ThemeSelectorProps> = ({
  currentTheme,
  onSelectTheme,
  isOpen,
  onClose,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<ThemeFilter>('all');

  // Close on Escape or click outside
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

  const allThemes = Object.values(THEMES);
  const lightCount = allThemes.filter((t) => t.category === 'light').length;
  const darkCount = allThemes.filter((t) => t.category === 'dark').length;
  const filteredThemes =
    filter === 'all' ? allThemes : allThemes.filter((t) => t.category === filter);

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="theme-modal-title">
      <div className="modal-card theme-modal-card modal-pop" ref={panelRef}>
        <div className="theme-modal-header">
          <div className="theme-title-wrap">
            <PaletteIcon3D size={24} className="theme-header-icon" />
            <h3 id="theme-modal-title">Select Color Theme</h3>
          </div>
          <button className="icon-btn-round" onClick={onClose} aria-label="Close theme selector">
            <CloseIcon3D size={18} />
          </button>
        </div>

        <p className="theme-modal-desc">
          Pick from {allThemes.length} handcrafted palettes. Colors adapt across every 3D tile, board well, and glow.
        </p>

        <div className="theme-filter-tabs" role="tablist" aria-label="Filter themes">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            className={`theme-filter-pill ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({allThemes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'light'}
            className={`theme-filter-pill ${filter === 'light' ? 'active' : ''}`}
            onClick={() => setFilter('light')}
          >
            Light ({lightCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'dark'}
            className={`theme-filter-pill ${filter === 'dark' ? 'active' : ''}`}
            onClick={() => setFilter('dark')}
          >
            Dark ({darkCount})
          </button>
        </div>

        <div className="theme-grid">
          {filteredThemes.map((theme) => {
            const isSelected = theme.id === currentTheme;

            return (
              <button
                key={theme.id}
                className={`theme-card-option ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onSelectTheme(theme.id);
                  onClose();
                }}
              >
                <div className="theme-option-info">
                  <div className="theme-option-title-row">
                    <span className="theme-option-name">{theme.name}</span>
                    {isSelected && <CheckIcon3D size={18} className="theme-check-icon" />}
                  </div>
                  <span className="theme-option-sub">{theme.subtitle}</span>
                </div>

                {/* 4 Swatch color pills */}
                <div className="theme-swatch-pills">
                  {theme.previewColors.map((color, idx) => (
                    <span
                      key={idx}
                      className="swatch-pill"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
