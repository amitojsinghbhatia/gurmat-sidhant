/**
 * Persistent Kirtan Mini-Player Controller (Astro <ClientRouter /> + transition:persist).
 *
 * Wave 10 single-track long-form listening architecture:
 * - Hidden until first user play (`.mini-player.is-hidden` + `hidden`).
 * - NEVER assigns `audio.src` before user presses Play (zero unsolicited CloudFront requests).
 * - Persists `{ version: 3, trackId, currentTime, volume }` in `gs_player_state_v3`
 *   (with graceful fallback read of legacy `gs_player_state_v2`), resolving fresh URLs lazily
 *   from `/kirtan-catalog.json`.
 * - Single-track controls: -15s / Play-Pause / +15s, seek scrubber, clock, strictly 1× playback
 *   rate, keyboard shortcuts (`Space`, `ArrowLeft`/`ArrowRight`), Media Session metadata + seek
 *   actions, and mobile 2px top progress bar.
 * - Throttles listening history writes to once per 20s + immediate flush on pause/track change.
 * - Anti-skip unique played-seconds tracker (`getPlayedRatio()`): auto-marks signed-in user as
 *   listened when `ratio >= 0.8` (4s toast) or prompts non-blockingly when `ratio < 0.8`.
 */

import {
  isUserSignedIn,
  markTrackListened,
  saveHistoryProgress,
} from './userActions';

export interface PlayerTrack {
  id: string;
  titlePa: string;
  titleHi: string;
  titleRoman: string;
  artistPa: string;
  artistHi: string;
  artistRoman: string;
  categoryPa?: string;
  categoryHi?: string;
  categoryRoman?: string;
  audioUrl: string;
  artworkUrl?: string | null;
  durationSec?: number | null;
}

interface PersistedPlayerStateV3 {
  version: 3;
  trackId: string | null;
  currentTime: number;
  volume: number;
  muted?: boolean;
}

interface LegacyPersistedPlayerStateV2 {
  version: 2;
  queueIds?: string[];
  currentIndex?: number;
  currentTime?: number;
  volume?: number;
}

const STORAGE_KEY_V3 = 'gs_player_state_v3';
const LEGACY_STORAGE_KEY_V2 = 'gs_player_state_v2';
const HISTORY_THROTTLE_MS = 20_000;
const SKIP_DELTA_SEC = 15;

let catalogCache: Map<string, PlayerTrack> | null = null;
let catalogPromise: Promise<Map<string, PlayerTrack>> | null = null;

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatAriaDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0 seconds';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  if (mins === 0) return `${secs} seconds`;
  return `${mins} minutes ${secs} seconds`;
}

function getPageLang(): 'pa' | 'hi' {
  return document.documentElement.lang === 'hi' ? 'hi' : 'pa';
}

function getLocalizedTrackTitle(track: PlayerTrack): string {
  return getPageLang() === 'hi' ? track.titleHi : track.titlePa;
}

function getLocalizedArtist(track: PlayerTrack): string {
  return getPageLang() === 'hi' ? track.artistHi : track.artistPa;
}

export async function loadKirtanCatalog(): Promise<Map<string, PlayerTrack>> {
  if (catalogCache) return catalogCache;
  if (!catalogPromise) {
    catalogPromise = (async () => {
      const map = new Map<string, PlayerTrack>();
      try {
        const res = await fetch('/kirtan-catalog.json');
        if (!res.ok) return map;
        const rows = (await res.json()) as Array<PlayerTrack & { playable?: boolean }>;
        for (const r of rows) {
          if (r && r.id && r.audioUrl) {
            map.set(r.id, r);
          }
        }
      } catch {
        // Ignore network/offline failure
      }
      catalogCache = map;
      return map;
    })();
  }
  return catalogPromise;
}

export class PersistentPlayerController {
  private currentTrack: PlayerTrack | null = null;
  private visible = false;
  private boundAudio: HTMLAudioElement | null = null;
  private isSeeking = false;
  private lastSavedStateAt = 0;
  private lastHistorySavedAt = 0;
  private lastReportedPlayId: string | null = null;
  private keyboardBound = false;
  private youtubePauseBound = false;
  private historyFlushBound = false;
  private lastNonZeroVolume = 1;

  // Anti-skip unique played-seconds tracker
  private playedSeconds = new Set<number>();
  private coverageTrackId: string | null = null;
  private lastObservedTime: number | null = null;
  private lastObservedWallMs: number | null = null;
  private mediaSeeking = false;
  private coverageFinished = false;
  private pendingPromptTrack: { track: PlayerTrack; durationSec?: number } | null = null;
  private toastTimerId: number | null = null;

  private getEl<T extends Element = HTMLElement>(selector: string): T | null {
    return document.querySelector<T>(selector);
  }

  private getAudio(): HTMLAudioElement | null {
    return this.getEl<HTMLAudioElement>('[data-testid="player-audio"]');
  }

  private loadState(): PersistedPlayerStateV3 | null {
    try {
      const rawV3 = localStorage.getItem(STORAGE_KEY_V3);
      if (rawV3) {
        const parsed = JSON.parse(rawV3) as Partial<PersistedPlayerStateV3>;
        if (parsed.version === 3) {
          return {
            version: 3,
            trackId: typeof parsed.trackId === 'string' && parsed.trackId.length > 0 ? parsed.trackId : null,
            currentTime: typeof parsed.currentTime === 'number' ? parsed.currentTime : 0,
            volume: typeof parsed.volume === 'number' ? parsed.volume : 1,
            muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
          };
        }
      }

      // Graceful fallback read for legacy v2 queue state
      const rawV2 = localStorage.getItem(LEGACY_STORAGE_KEY_V2);
      if (rawV2) {
        const legacy = JSON.parse(rawV2) as Partial<LegacyPersistedPlayerStateV2>;
        if (legacy.version === 2 && Array.isArray(legacy.queueIds) && legacy.queueIds.length > 0) {
          const idx =
            typeof legacy.currentIndex === 'number' &&
            legacy.currentIndex >= 0 &&
            legacy.currentIndex < legacy.queueIds.length
              ? legacy.currentIndex
              : 0;
          const id = legacy.queueIds[idx];
          return {
            version: 3,
            trackId: typeof id === 'string' && id.length > 0 ? id : null,
            currentTime: typeof legacy.currentTime === 'number' ? legacy.currentTime : 0,
            volume: typeof legacy.volume === 'number' ? legacy.volume : 1,
            muted: false,
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  private saveState(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastSavedStateAt < 2000) return;
    this.lastSavedStateAt = now;
    try {
      const audio = this.getAudio();
      const state: PersistedPlayerStateV3 = {
        version: 3,
        trackId: this.currentTrack?.id ?? null,
        currentTime: audio ? audio.currentTime : 0,
        volume: audio ? audio.volume : 1,
        muted: audio ? audio.muted : false,
      };
      localStorage.setItem(STORAGE_KEY_V3, JSON.stringify(state));
    } catch {
      // Ignore storage failures
    }
  }

  public getCurrentTrack(): PlayerTrack | null {
    return this.currentTrack;
  }

  private resetCoverage(trackId: string | null, startSec = 0): void {
    this.playedSeconds.clear();
    this.coverageTrackId = trackId;
    this.lastObservedTime = Number.isFinite(startSec) ? Math.max(0, startSec) : 0;
    this.lastObservedWallMs = performance.now();
    this.mediaSeeking = false;
    this.coverageFinished = false;
  }

  private recordContinuousCoverage(audio: HTMLAudioElement, allowEnded = false): void {
    const track = this.currentTrack;
    if (!track) return;
    if (this.coverageTrackId !== track.id) {
      this.resetCoverage(track.id, audio.currentTime || 0);
      return;
    }

    const now = performance.now();
    const current = Number.isFinite(audio.currentTime) ? Math.max(0, audio.currentTime) : 0;

    if ((!allowEnded && audio.paused) || this.isSeeking || this.mediaSeeking) {
      this.lastObservedTime = current;
      this.lastObservedWallMs = now;
      return;
    }

    if (this.lastObservedTime === null || this.lastObservedWallMs === null) {
      this.lastObservedTime = current;
      this.lastObservedWallMs = now;
      return;
    }

    const deltaMedia = current - this.lastObservedTime;
    const deltaWall = Math.max(0, (now - this.lastObservedWallMs) / 1000);
    const maxContinuousDelta = Math.max(2.5, deltaWall + 1.5);

    if (deltaMedia > 0 && deltaMedia <= maxContinuousDelta) {
      const startBucket = Math.max(0, Math.floor(this.lastObservedTime));
      const endBucket = Math.max(startBucket, Math.floor(current));
      for (let sec = startBucket; sec <= endBucket; sec += 1) {
        this.playedSeconds.add(sec);
      }
    }

    this.lastObservedTime = current;
    this.lastObservedWallMs = now;
  }

  /**
   * Returns the unique fraction [0, 1] of the current track actually played continuously
   * (excluding skipped/seeked ranges).
   */
  public getPlayedRatio(): number {
    const audio = this.getAudio();
    const track = this.currentTrack;
    const duration =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : track?.durationSec && track.durationSec > 0
          ? track.durationSec
          : 0;
    if (duration <= 0) return 0;

    const totalBuckets = Math.max(1, Math.floor(duration));
    let covered = 0;
    for (const sec of this.playedSeconds) {
      if (sec >= 0 && sec < totalBuckets) {
        covered += 1;
      }
    }
    return Math.min(1, covered / totalBuckets);
  }

  private hideListenedPrompt(): void {
    this.pendingPromptTrack = null;
    const promptEl = this.getEl<HTMLElement>('[data-testid="player-mark-listened-prompt"]');
    if (promptEl) promptEl.hidden = true;
  }

  private showListenedToast(): void {
    const toastEl = this.getEl<HTMLElement>('[data-testid="player-listened-toast"]');
    if (!toastEl) return;
    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
      this.toastTimerId = null;
    }
    toastEl.hidden = false;
    this.toastTimerId = window.setTimeout(() => {
      toastEl.hidden = true;
      this.toastTimerId = null;
    }, 4000);
  }

  private showFinishPrompt(track: PlayerTrack, ratio: number, durationSec?: number): void {
    const promptEl = this.getEl<HTMLElement>('[data-testid="player-mark-listened-prompt"]');
    const textEl = promptEl?.querySelector<HTMLElement>('[data-player-prompt-text]');
    if (!promptEl || !textEl) return;

    this.pendingPromptTrack = { track, durationSec };
    const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
    const lang = getPageLang();
    const title = getLocalizedTrackTitle(track);

    const enText = `Finished "${title}" (${pct}% played). Mark as listened?`;
    const nativeText =
      lang === 'hi'
        ? `"${title}" पूर्ण हुआ (${pct}% सुना)। सुना हुआ चिह्नित करें?`
        : `"${title}" ਪੂਰਾ ਹੋਇਆ (${pct}% ਸੁਣਿਆ)। ਸੁਣਿਆ ਵਜੋਂ ਦਰਜ ਕਰੀਏ?`;

    textEl.textContent = '';
    const enSpan = document.createElement('span');
    enSpan.setAttribute('data-ui-en', '');
    enSpan.textContent = enText;
    const nativeSpan = document.createElement('span');
    nativeSpan.setAttribute('data-ui-native', '');
    nativeSpan.textContent = nativeText;
    textEl.appendChild(enSpan);
    textEl.appendChild(nativeSpan);

    promptEl.hidden = false;
  }

  private async handleTrackFinished(
    track: PlayerTrack,
    ratio: number,
    durationSec?: number,
  ): Promise<void> {
    const signedIn = await isUserSignedIn();
    if (!signedIn) return;

    const lang = getPageLang();
    const title = getLocalizedTrackTitle(track);

    if (ratio >= 0.8) {
      this.hideListenedPrompt();
      await markTrackListened({
        id: track.id,
        title,
        url: `/${lang}/kirtan/track/${track.id}`,
        audioUrl: track.audioUrl,
        durationSec,
        lang,
      });
      this.showListenedToast();
    } else {
      this.showFinishPrompt(track, ratio, durationSec);
    }
  }

  private showPlayer(): void {
    this.visible = true;
    const aside = this.getEl<HTMLElement>('[data-testid="mini-player"]');
    if (aside) {
      aside.hidden = false;
      aside.classList.remove('is-hidden');
    }
  }

  public sync(): void {
    const audio = this.getAudio();
    if (!audio) return;

    if (this.boundAudio !== audio) {
      this.boundAudio = audio;
      this.bindPlayerDom(audio);
      this.setupMediaSession();
    }

    if (!this.keyboardBound) {
      this.keyboardBound = true;
      this.bindKeyboardShortcuts();
    }

    if (!this.youtubePauseBound) {
      this.youtubePauseBound = true;
      this.bindYoutubeAutoPause();
    }

    if (!this.historyFlushBound) {
      this.historyFlushBound = true;
      document.addEventListener('astro:before-swap', () => {
        void this.flushHistory();
      });
      window.addEventListener('pagehide', () => {
        void this.flushHistory();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          void this.flushHistory();
        }
      });
    }

    this.bindPageTrackControls();
    this.renderUi();
  }

  private bindYoutubeAutoPause(): void {
    const YOUTUBE_SELECTOR =
      'a[href*="youtube.com"], a[href*="youtu.be"], [data-testid="track-youtube-link"], [data-testid="track-expanded-youtube-link"], [data-testid="track-youtube-embed"]';

    const handleYoutubeInteraction = (ev: MouseEvent) => {
      if (ev.type === 'auxclick' && ev.button !== 1) return;
      const target = ev.target as HTMLElement | null;
      if (!target?.closest(YOUTUBE_SELECTOR)) return;
      if (this.currentTrack) {
        this.pause();
      }
    };

    document.addEventListener('click', handleYoutubeInteraction, { capture: true });
    document.addEventListener('auxclick', handleYoutubeInteraction, { capture: true });
  }

  public skipBy(deltaSec: number): void {
    const audio = this.getAudio();
    if (!audio || !this.currentTrack) return;
    const rawTarget = (audio.currentTime || 0) + deltaSec;
    const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Math.max(0, rawTarget);
    const clamped = Math.max(0, Math.min(max, rawTarget));
    audio.currentTime = clamped;
    this.lastObservedTime = clamped;
    this.lastObservedWallMs = performance.now();
    this.saveState(true);
    this.renderProgress();
  }

  public toggleMute(): void {
    const audio = this.getAudio();
    if (!audio) return;
    if (audio.muted || audio.volume === 0) {
      audio.muted = false;
      audio.volume = this.lastNonZeroVolume > 0.02 ? this.lastNonZeroVolume : 1;
    } else {
      this.lastNonZeroVolume = audio.volume;
      audio.muted = true;
    }
    this.renderVolumeUi();
    this.saveState(true);
  }

  public setVolume(nextVol: number): void {
    const audio = this.getAudio();
    if (!audio || !Number.isFinite(nextVol)) return;
    const v = Math.max(0, Math.min(1, nextVol));
    audio.volume = v;
    if (v === 0) {
      audio.muted = true;
    } else {
      audio.muted = false;
      this.lastNonZeroVolume = v;
    }
    this.renderVolumeUi();
  }

  private bindPlayerDom(audio: HTMLAudioElement): void {
    audio.defaultPlaybackRate = 1;
    audio.playbackRate = 1;

    const saved = this.loadState();
    if (saved) {
      const savedVol = Math.max(
        0,
        Math.min(1, Number.isFinite(saved.volume) ? saved.volume : 1),
      );
      if (savedVol > 0) {
        this.lastNonZeroVolume = savedVol;
      }
      audio.volume = savedVol;
      audio.muted = Boolean(saved.muted) || savedVol === 0;
    }

    const playBtn = this.getEl<HTMLButtonElement>('[data-testid="player-play-btn"]');
    const skipBackBtn = this.getEl<HTMLButtonElement>('[data-testid="player-skip-back-btn"]');
    const skipFwdBtn = this.getEl<HTMLButtonElement>('[data-testid="player-skip-fwd-btn"]');
    const volumeGroup = this.getEl<HTMLElement>('[data-testid="player-volume-group"]');
    const muteBtn = this.getEl<HTMLButtonElement>('[data-testid="player-mute-btn"]');
    const volumeSlider = this.getEl<HTMLInputElement>('[data-testid="player-volume-slider"]');
    const closeBtn = this.getEl<HTMLButtonElement>('[data-testid="player-close-btn"]');
    const seekInput = this.getEl<HTMLInputElement>('[data-testid="player-seek"]');
    const promptConfirm = this.getEl<HTMLButtonElement>('[data-testid="player-prompt-confirm"]');
    const promptDismiss = this.getEl<HTMLButtonElement>('[data-testid="player-prompt-dismiss"]');

    promptConfirm?.addEventListener('click', async () => {
      const pending = this.pendingPromptTrack;
      if (!pending) {
        this.hideListenedPrompt();
        return;
      }
      promptConfirm.disabled = true;
      try {
        const lang = getPageLang();
        await markTrackListened({
          id: pending.track.id,
          title: getLocalizedTrackTitle(pending.track),
          url: `/${lang}/kirtan/track/${pending.track.id}`,
          audioUrl: pending.track.audioUrl,
          durationSec: pending.durationSec,
          lang,
        });
        this.hideListenedPrompt();
        this.showListenedToast();
      } finally {
        promptConfirm.disabled = false;
      }
    });

    promptDismiss?.addEventListener('click', () => {
      this.hideListenedPrompt();
    });

    playBtn?.addEventListener('click', () => {
      void this.togglePlay();
    });
    skipBackBtn?.addEventListener('click', () => {
      this.skipBy(-SKIP_DELTA_SEC);
    });
    skipFwdBtn?.addEventListener('click', () => {
      this.skipBy(SKIP_DELTA_SEC);
    });
    muteBtn?.addEventListener('click', () => {
      this.toggleMute();
    });
    volumeSlider?.addEventListener('input', () => {
      this.setVolume(Number(volumeSlider.value));
    });
    volumeSlider?.addEventListener('change', () => {
      this.saveState(true);
    });
    volumeSlider?.addEventListener('pointerdown', () => {
      if (!volumeGroup) return;
      volumeGroup.classList.add('is-dragging');
      const clearDrag = () => {
        volumeGroup.classList.remove('is-dragging');
        window.removeEventListener('pointerup', clearDrag);
        window.removeEventListener('pointercancel', clearDrag);
      };
      window.addEventListener('pointerup', clearDrag, { once: true });
      window.addEventListener('pointercancel', clearDrag, { once: true });
    });
    closeBtn?.addEventListener('click', () => {
      this.dismiss();
    });

    audio.addEventListener('volumechange', () => {
      this.renderVolumeUi();
    });

    audio.addEventListener('ratechange', () => {
      if (audio.playbackRate !== 1) {
        audio.playbackRate = 1;
      }
    });

    const progressWrap = this.getEl<HTMLElement>('.mini-player__progress-wrap');
    const getSeekDuration = (): number => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) return audio.duration;
      const trackDur = this.currentTrack?.durationSec;
      if (typeof trackDur === 'number' && Number.isFinite(trackDur) && trackDur > 0) {
        return trackDur;
      }
      const maxAttr = seekInput ? Number(seekInput.max) : 0;
      return Number.isFinite(maxAttr) && maxAttr > 0 ? maxAttr : 0;
    };

    const previewSeekValue = (val: number): void => {
      if (!seekInput || !Number.isFinite(val)) return;
      const duration = getSeekDuration();
      const clamped = duration > 0 ? Math.max(0, Math.min(duration, val)) : Math.max(0, val);
      const pct = duration > 0 ? Math.min(100, (clamped / duration) * 100) : 0;
      if (duration > 0) {
        seekInput.max = String(duration);
      }
      seekInput.value = String(clamped);
      seekInput.style.setProperty('--progress', `${pct.toFixed(2)}%`);
      seekInput.setAttribute(
        'aria-valuetext',
        `${formatAriaDuration(clamped)} of ${formatAriaDuration(duration)}`,
      );
      const currentTimeEl = this.getEl('[data-testid="player-current-time"]');
      if (currentTimeEl) {
        currentTimeEl.textContent = formatClock(clamped);
      }
      const topBar = this.getEl<HTMLElement>('.mini-player__top-progress-bar');
      if (topBar) {
        topBar.style.width = `${pct.toFixed(2)}%`;
      }
    };

    const commitSeekValue = (val: number): void => {
      if (Number.isFinite(val)) {
        const duration = getSeekDuration();
        const clamped = duration > 0 ? Math.max(0, Math.min(duration, val)) : Math.max(0, val);
        previewSeekValue(clamped);
        if (audio.readyState >= 1) {
          audio.currentTime = clamped;
        } else {
          const seekWhenReady = () => {
            audio.currentTime = clamped;
          };
          audio.addEventListener('loadedmetadata', seekWhenReady, { once: true });
        }
        this.lastObservedTime = clamped;
        this.lastObservedWallMs = performance.now();
        this.saveState(true);
      }
      this.isSeeking = false;
      progressWrap?.classList.remove('is-seeking');
    };

    const valueFromClientX = (clientX: number): number | null => {
      if (!seekInput) return null;
      const rect = seekInput.getBoundingClientRect();
      if (rect.width <= 0) return null;
      const duration = getSeekDuration();
      if (duration <= 0) return null;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return ratio * duration;
    };

    if (seekInput) {
      let activeSeekPointerId: number | null = null;

      seekInput.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        activeSeekPointerId = ev.pointerId;
        this.isSeeking = true;
        progressWrap?.classList.add('is-seeking');
        try {
          seekInput.setPointerCapture(ev.pointerId);
        } catch {
          // Ignore if pointer capture is unavailable
        }
        const nextVal = valueFromClientX(ev.clientX);
        if (nextVal !== null) {
          previewSeekValue(nextVal);
        }
      });

      seekInput.addEventListener('pointermove', (ev) => {
        if (!this.isSeeking || activeSeekPointerId !== ev.pointerId) return;
        const nextVal = valueFromClientX(ev.clientX);
        if (nextVal !== null) {
          previewSeekValue(nextVal);
        }
      });

      const finishPointerSeek = (ev: PointerEvent) => {
        if (activeSeekPointerId !== ev.pointerId) return;
        activeSeekPointerId = null;
        try {
          if (seekInput.hasPointerCapture(ev.pointerId)) {
            seekInput.releasePointerCapture(ev.pointerId);
          }
        } catch {
          // Ignore
        }
        const nextVal = valueFromClientX(ev.clientX);
        commitSeekValue(nextVal !== null ? nextVal : Number(seekInput.value));
      };

      seekInput.addEventListener('pointerup', finishPointerSeek);
      seekInput.addEventListener('pointercancel', (ev) => {
        if (activeSeekPointerId !== ev.pointerId) return;
        activeSeekPointerId = null;
        this.isSeeking = false;
        progressWrap?.classList.remove('is-seeking');
        this.renderProgress();
      });

      seekInput.addEventListener('input', () => {
        this.isSeeking = true;
        progressWrap?.classList.add('is-seeking');
        previewSeekValue(Number(seekInput.value));
      });

      seekInput.addEventListener('change', () => {
        commitSeekValue(Number(seekInput.value));
      });
    }

    audio.addEventListener('seeking', () => {
      this.mediaSeeking = true;
      this.lastObservedTime = audio.currentTime || 0;
      this.lastObservedWallMs = performance.now();
    });

    audio.addEventListener('seeked', () => {
      this.mediaSeeking = false;
      this.lastObservedTime = audio.currentTime || 0;
      this.lastObservedWallMs = performance.now();
    });

    audio.addEventListener('play', () => {
      audio.defaultPlaybackRate = 1;
      audio.playbackRate = 1;
      this.updateMediaSessionState('playing');
      window.dispatchEvent(
        new CustomEvent('gs:audio-play', {
          detail: { trackId: this.currentTrack?.id ?? null },
        }),
      );
      const track = this.currentTrack;
      if (track) {
        if (this.coverageTrackId !== track.id || this.coverageFinished) {
          this.resetCoverage(track.id, audio.currentTime || 0);
        } else {
          this.lastObservedTime = audio.currentTime || 0;
          this.lastObservedWallMs = performance.now();
        }
        if (this.lastReportedPlayId !== track.id) {
          this.lastReportedPlayId = track.id;
          window.dispatchEvent(
            new CustomEvent('gs:media-play', {
              detail: {
                itemId: track.id,
                itemType: 'recording',
                lang: getPageLang(),
              },
            }),
          );
        }
      }
      this.renderUi();
    });

    audio.addEventListener('pause', () => {
      if (!this.currentTrack || !this.visible) return;
      this.updateMediaSessionState('paused');
      this.lastObservedTime = audio.currentTime || 0;
      this.lastObservedWallMs = performance.now();
      this.saveState(true);
      this.persistHistory(true);
      this.renderUi();
    });

    audio.addEventListener('loadedmetadata', () => {
      this.renderProgress();
    });

    audio.addEventListener('timeupdate', () => {
      this.recordContinuousCoverage(audio, false);
      this.renderProgress();
      this.saveState(false);
      if (!audio.paused && audio.currentTime > 1) {
        this.persistHistory(false);
      }
    });

    audio.addEventListener('ended', () => {
      this.recordContinuousCoverage(audio, true);
      const finishedTrack = this.currentTrack;
      const finishedDuration = Number.isFinite(audio.duration)
        ? Math.floor(audio.duration)
        : finishedTrack?.durationSec ?? undefined;
      const ratio = this.getPlayedRatio();
      this.coverageFinished = true;

      this.persistHistory(true);
      if (finishedTrack) {
        void this.handleTrackFinished(finishedTrack, ratio, finishedDuration);
      }
      this.renderUi();
    });
  }

  private bindKeyboardShortcuts(): void {
    document.addEventListener('keydown', (ev) => {
      if (!this.visible || ev.defaultPrevented) return;
      const target = ev.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (
        (ev.key === 'm' || ev.key === 'M') &&
        !ev.ctrlKey &&
        !ev.metaKey &&
        !ev.altKey &&
        this.currentTrack
      ) {
        ev.preventDefault();
        this.toggleMute();
        return;
      }

      if (
        tag === 'button' ||
        tag === 'a' ||
        Boolean(target?.closest('.track-row__summary'))
      ) {
        return;
      }

      if (ev.code === 'Space') {
        ev.preventDefault();
        void this.togglePlay();
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        this.skipBy(-SKIP_DELTA_SEC);
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        this.skipBy(SKIP_DELTA_SEC);
      }
    });
  }

  private readTrackFromDataset(ds: DOMStringMap): PlayerTrack | null {
    if (!ds.trackId || !ds.trackUrl) return null;
    const titlePa = ds.trackTitlePa || ds.trackTitle || 'Kirtan';
    const titleHi = ds.trackTitleHi || titlePa;
    const titleRoman = ds.trackTitleRoman || ds.trackTitle || '';
    const artistPa = ds.trackArtistPa || ds.trackArtist || 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ';
    const artistHi = ds.trackArtistHi || artistPa;
    const artistRoman = ds.trackArtistRoman || ds.trackArtist || 'Gurmat Sidhant';
    return {
      id: ds.trackId,
      titlePa,
      titleHi,
      titleRoman,
      artistPa,
      artistHi,
      artistRoman,
      categoryPa: ds.trackCategoryPa,
      categoryHi: ds.trackCategoryHi,
      categoryRoman: ds.trackCategoryRoman,
      audioUrl: ds.trackUrl,
      artworkUrl: ds.trackArtwork || null,
      durationSec: ds.trackDuration ? Number(ds.trackDuration) : null,
    };
  }

  private bindPageTrackControls(): void {
    // Individual track Play buttons (row quick play + expanded drawer Play Now + track page)
    document
      .querySelectorAll<HTMLButtonElement>(
        '[data-testid="track-play-btn"], [data-testid="track-expanded-play-btn"]',
      )
      .forEach((btn) => {
        if (btn.dataset.gsBound === '1') return;
        btn.dataset.gsBound = '1';
        btn.addEventListener('click', () => {
          const track = this.readTrackFromDataset(btn.dataset);
          if (!track) return;
          if (btn.dataset.trackToggle === '1' && this.visible && this.currentTrack?.id === track.id) {
            void this.togglePlay();
            return;
          }
          void this.playTrack(track);
        });
      });
  }

  private persistHistory(immediate: boolean): Promise<void> {
    const audio = this.getAudio();
    const track = this.currentTrack;
    if (!audio || !track) return Promise.resolve();

    const now = Date.now();
    if (!immediate && now - this.lastHistorySavedAt < HISTORY_THROTTLE_MS) {
      return Promise.resolve();
    }
    this.lastHistorySavedAt = now;

    const lang = getPageLang();
    return saveHistoryProgress(
      {
        id: `recording:${track.id}`,
        itemType: 'recording',
        title: getLocalizedTrackTitle(track),
        url: `/${lang}/kirtan/track/${track.id}`,
        positionSec: Math.floor(audio.currentTime || 0),
        durationSec: Number.isFinite(audio.duration) ? Math.floor(audio.duration) : track.durationSec ?? undefined,
        lang,
      },
      { immediate },
    );
  }

  public flushHistory(): Promise<void> {
    const audio = this.getAudio();
    if (!audio || !this.currentTrack) return Promise.resolve();
    if (audio.currentTime > 0 || !audio.paused) {
      this.saveState(true);
      return this.persistHistory(true);
    }
    return Promise.resolve();
  }

  public async playTrackById(
    trackId: string,
    startSec = 0,
    options?: { restart?: boolean },
  ): Promise<void> {
    const cleanId = trackId.replace(/^recording:/, '');
    const catalog = await loadKirtanCatalog();
    const track = catalog.get(cleanId);
    if (track) {
      await this.playTrack(track, startSec, options);
    }
  }

  public async playTrack(
    track: PlayerTrack,
    startSec = 0,
    options?: { restart?: boolean },
  ): Promise<void> {
    if (!track.audioUrl) return;
    if (this.currentTrack && this.currentTrack.id !== track.id) {
      this.persistHistory(true);
    }
    this.currentTrack = track;
    await this.loadAndPlayCurrent(startSec, Boolean(options?.restart));
  }

  private async loadAndPlayCurrent(startSec = 0, restart = false): Promise<void> {
    const audio = this.getAudio();
    const track = this.currentTrack;
    if (!audio || !track || !track.audioUrl) return;

    this.showPlayer();

    const effectiveStart = restart ? 0 : startSec;

    if (audio.getAttribute('src') !== track.audioUrl) {
      this.lastReportedPlayId = null;
      this.resetCoverage(track.id, effectiveStart);
      audio.src = track.audioUrl;
      audio.currentTime = 0;
    } else if (restart) {
      this.resetCoverage(track.id, 0);
      audio.currentTime = 0;
    } else if (this.coverageTrackId !== track.id || this.coverageFinished) {
      this.resetCoverage(track.id, effectiveStart);
    }

    if (effectiveStart > 0) {
      const seekTo = () => {
        if (!Number.isFinite(audio.duration) || effectiveStart < audio.duration) {
          audio.currentTime = effectiveStart;
        }
      };
      if (audio.readyState >= 1) seekTo();
      else audio.addEventListener('loadedmetadata', seekTo, { once: true });
    }

    audio.defaultPlaybackRate = 1;
    audio.playbackRate = 1;
    this.updateMediaSessionMetadata(track);
    this.saveState(true);

    try {
      await audio.play();
    } catch {
      // Autoplay restriction
    }
    this.renderUi();
  }

  public async togglePlay(): Promise<void> {
    const audio = this.getAudio();
    if (!audio) return;

    if (!this.currentTrack) {
      const saved = this.loadState();
      if (saved?.trackId) {
        const catalog = await loadKirtanCatalog();
        const restored = catalog.get(saved.trackId);
        if (restored) {
          this.currentTrack = restored;
          await this.loadAndPlayCurrent(saved.currentTime);
          return;
        }
      }
      return;
    }

    if (!audio.getAttribute('src')) {
      await this.loadAndPlayCurrent(0);
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        // Ignore
      }
    } else {
      audio.pause();
    }
    this.renderUi();
  }

  public pause(): void {
    const audio = this.getAudio();
    if (audio && !audio.paused) {
      audio.pause();
      this.renderUi();
    }
  }

  /**
   * Stops playback, unloads audio stream, clears persisted state & Media Session,
   * and hides the mini-player bar cleanly.
   */
  public dismiss(): void {
    const audio = this.getAudio();
    if (audio && this.currentTrack && audio.currentTime > 1) {
      this.persistHistory(true);
    }

    this.currentTrack = null;
    this.visible = false;
    this.resetCoverage(null, 0);
    this.lastReportedPlayId = null;

    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute('src');
      audio.load();
    }

    this.hideListenedPrompt();
    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
      this.toastTimerId = null;
    }
    const toastEl = this.getEl<HTMLElement>('[data-testid="player-listened-toast"]');
    if (toastEl) toastEl.hidden = true;

    this.updateMediaSessionState('none');
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = null;
      } catch {
        // Ignore
      }
    }

    try {
      localStorage.removeItem(STORAGE_KEY_V3);
      localStorage.removeItem(LEGACY_STORAGE_KEY_V2);
    } catch {
      // Ignore storage errors
    }

    this.renderUi();
  }

  private setupMediaSession(): void {
    if (!('mediaSession' in navigator)) return;
    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported action
      }
    };
    safeSet('play', () => {
      void this.togglePlay();
    });
    safeSet('pause', () => {
      const a = this.getAudio();
      if (a && !a.paused) a.pause();
    });
    safeSet('seekto', (details) => {
      const a = this.getAudio();
      if (a && typeof details.seekTime === 'number') {
        a.currentTime = details.seekTime;
        this.lastObservedTime = details.seekTime;
        this.lastObservedWallMs = performance.now();
      }
    });
    safeSet('seekbackward', (details) => {
      this.skipBy(-(details.seekOffset || SKIP_DELTA_SEC));
    });
    safeSet('seekforward', (details) => {
      this.skipBy(details.seekOffset || SKIP_DELTA_SEC);
    });
  }

  private updateMediaSessionMetadata(track: PlayerTrack): void {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: getLocalizedTrackTitle(track),
        artist: getLocalizedArtist(track),
        album: track.categoryRoman || 'Gurmat Sidhant',
        ...(track.artworkUrl ? { artwork: [{ src: track.artworkUrl }] } : {}),
      });
    } catch {
      // Ignore
    }
  }

  private updateMediaSessionState(state: MediaSessionPlaybackState): void {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore
    }
  }

  private renderProgress(): void {
    const audio = this.getAudio();
    if (!audio) return;
    const seekInput = this.getEl<HTMLInputElement>('[data-testid="player-seek"]');
    const currentTimeEl = this.getEl('[data-testid="player-current-time"]');
    const durationEl = this.getEl('[data-testid="player-duration"]');
    const topProgress = this.getEl<HTMLElement>('.mini-player__top-progress');
    const topBar = this.getEl<HTMLElement>('.mini-player__top-progress-bar');

    const duration =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : typeof this.currentTrack?.durationSec === 'number' && this.currentTrack.durationSec > 0
          ? this.currentTrack.durationSec
          : 0;
    const current = audio.currentTime || 0;
    const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

    if (seekInput && !this.isSeeking) {
      seekInput.max = String(duration > 0 ? duration : 100);
      seekInput.value = String(current);
      seekInput.setAttribute(
        'aria-valuetext',
        `${formatAriaDuration(current)} of ${formatAriaDuration(duration)}`,
      );
      seekInput.style.setProperty('--progress', `${pct.toFixed(1)}%`);
    }
    if (topProgress) {
      topProgress.style.setProperty('--progress', `${pct.toFixed(1)}%`);
    }
    if (topBar) {
      topBar.style.width = `${pct.toFixed(1)}%`;
    }
    if (currentTimeEl && !this.isSeeking) {
      currentTimeEl.textContent = formatClock(current);
    }
    if (durationEl) {
      durationEl.textContent = formatClock(duration);
    }
  }

  private renderVolumeUi(): void {
    const audio = this.getAudio();
    if (!audio) return;

    const muteBtn = this.getEl<HTMLButtonElement>('[data-testid="player-mute-btn"]');
    const volumeSlider = this.getEl<HTMLInputElement>('[data-testid="player-volume-slider"]');
    const highIcon = this.getEl<SVGElement>('[data-volume-icon="high"]');
    const lowIcon = this.getEl<SVGElement>('[data-volume-icon="low"]');
    const mutedIcon = this.getEl<SVGElement>('[data-volume-icon="muted"]');

    const eff = audio.muted ? 0 : Math.max(0, Math.min(1, audio.volume));
    const isMuted = audio.muted || eff <= 0.001;
    const pct = Math.round(eff * 100);

    if (mutedIcon) mutedIcon.style.display = isMuted ? 'block' : 'none';
    if (lowIcon) lowIcon.style.display = !isMuted && eff <= 0.5 ? 'block' : 'none';
    if (highIcon) highIcon.style.display = !isMuted && eff > 0.5 ? 'block' : 'none';

    if (muteBtn) {
      const mode = document.documentElement.getAttribute('data-ui') === 'strict' ? 'strict' : 'simple';
      const enLabel = isMuted
        ? muteBtn.dataset.unmuteEn || 'Unmute'
        : muteBtn.dataset.muteEn || 'Mute';
      const nativeLabel = isMuted
        ? muteBtn.dataset.unmuteNative || enLabel
        : muteBtn.dataset.muteNative || enLabel;
      const activeLabel = mode === 'strict' ? nativeLabel : enLabel;
      muteBtn.dataset.labelEn = enLabel;
      muteBtn.dataset.labelNative = nativeLabel;
      muteBtn.setAttribute('aria-pressed', String(isMuted));
      muteBtn.setAttribute('aria-label', activeLabel);
      muteBtn.setAttribute('title', activeLabel);
    }

    if (volumeSlider) {
      volumeSlider.value = String(eff);
      volumeSlider.style.setProperty('--vol-progress', `${pct}%`);
      volumeSlider.setAttribute('aria-valuetext', `${pct}%`);
    }
  }

  public renderUi(): void {
    const audio = this.getAudio();
    const track = this.currentTrack;
    const aside = this.getEl<HTMLElement>('[data-testid="mini-player"]');
    const titleEl = this.getEl('[data-testid="player-track-title"]');
    const romanEl = this.getEl('[data-testid="player-track-roman"]');
    const artistEl = this.getEl('[data-testid="player-track-artist"]');
    const playBtn = this.getEl<HTMLButtonElement>('[data-testid="player-play-btn"]');
    const playIcon = this.getEl<SVGElement>('[data-player-icon="play"]');
    const pauseIcon = this.getEl<SVGElement>('[data-player-icon="pause"]');

    if (aside) {
      aside.hidden = !this.visible;
      aside.classList.toggle('is-hidden', !this.visible);
    }

    if (track) {
      const nativeTitle = getLocalizedTrackTitle(track);
      if (titleEl) titleEl.textContent = nativeTitle;
      if (romanEl) {
        romanEl.textContent = track.titleRoman && track.titleRoman !== nativeTitle ? track.titleRoman : '';
      }
      if (artistEl) artistEl.textContent = getLocalizedArtist(track);
    }

    if (playBtn && audio) {
      const playing = !audio.paused;
      const mode = document.documentElement.getAttribute('data-ui') === 'strict' ? 'strict' : 'simple';
      const label = playing
        ? mode === 'strict'
          ? playBtn.dataset.pauseNative || 'ਰੋਕੋ'
          : playBtn.dataset.pauseEn || 'Pause'
        : mode === 'strict'
          ? playBtn.dataset.playNative || 'ਚਲਾਓ'
          : playBtn.dataset.playEn || 'Play';
      playBtn.setAttribute('aria-label', label);
      if (playIcon) playIcon.style.display = playing ? 'none' : 'block';
      if (pauseIcon) pauseIcon.style.display = playing ? 'block' : 'none';
    }

    // Highlight currently playing track row on the active page
    document.querySelectorAll<HTMLElement>('[data-track-card-id]').forEach((row) => {
      const active = Boolean(
        track &&
          this.visible &&
          row.dataset.trackCardId === track.id &&
          audio &&
          !audio.paused &&
          !audio.ended,
      );
      row.classList.toggle('is-playing', active);
    });

    // Sync page-level Play / Pause toggle buttons (e.g. Track Detail primary CTA)
    document
      .querySelectorAll<HTMLButtonElement>('[data-track-toggle="1"][data-track-id]')
      .forEach((btn) => {
        const isThisTrackPlaying = Boolean(
          track &&
            this.visible &&
            btn.dataset.trackId === track.id &&
            audio &&
            !audio.paused &&
            !audio.ended,
        );
        btn.classList.toggle('is-playing', isThisTrackPlaying);
        btn.setAttribute('aria-pressed', String(isThisTrackPlaying));
        const playLabel = btn.querySelector<HTMLElement>('[data-track-play-label]');
        const pauseLabel = btn.querySelector<HTMLElement>('[data-track-pause-label]');
        if (playLabel) playLabel.hidden = isThisTrackPlaying;
        if (pauseLabel) pauseLabel.hidden = !isThisTrackPlaying;
      });

    this.renderVolumeUi();
    this.renderProgress();
  }
}

declare global {
  interface Window {
    __gsPlayer?: PersistentPlayerController;
  }
}

export function initPersistentPlayer(): PersistentPlayerController {
  if (!window.__gsPlayer) {
    window.__gsPlayer = new PersistentPlayerController();
  }
  window.__gsPlayer.sync();
  return window.__gsPlayer;
}
