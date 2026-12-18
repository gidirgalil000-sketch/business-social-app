const DEFAULT_CLOUDINARY_TRANSFORM = 'f_auto,q_auto:best,w_1200';

/**
 * Injects Cloudinary automatic HD delivery optimization parameters (`f_auto,q_auto:best,w_1200`)
 * when rendering images hosted on Cloudinary, leaving non-Cloudinary URLs and raw stored
 * values untouched.
 */
export function optimizeCloudinaryImageUrl(
  url?: string | null,
  transform: string = DEFAULT_CLOUDINARY_TRANSFORM
): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  if (!/^https?:\/\/res\.cloudinary\.com\//i.test(trimmed)) {
    return trimmed;
  }

  const uploadMarker = '/image/upload/';
  const uploadIdx = trimmed.indexOf(uploadMarker);
  if (uploadIdx === -1) {
    return trimmed;
  }

  const prefix = trimmed.slice(0, uploadIdx + uploadMarker.length);
  const rest = trimmed.slice(uploadIdx + uploadMarker.length);
  if (!rest) {
    return trimmed;
  }

  const slashIdx = rest.indexOf('/');
  const firstSegment = slashIdx === -1 ? '' : rest.slice(0, slashIdx);
  if (firstSegment === 'f_auto,q_auto,w_500' && slashIdx !== -1) {
    return `${prefix}${transform}/${rest.slice(slashIdx + 1)}`;
  }

  if (
    firstSegment.includes('f_auto') &&
    firstSegment.includes('q_auto') &&
    /(?:^|,)w_\d+/i.test(firstSegment)
  ) {
    return trimmed;
  }

  return `${prefix}${transform}/${rest}`;
}
