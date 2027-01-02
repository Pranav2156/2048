/**
 * Computes a Gravatar URL from an email address using Web Crypto SHA-256
 * (no external dependencies; works securely in browser contexts).
 */
export async function computeGravatarUrl(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || typeof crypto === 'undefined' || !crypto.subtle) {
    return '';
  }

  try {
    const encoded = new TextEncoder().encode(normalized);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `https://www.gravatar.com/avatar/${hex}?s=128&d=identicon`;
  } catch {
    return '';
  }
}

export function isValidPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > 12000) return false;
  return (
    /^https:\/\/\S+$/i.test(trimmed) ||
    /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

/**
 * Center-crops and compresses any chosen image file to a small square avatar
 * (<= 11.5 KB data URL) so it stores directly in Firestore on the free Spark plan.
 */
export async function compressProfileImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, WebP, or GIF).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is too large (max 10 MB before compression).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcSize = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (srcSize <= 0) {
      throw new Error('Invalid image dimensions.');
    }
    const sx = Math.floor(((img.naturalWidth || img.width) - srcSize) / 2);
    const sy = Math.floor(((img.naturalHeight || img.height) - srcSize) / 2);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable.');
    }

    const attempts: { size: number; mime: string; quality: number }[] = [
      { size: 72, mime: 'image/webp', quality: 0.8 },
      { size: 72, mime: 'image/jpeg', quality: 0.78 },
      { size: 64, mime: 'image/webp', quality: 0.65 },
      { size: 64, mime: 'image/jpeg', quality: 0.62 },
      { size: 48, mime: 'image/jpeg', quality: 0.52 },
    ];

    for (const attempt of attempts) {
      canvas.width = attempt.size;
      canvas.height = attempt.size;
      ctx.clearRect(0, 0, attempt.size, attempt.size);
      ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, attempt.size, attempt.size);

      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      if (isValidPhotoUrl(dataUrl) && dataUrl.length <= 11500) {
        return dataUrl;
      }
    }

    throw new Error('Could not compress image small enough. Try a simpler image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const AVATAR_PALETTE = [
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#ef4444',
];

export function getAvatarColor(seed: string): string {
  const clean = seed.trim() || 'A';
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function getAvatarInitials(alias: string): string {
  const clean = alias.trim();
  if (!clean || clean.toLowerCase() === 'anonymous') return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}
