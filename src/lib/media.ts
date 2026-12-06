/**
 * Resolves a relative media path (e.g., "audio/track.mp3", "books/gdms.pdf", or
 * "sample-audio/track-01-simran.wav") against PUBLIC_MEDIA_BASE_URL when configured
 * (e.g., https://storage.googleapis.com/gurmat-sidhant-dev-media), or falls back to local public/ assets.
 */
export function normalizeMediaPath(relativePath: string): string {
  return relativePath.trim().replace(/^\/+/, '');
}

export function getMediaBaseUrl(): string {
  return (import.meta.env.PUBLIC_MEDIA_BASE_URL || '').trim().replace(/\/+$/, '');
}

export function resolveMediaUrl(relativePath: string): string {
  if (!relativePath) {
    return '/sample-audio/track-01-simran.wav';
  }
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }

  const normalized = normalizeMediaPath(relativePath);
  const baseUrl = getMediaBaseUrl();

  // Always serve local spike sample audio from public/ when explicitly referenced
  if (normalized.startsWith('sample-audio/')) {
    return `/${normalized}`;
  }

  if (baseUrl) {
    // Encode path segments safely (handles spaces/special chars in legacy filenames)
    const encodedPath = normalized
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `${baseUrl}/${encodedPath}`;
  }

  return `/${normalized}`;
}
