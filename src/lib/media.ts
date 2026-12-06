/**
 * Resolves a relative media path (e.g., "sample-audio/track-01-simran.wav" or "audio/track.mp3")
 * against PUBLIC_MEDIA_BASE_URL when configured, or falls back to local public/ assets.
 */
export function resolveMediaUrl(relativePath: string): string {
  if (!relativePath) {
    return '/sample-audio/track-01-simran.wav';
  }
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }

  const normalized = relativePath.replace(/^\/+/, '');
  const baseUrl = (import.meta.env.PUBLIC_MEDIA_BASE_URL || '').trim().replace(/\/+$/, '');

  // Always serve local spike sample audio from public/ when explicitly referenced
  if (normalized.startsWith('sample-audio/')) {
    return `/${normalized}`;
  }

  if (baseUrl) {
    return `${baseUrl}/${normalized}`;
  }

  return `/${normalized}`;
}

export function getMediaBaseUrl(): string {
  return (import.meta.env.PUBLIC_MEDIA_BASE_URL || '').trim().replace(/\/+$/, '');
}
