import React, { useId } from 'react';

export interface Icon3DProps {
  size?: number;
  className?: string;
}

/**
 * 3D Sculpted Artist Palette Icon (Theme Selector)
 */
export const PaletteIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-wood`} x1="3" y1="2" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff8ec" />
          <stop offset="55%" stopColor="#f2d5ae" />
          <stop offset="100%" stopColor="#cfa06b" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="10" x2="24" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a97542" />
          <stop offset="100%" stopColor="#6e441c" />
        </linearGradient>
      </defs>
      {/* 3D Extruded Base */}
      <path
        transform="translate(0, 1.8)"
        d="M12 2.5C6.48 2.5 2 6.72 2 11.9c0 3.74 2.4 6.72 5.78 7.98 1.24.46 2.56-.17 2.86-1.44.18-.75-.16-1.56.34-2.16.47-.56 1.32-.63 2.1-.63h2.36c3.6 0 6.56-2.55 6.56-5.95C22 5.84 17.42 2.5 12 2.5Z"
        fill={`url(#${id}-rim)`}
      />
      {/* Main Glossy Body */}
      <path
        d="M12 2.5C6.48 2.5 2 6.72 2 11.9c0 3.74 2.4 6.72 5.78 7.98 1.24.46 2.56-.17 2.86-1.44.18-.75-.16-1.56.34-2.16.47-.56 1.32-.63 2.1-.63h2.36c3.6 0 6.56-2.55 6.56-5.95C22 5.84 17.42 2.5 12 2.5Z"
        fill={`url(#${id}-wood)`}
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="0.6"
      />
      {/* Top Specular Gloss Arc */}
      <path
        d="M5.2 7.2C7.1 4.9 9.8 3.7 13 3.7c3 0 5.4 1.1 6.7 2.8"
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      {/* 3D Thumb Hole Cutout */}
      <circle cx="15.8" cy="12.6" r="1.85" fill="#704721" />
      <circle cx="16.1" cy="13.0" r="1.35" fill="#f6e3c9" opacity="0.45" />
      {/* Raised 3D Paint Wells */}
      <g>
        <circle cx="7.0" cy="11.2" r="2.0" fill="#a81d34" transform="translate(0, 0.65)" />
        <circle cx="7.0" cy="11.2" r="2.0" fill="#ff4d6d" />
        <circle cx="6.4" cy="10.5" r="0.6" fill="#ffffff" opacity="0.75" />

        <circle cx="9.6" cy="7.1" r="2.0" fill="#b85b00" transform="translate(0, 0.65)" />
        <circle cx="9.6" cy="7.1" r="2.0" fill="#ffbe0b" />
        <circle cx="9.0" cy="6.4" r="0.6" fill="#ffffff" opacity="0.75" />

        <circle cx="14.3" cy="6.9" r="2.0" fill="#0d6e43" transform="translate(0, 0.65)" />
        <circle cx="14.3" cy="6.9" r="2.0" fill="#20df8b" />
        <circle cx="13.7" cy="6.2" r="0.6" fill="#ffffff" opacity="0.75" />

        <circle cx="18.0" cy="9.5" r="1.85" fill="#134ca6" transform="translate(0, 0.6)" />
        <circle cx="18.0" cy="9.5" r="1.85" fill="#38bdf8" />
        <circle cx="17.5" cy="8.9" r="0.55" fill="#ffffff" opacity="0.75" />
      </g>
    </svg>
  );
};

/**
 * 3D Speaker Volume On Icon
 */
export const VolumeOnIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-cone`} x1="3" y1="4" x2="14" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#dce6f5" />
          <stop offset="100%" stopColor="#8da0bf" />
        </linearGradient>
        <linearGradient id={`${id}-wave`} x1="15" y1="5" x2="21" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7ef9ff" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      {/* 3D Speaker Extruded Shadow */}
      <path
        transform="translate(0, 1.7)"
        d="M4.2 8.5h3.5l4.9-4.1c.75-.62 1.9-.09 1.9.88v13.44c0 .97-1.15 1.5-1.9.88L7.7 15.5H4.2c-.94 0-1.7-.76-1.7-1.7v-3.6c0-.94.76-1.7 1.7-1.7Z"
        fill="#27364f"
      />
      {/* Main Glossy 3D Speaker Body */}
      <path
        d="M4.2 8.5h3.5l4.9-4.1c.75-.62 1.9-.09 1.9.88v13.44c0 .97-1.15 1.5-1.9.88L7.7 15.5H4.2c-.94 0-1.7-.76-1.7-1.7v-3.6c0-.94.76-1.7 1.7-1.7Z"
        fill={`url(#${id}-cone)`}
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="0.6"
      />
      {/* Cone Divider Line */}
      <path d="M7.6 8.9v6.2" stroke="rgba(45,62,88,0.28)" strokeWidth="1.2" />
      {/* Glowing 3D Sound Waves with Extrusion */}
      <g transform="translate(0, 1.3)" opacity="0.6">
        <path d="M16.4 8.6a4.7 4.7 0 0 1 0 6.8" stroke="#0b4f78" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M19.1 6.1a8.2 8.2 0 0 1 0 11.8" stroke="#0b4f78" strokeWidth="2.3" strokeLinecap="round" />
      </g>
      <path d="M16.4 8.6a4.7 4.7 0 0 1 0 6.8" stroke={`url(#${id}-wave)`} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M19.1 6.1a8.2 8.2 0 0 1 0 11.8" stroke={`url(#${id}-wave)`} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
};

/**
 * 3D Muted Speaker Icon
 */
export const VolumeOffIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-cone`} x1="3" y1="4" x2="14" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#7c8ba3" />
        </linearGradient>
        <linearGradient id={`${id}-slash`} x1="15" y1="7" x2="21" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff758f" />
          <stop offset="100%" stopColor="#e11d48" />
        </linearGradient>
      </defs>
      {/* 3D Speaker Extruded Shadow */}
      <path
        transform="translate(0, 1.7)"
        d="M4.2 8.5h3.5l4.9-4.1c.75-.62 1.9-.09 1.9.88v13.44c0 .97-1.15 1.5-1.9.88L7.7 15.5H4.2c-.94 0-1.7-.76-1.7-1.7v-3.6c0-.94.76-1.7 1.7-1.7Z"
        fill="#263248"
      />
      <path
        d="M4.2 8.5h3.5l4.9-4.1c.75-.62 1.9-.09 1.9.88v13.44c0 .97-1.15 1.5-1.9.88L7.7 15.5H4.2c-.94 0-1.7-.76-1.7-1.7v-3.6c0-.94.76-1.7 1.7-1.7Z"
        fill={`url(#${id}-cone)`}
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="0.6"
      />
      {/* 3D Ruby Red X Extrusion */}
      <g transform="translate(0, 1.3)">
        <path d="M16.5 9.2l4.4 4.4M20.9 9.2l-4.4 4.4" stroke="#7a0924" strokeWidth="2.6" strokeLinecap="round" />
      </g>
      <path d="M16.5 9.2l4.4 4.4M20.9 9.2l-4.4 4.4" stroke={`url(#${id}-slash)`} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
};

/**
 * 3D Glossy Question Orb Icon (How To Play)
 */
export const HelpIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${id}-orb`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#93e2ff" />
          <stop offset="48%" stopColor="#2580ff" />
          <stop offset="100%" stopColor="#123f9e" />
        </radialGradient>
      </defs>
      {/* 3D Base Rim */}
      <circle cx="12" cy="13.1" r="9.4" fill="#0d2a6b" />
      {/* 3D Glossy Sphere */}
      <circle cx="12" cy="11.4" r="9.4" fill={`url(#${id}-orb)`} stroke="rgba(255,255,255,0.5)" strokeWidth="0.5" />
      {/* Specular Reflection Arc */}
      <ellipse cx="9.2" cy="6.6" rx="4.2" ry="1.8" transform="rotate(-22 9.2 6.6)" fill="#ffffff" opacity="0.42" />
      {/* Embossed ? Glyph Shadow */}
      <path
        transform="translate(0, 0.9)"
        d="M9.6 9.3c0-1.45 1.15-2.55 2.55-2.55 1.4 0 2.45.98 2.45 2.25 0 1.05-.65 1.68-1.5 2.2-.7.43-1.1.83-1.1 1.55v.35"
        stroke="#0e317a"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="16.9" r="1.25" fill="#0e317a" />
      {/* Raised ? White Glyph */}
      <path
        d="M9.6 9.3c0-1.45 1.15-2.55 2.55-2.55 1.4 0 2.45.98 2.45 2.25 0 1.05-.65 1.68-1.5 2.2-.7.43-1.1.83-1.1 1.55v.35"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="12" cy="16.1" r="1.2" fill="#ffffff" />
    </svg>
  );
};

/**
 * 3D Sculpted Curved Undo Arrow Icon
 */
export const UndoIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  const arrowPath =
    'M9.2 5.4L3.4 10.6c-.45.4-.45 1.1 0 1.5l5.8 5.2c.65.58 1.68.12 1.68-.75v-2.8c4.1.08 7.05 1.28 9.2 4.65.4.62 1.38.28 1.28-.45-.68-5.05-4.35-8.95-10.48-9.3V6.15c0-.87-1.03-1.33-1.68-.75Z';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-face`} x1="4" y1="5" x2="20" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#e6eef8" />
          <stop offset="100%" stopColor="#9db1cc" />
        </linearGradient>
      </defs>
      {/* Deep 3D Extrusion Base */}
      <path transform="translate(0, 1.85)" d={arrowPath} fill="#25334a" />
      {/* Glossy Top Face */}
      <path d={arrowPath} fill={`url(#${id}-face)`} stroke="#334155" strokeWidth="0.45" />
      {/* Specular Top Edge */}
      <path d="M11 8.8c3.8.2 6.8 1.9 8.7 4.6" stroke="#ffffff" strokeWidth="0.8" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
};

/**
 * 3D Sculpted Circular Restart Arrow Icon
 */
export const RestartIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  const ringPath =
    'M12.2 3.2c-4.7 0-8.5 3.65-8.75 8.28-.06 1.05.78 1.92 1.82 1.92.97 0 1.77-.76 1.83-1.72.18-2.66 2.4-4.78 5.1-4.78 1.48 0 2.82.63 3.76 1.65l-1.56 1.45c-.62.58-.21 1.62.64 1.62h5.22c.55 0 1-.45 1-1V5.4c0-.86-1.03-1.3-1.66-.71l-1.38 1.29C16.73 4.27 14.58 3.2 12.2 3.2Zm-8.7 10.6c-.55 0-1 .45-1 1v5.22c0 .86 1.03 1.3 1.66.71l1.38-1.29C7.03 20.9 9.35 21.8 12 21.8c4.48 0 8.21-3.32 8.73-7.66.12-1.02-.68-1.92-1.71-1.92-.94 0-1.73.71-1.85 1.64-.34 2.5-2.51 4.44-5.17 4.44-1.54 0-2.94-.67-3.88-1.73l1.62-1.51c.62-.58.21-1.62-.64-1.62H3.5Z';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-ring`} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#e8f0fa" />
          <stop offset="100%" stopColor="#9ab0cc" />
        </linearGradient>
      </defs>
      {/* 3D Shadow Extrusion */}
      <path transform="translate(0, 1.75)" d={ringPath} fill="#1e293b" />
      {/* Glossy 3D Front */}
      <path d={ringPath} fill={`url(#${id}-ring)`} stroke="#334155" strokeWidth="0.45" />
    </svg>
  );
};

/**
 * 3D Championship Golden Trophy Icon (Win Modal)
 */
export const TrophyIcon3D: React.FC<Icon3DProps> = ({ size = 44, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-gold`} x1="6" y1="3" x2="18" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff7ad" />
          <stop offset="30%" stopColor="#ffd43b" />
          <stop offset="65%" stopColor="#f59f00" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="7" y1="4" x2="13" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-base`} x1="7" y1="18" x2="17" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>
      {/* 3D Side Handles */}
      <path
        d="M6.8 5.2H4.5c-.9 0-1.6.7-1.6 1.6 0 2.5 1.4 4.5 4.2 5"
        stroke="#b45309"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M6.8 4.8H4.5c-.9 0-1.6.7-1.6 1.6 0 2.3 1.3 4.2 3.9 4.7"
        stroke="#fde047"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M17.2 5.2h2.3c.9 0 1.6.7 1.6 1.6 0 2.5-1.4 4.5-4.2 5"
        stroke="#92400e"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M17.2 4.8h2.3c.9 0 1.6.7 1.6 1.6 0 2.3-1.3 4.2-3.9 4.7"
        stroke="#facc15"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Stem & Pedestal Extrusion */}
      <rect x="10.4" y="14.2" width="3.2" height="3.8" fill="#92400e" />
      <rect x="10.6" y="14.2" width="1.6" height="3.6" fill="#fde047" opacity="0.65" />
      <rect x="7" y="18.6" width="10" height="3" rx="1.2" fill="#451a03" />
      <rect x="7" y="17.8" width="10" height="2.6" rx="1.1" fill={`url(#${id}-base)`} />
      <rect x="8.6" y="18.3" width="6.8" height="0.7" rx="0.35" fill="#fef08a" opacity="0.6" />
      {/* Cup Body Extrusion + Main Cup */}
      <path
        transform="translate(0, 0.9)"
        d="M6.2 4.2h11.6v4.6c0 3.3-2.6 5.9-5.8 5.9s-5.8-2.6-5.8-5.9V4.2Z"
        fill="#78350f"
      />
      <path
        d="M6.2 4.2h11.6v4.6c0 3.3-2.6 5.9-5.8 5.9s-5.8-2.6-5.8-5.9V4.2Z"
        fill={`url(#${id}-gold)`}
      />
      {/* Cup Top Rim Perspective */}
      <ellipse cx="12" cy="4.2" rx="5.8" ry="1.4" fill="#fef08a" />
      <ellipse cx="12" cy="4.3" rx="4.7" ry="0.85" fill="#92400e" />
      {/* Glossy Highlight Streak on Cup */}
      <path d="M8.1 6.2v2.4c0 1.8.8 3.2 2.1 4.1" stroke={`url(#${id}-shine)`} strokeWidth="1.6" strokeLinecap="round" />
      {/* Embossed Gold Star */}
      <path
        d="M12 7.1l.65 1.3 1.45.22-1.05 1.02.25 1.45L12 10.4l-1.3.69.25-1.45-1.05-1.02 1.45-.22L12 7.1Z"
        fill="#fffbeb"
        opacity="0.9"
      />
    </svg>
  );
};

/**
 * 3D Glossy Play Triangle Icon
 */
export const PlayIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  const playPath = 'M6.8 4.4c0-1.05 1.15-1.68 2.04-1.12l10.2 6.5c.82.52.82 1.72 0 2.24l-10.2 6.5c-.89.56-2.04-.07-2.04-1.12V4.4Z';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-play`} x1="6" y1="4" x2="18" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#d1fae5" />
          <stop offset="100%" stopColor="#6ee7b7" />
        </linearGradient>
      </defs>
      <path transform="translate(0, 1.7)" d={playPath} fill="#064e3b" />
      <path d={playPath} fill={`url(#${id}-play)`} stroke="#065f46" strokeWidth="0.4" />
      <path d="M8.5 5.4l7.5 4.8" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
};

/**
 * 3D Sculpted Frown Orb Icon (Game Over Modal)
 */
export const FrownIcon3D: React.FC<Icon3DProps> = ({ size = 40, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${id}-face`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="50%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </radialGradient>
      </defs>
      {/* 3D Shadow Rim */}
      <circle cx="12" cy="13.2" r="9.5" fill="#334155" />
      {/* 3D Clay Orb */}
      <circle cx="12" cy="11.4" r="9.5" fill={`url(#${id}-face)`} />
      <ellipse cx="9" cy="6.6" rx="4" ry="1.6" transform="rotate(-20 9 6.6)" fill="#ffffff" opacity="0.65" />
      {/* Recessed 3D Eyes */}
      <circle cx="9.1" cy="9.7" r="1.3" fill="#1e293b" />
      <circle cx="14.9" cy="9.7" r="1.3" fill="#1e293b" />
      <circle cx="8.7" cy="9.3" r="0.38" fill="#ffffff" opacity="0.8" />
      <circle cx="14.5" cy="9.3" r="0.38" fill="#ffffff" opacity="0.8" />
      {/* 3D Frown Brow */}
      <path
        d="M8.4 15.8c.95-1.35 2.2-1.95 3.6-1.95s2.65.6 3.6 1.95"
        stroke="#1e293b"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M8.7 16.2c.9-1.1 2-1.6 3.3-1.6s2.4.5 3.3 1.6"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="0.6"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * 3D Tactile Directional Arrow Keycap Glyph (D-Pad)
 */
export const ArrowIcon3D: React.FC<Icon3DProps & { direction: 'up' | 'down' | 'left' | 'right' }> = ({
  direction,
  size = 22,
  className = '',
}) => {
  const id = useId();
  const paths: Record<'up' | 'down' | 'left' | 'right', string> = {
    up: 'M12 4.2c.4 0 .78.16 1.06.45l5.9 6.1c.92.95.25 2.55-1.06 2.55h-3.1v4.7c0 .83-.67 1.5-1.5 1.5h-2.6c-.83 0-1.5-.67-1.5-1.5v-4.7H6.1c-1.31 0-1.98-1.6-1.06-2.55l5.9-6.1c.28-.29.66-.45 1.06-.45Z',
    down: 'M12 19.8c-.4 0-.78-.16-1.06-.45l-5.9-6.1c-.92-.95-.25-2.55 1.06-2.55h3.1V6c0-.83.67-1.5 1.5-1.5h2.6c.83 0 1.5.67 1.5 1.5v4.7h3.1c1.31 0 1.98 1.6 1.06 2.55l-5.9 6.1c-.28.29-.66.45-1.06.45Z',
    left: 'M4.2 12c0-.4.16-.78.45-1.06l6.1-5.9c.95-.92 2.55-.25 2.55 1.06v3.1H18c.83 0 1.5.67 1.5 1.5v2.6c0 .83-.67 1.5-1.5 1.5h-4.7v3.1c0 1.31-1.6 1.98-2.55 1.06l-6.1-5.9A1.5 1.5 0 0 1 4.2 12Z',
    right: 'M19.8 12c0 .4-.16.78-.45 1.06l-6.1 5.9c-.95.92-2.55.25-2.55-1.06v-3.1H6c-.83 0-1.5-.67-1.5-1.5v-2.6c0-.83.67-1.5 1.5-1.5h4.7V6.1c0-1.31 1.6-1.98 2.55-1.06l6.1 5.9c.29.28.45.66.45 1.06Z',
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-arr`} x1="5" y1="4" x2="19" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
      </defs>
      {/* 3D Bottom Extrusion (consistent downward light-source depth!) */}
      <path transform="translate(0, 1.8)" d={paths[direction]} fill="#1e293b" />
      <path d={paths[direction]} fill={`url(#${id}-arr)`} stroke="#334155" strokeWidth="0.45" />
    </svg>
  );
};

/**
 * 3D Close X Icon
 */
export const CloseIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-x`} x1="6" y1="6" x2="18" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="45%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
      </defs>
      <g transform="translate(0, 1.4)">
        <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
      </g>
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke={`url(#${id}-x)`} strokeWidth="3.0" strokeLinecap="round" />
      <path d="M6.5 6.3l4.2 4.2M17.5 6.3l-4.2 4.2" stroke="rgba(255,255,255,0.65)" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
};

/**
 * 3D Checkmark Badge Icon
 */
export const CheckIcon3D: React.FC<Icon3DProps> = ({ size = 17, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${id}-chk`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#86efac" />
          <stop offset="55%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#15803d" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="13.2" r="9.4" fill="#14532d" />
      <circle cx="12" cy="11.5" r="9.4" fill={`url(#${id}-chk)`} />
      <ellipse cx="9.3" cy="6.7" rx="3.8" ry="1.4" transform="rotate(-22 9.3 6.7)" fill="#ffffff" opacity="0.45" />
      <path transform="translate(0, 0.8)" d="M7.6 11.7l2.9 2.9 5.9-6" stroke="#14532d" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.6 11.7l2.9 2.9 5.9-6" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

/**
 * 3D Mechanical Keyboard Icon
 */
export const KeyboardIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-chassis`} x1="2" y1="6" x2="22" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
      </defs>
      {/* 3D Extruded Aluminum Base */}
      <rect x="2" y="7.5" width="20" height="12.2" rx="2.6" fill="#1e293b" />
      <rect x="2" y="5.6" width="20" height="12.2" rx="2.6" fill={`url(#${id}-chassis)`} stroke="rgba(255,255,255,0.45)" strokeWidth="0.6" />
      {/* Raised 3D Keycaps */}
      <rect x="4.3" y="8.2" width="2.6" height="2.4" rx="0.6" fill="#ffffff" />
      <rect x="8.1" y="8.2" width="2.6" height="2.4" rx="0.6" fill="#ffffff" />
      <rect x="11.9" y="8.2" width="2.6" height="2.4" rx="0.6" fill="#ffffff" />
      <rect x="15.7" y="8.2" width="4.0" height="2.4" rx="0.6" fill="#fbbf24" />
      <rect x="4.3" y="11.9" width="2.6" height="2.4" rx="0.6" fill="#f1f5f9" />
      <rect x="8.1" y="11.9" width="7.6" height="2.4" rx="0.6" fill="#ffffff" />
      <rect x="17.0" y="11.9" width="2.7" height="2.4" rx="0.6" fill="#38bdf8" />
    </svg>
  );
};

/**
 * 3D Glossy Smartphone Icon
 */
export const SmartphoneIcon3D: React.FC<Icon3DProps> = ({ size = 18, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-body`} x1="6" y1="2" x2="18" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <linearGradient id={`${id}-screen`} x1="8" y1="4" x2="16" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="55%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      {/* Extruded Frame */}
      <rect x="6" y="3.5" width="12" height="19" rx="2.6" fill="#1e293b" />
      {/* Metallic Phone Bezel */}
      <rect x="6" y="1.8" width="12" height="19" rx="2.6" fill={`url(#${id}-body)`} stroke="rgba(255,255,255,0.65)" strokeWidth="0.6" />
      {/* Glowing OLED Screen */}
      <rect x="7.6" y="3.8" width="8.8" height="14" rx="1.2" fill={`url(#${id}-screen)`} />
      {/* Diagonal Screen Sheen */}
      <path d="M8.2 11.5l6.5-7.2h1.4l-7.9 8.7v-1.5Z" fill="#ffffff" opacity="0.32" />
      {/* Earpiece & Home Indicator */}
      <rect x="10.4" y="2.6" width="3.2" height="0.7" rx="0.35" fill="#334155" />
      <circle cx="12" cy="19.3" r="0.85" fill="#1e293b" />
    </svg>
  );
};

/**
 * 3D Dual Opposing Swap Arrows Icon (256 Tile Power-Up)
 */
export const SwapIcon3D: React.FC<Icon3DProps> = ({ size = 19, className = '' }) => {
  const id = useId();
  const topArrow =
    'M4.2 8.2c0-.66.54-1.2 1.2-1.2h9.2V4.7c0-.98 1.15-1.5 1.9-.86l4.3 3.7c.54.46.54 1.3 0 1.76l-4.3 3.7c-.75.64-1.9.12-1.9-.86V9.8H5.4c-.66 0-1.2-.54-1.2-1.2V8.2Z';
  const bottomArrow =
    'M19.8 15.8c0 .66-.54 1.2-1.2 1.2H9.4v2.3c0 .98-1.15 1.5-1.9.86l-4.3-3.7c-.54-.46-.54-1.3 0-1.76l4.3-3.7c.75-.64 1.9-.12 1.9.86v2.34h9.2c.66 0 1.2.54 1.2 1.2v.4Z';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-top`} x1="4" y1="4" x2="20" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93e2ff" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id={`${id}-bot`} x1="4" y1="12" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      {/* Top 3D Cyan Arrow */}
      <path transform="translate(0, 1.5)" d={topArrow} fill="#0c4a6e" />
      <path d={topArrow} fill={`url(#${id}-top)`} stroke="rgba(255,255,255,0.6)" strokeWidth="0.4" />
      {/* Bottom 3D Amber Arrow */}
      <path transform="translate(0, 1.5)" d={bottomArrow} fill="#78350f" />
      <path d={bottomArrow} fill={`url(#${id}-bot)`} stroke="rgba(255,255,255,0.6)" strokeWidth="0.4" />
    </svg>
  );
};

/**
 * 3D Remove Same-Number Tiles Sweep Icon (512 Tile Power-Up)
 */
export const RemoveTilesIcon3D: React.FC<Icon3DProps> = ({ size = 19, className = '' }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`icon-3d ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-body`} x1="6" y1="6" x2="18" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fda4af" />
          <stop offset="45%" stopColor="#f43f5e" />
          <stop offset="100%" stopColor="#be123c" />
        </linearGradient>
        <linearGradient id={`${id}-lid`} x1="4" y1="3" x2="20" y2="7" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff1f2" />
          <stop offset="100%" stopColor="#fda4af" />
        </linearGradient>
      </defs>
      {/* Extruded 3D Can Depth */}
      <path
        transform="translate(0, 1.6)"
        d="M6.4 7.8h11.2l-1 11.4c-.1 1.15-1.05 2.05-2.2 2.05H9.6c-1.15 0-2.1-.9-2.2-2.05l-1-11.4Z"
        fill="#6b0724"
      />
      {/* Glossy Ruby Bin Body */}
      <path
        d="M6.4 7.8h11.2l-1 11.4c-.1 1.15-1.05 2.05-2.2 2.05H9.6c-1.15 0-2.1-.9-2.2-2.05l-1-11.4Z"
        fill={`url(#${id}-body)`}
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="0.45"
      />
      {/* Vertical Slats on Can */}
      <path d="M10.1 10.6v7.4M13.9 10.6v7.4" stroke="#ffe4e6" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      {/* 3D Sculpted Lid + Handle */}
      <path d="M9.4 4.8V3.8c0-.55.45-1 1-1h3.2c.55 0 1 .45 1 1v1" stroke="#ffe4e6" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="4.5" y="5.7" width="15" height="2.4" rx="1.2" fill="#881337" />
      <rect x="4.5" y="4.7" width="15" height="2.4" rx="1.2" fill={`url(#${id}-lid)`} />
    </svg>
  );
};
