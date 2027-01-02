import React, { useEffect, useState } from 'react';
import { getAvatarColor, getAvatarInitials } from '../utils/avatar';

interface UserAvatarProps {
  alias: string;
  photoUrl?: string;
  size?: number;
  className?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  alias,
  photoUrl = '',
  size = 32,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const cleanPhoto = photoUrl.trim();
  const normalized = alias.trim().toLowerCase();
  const isGuest = !normalized || normalized === 'guest' || normalized === 'anonymous';
  const bg = isGuest ? '#64748b' : getAvatarColor(alias);

  if (cleanPhoto && !imgFailed) {
    return (
      <img
        src={cleanPhoto}
        alt={`${alias || 'Player'} avatar`}
        width={size}
        height={size}
        className={`user-avatar-img ${className}`}
        style={{ width: size, height: size }}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <span
      className={`user-avatar-fallback ${isGuest ? 'is-guest' : ''} ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: bg,
        fontSize: Math.max(10, Math.round(size * 0.42)),
      }}
      aria-hidden="true"
    >
      {getAvatarInitials(alias)}
    </span>
  );
};
