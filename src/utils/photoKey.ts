/**
 * Normalizes a photo URL (raw or Cloudinary-optimized) to its canonical underlying asset string
 * so per-photo like keys never break when delivery transforms change.
 */
export function normalizePhotoUrlForKey(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';

  if (/^https?:\/\/res\.cloudinary\.com\//i.test(trimmed)) {
    const marker = '/image/upload/';
    const idx = trimmed.indexOf(marker);
    if (idx !== -1) {
      const prefix = trimmed.slice(0, idx + marker.length);
      const rest = trimmed.slice(idx + marker.length);
      const slashIdx = rest.indexOf('/');
      if (slashIdx !== -1) {
        const firstSeg = rest.slice(0, slashIdx);
        if (
          firstSeg.includes('f_auto') ||
          firstSeg.includes('q_auto') ||
          /(?:^|,)w_\d+/i.test(firstSeg)
        ) {
          return `${prefix}${rest.slice(slashIdx + 1)}`;
        }
      }
    }
  }

  return trimmed;
}

function fnv1aHexPair(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

/**
 * Deterministic short ID for any photo URL using only `[a-z0-9_]` characters.
 */
export function getPhotoKey(photoUrl: string): string {
  const normalized = normalizePhotoUrlForKey(photoUrl);
  if (!normalized) return '';
  return `p_${fnv1aHexPair(normalized)}`;
}

/**
 * Scoped key for looking up whether the viewer liked a specific user's photo.
 */
export function buildScopedPhotoKey(targetUserId: string, photoUrlOrKey: string): string {
  const photoKey = photoUrlOrKey.startsWith('p_') && /^[a-z0-9_]+$/i.test(photoUrlOrKey)
    ? photoUrlOrKey
    : getPhotoKey(photoUrlOrKey);
  if (!targetUserId || !photoKey) return '';
  return `${targetUserId}::${photoKey}`;
}

/**
 * Generates a Firestore-safe document ID (`<= 128` chars, `^[a-zA-Z0-9_-]+$`)
 * for a unique (fromUserId, toUserId, photoKey) photo like record.
 */
export function buildPhotoLikeDocId(
  fromUserId: string,
  toUserId: string,
  photoKey: string
): string {
  const sanitize = (val: string) => val.replace(/[^a-zA-Z0-9_-]/g, '_');
  const candidate = `photo_${sanitize(fromUserId)}_${sanitize(toUserId)}_${sanitize(photoKey)}`;
  if (candidate.length <= 128) {
    return candidate;
  }
  return `photo_${fnv1aHexPair(fromUserId)}_${fnv1aHexPair(toUserId)}_${sanitize(photoKey)}`.slice(
    0,
    128
  );
}
