/**
 * Media URL resolution and strict CI-only sample audio gating.
 * Never falls back to synthetic audio unless PUBLIC_USE_SAMPLE_AUDIO="true" (CI/E2E only).
 */
export function normalizeMediaPath(relativePath: string): string {
  return relativePath.trim().replace(/^\/+/, '');
}

export function getMediaBaseUrl(): string {
  return (import.meta.env.PUBLIC_MEDIA_BASE_URL || '').trim().replace(/\/+$/, '');
}

export function isSampleAudioEnabled(): boolean {
  return (import.meta.env.PUBLIC_USE_SAMPLE_AUDIO || '').trim().toLowerCase() === 'true';
}

export function resolveMediaUrl(relativePath: string): string | null {
  if (!relativePath) return null;
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }

  const normalized = normalizeMediaPath(relativePath);
  const baseUrl = getMediaBaseUrl();

  if (normalized.startsWith('sample-audio/')) {
    return isSampleAudioEnabled() ? `/${normalized}` : null;
  }

  if (baseUrl) {
    const encodedPath = normalized
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `${baseUrl}/${encodedPath}`;
  }

  return null;
}
