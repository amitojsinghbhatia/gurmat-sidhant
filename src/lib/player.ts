/**
 * Persistent Kirtan Mini-Player Controller (Astro <ClientRouter /> + transition:persist).
 *
 * Wave 3 invariants (H1, H5, P5):
 * - Hidden until first user play (`.mini-player.is-hidden` + `hidden`).
 * - NEVER assigns `audio.src` before user presses Play (zero unsolicited CloudFront requests).
 * - Persists track IDs ONLY in `gs_player_state_v2` (never stale absolute media URLs);
 *   resolves fresh URLs lazily from `/kirtan-catalog.json` when resuming by ID.
 * - Throttles listening history writes to once per 20s during playback + immediate flush
 *   on pause and track change, passing valid `itemType: 'recording'`.
 * - Localized title (`titlePa` on `/pa`, `titleHi` on `/hi`) + `.roman-sub` subtitle.
 * - Deduplicates queue, stops cleanly at end of queue, supports speed cycling,
 *   keyboard shortcuts (Space, ←/→), aria-valuetext, Escape-to-close queue sheet,
 *   Media Session metadata + artwork, and mobile 2px top progress bar.
 */

import {
  addTrackToUserPlaylist,
  listPlaylists,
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

interface PersistedPlayerStateV2 {
  version: 2;
  queueIds: string[];
  currentIndex: number;
  currentTime: number;
  playbackRate: number;
  volume: number;
}

const STORAGE_KEY_V2 = 'gs_player_state_v2';
const HISTORY_THROTTLE_MS = 20_000;
const PLAYBACK_RATES = [1, 1.25, 1.5, 0.75] as const;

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
  private queue: PlayerTrack[] = [];
  private currentIndex = 0;
  private visible = false;
  private boundAudio: HTMLAudioElement | null = null;
  private isSeeking = false;
  private queueOpen = false;
  private playbackRate = 1;
  private lastSavedStateAt = 0;
  private lastHistorySavedAt = 0;
  private lastReportedPlayId: string | null = null;
  private keyboardBound = false;

  constructor() {
    const saved = this.loadStateV2();
    if (saved && PLAYBACK_RATES.includes(saved.playbackRate as (typeof PLAYBACK_RATES)[number])) {
      this.playbackRate = saved.playbackRate;
    }
  }

  private getEl<T extends Element = HTMLElement>(selector: string): T | null {
    return document.querySelector<T>(selector);
  }

  private getAudio(): HTMLAudioElement | null {
    return this.getEl<HTMLAudioElement>('[data-testid="player-audio"]');
  }

  private loadStateV2(): PersistedPlayerStateV2 | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_V2);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PersistedPlayerStateV2>;
      if (parsed.version !== 2 || !Array.isArray(parsed.queueIds)) return null;
      return {
        version: 2,
        queueIds: parsed.queueIds.filter((id): id is string => typeof id === 'string' && id.length > 0),
        currentIndex: typeof parsed.currentIndex === 'number' ? parsed.currentIndex : 0,
        currentTime: typeof parsed.currentTime === 'number' ? parsed.currentTime : 0,
        playbackRate: typeof parsed.playbackRate === 'number' ? parsed.playbackRate : 1,
        volume: typeof parsed.volume === 'number' ? parsed.volume : 1,
      };
    } catch {
      return null;
    }
  }

  private saveStateV2(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastSavedStateAt < 2000) return;
    this.lastSavedStateAt = now;
    try {
      const audio = this.getAudio();
      const state: PersistedPlayerStateV2 = {
        version: 2,
        queueIds: this.queue.map((t) => t.id),
        currentIndex: this.currentIndex,
        currentTime: audio ? audio.currentTime : 0,
        playbackRate: this.playbackRate,
        volume: audio ? audio.volume : 1,
      };
      localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(state));
    } catch {
      // Ignore storage failures
    }
  }

  public getCurrentTrack(): PlayerTrack | null {
    return this.queue[this.currentIndex] ?? null;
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

    this.bindPageTrackControls();
    this.renderUi();
  }

  private bindPlayerDom(audio: HTMLAudioElement): void {
    const playBtn = this.getEl<HTMLButtonElement>('[data-testid="player-play-btn"]');
    const prevBtn = this.getEl<HTMLButtonElement>('[data-testid="player-prev-btn"]');
    const nextBtn = this.getEl<HTMLButtonElement>('[data-testid="player-next-btn"]');
    const seekInput = this.getEl<HTMLInputElement>('[data-testid="player-seek"]');
    const speedBtn = this.getEl<HTMLButtonElement>('[data-testid="player-speed-btn"]');
    const queueToggle = this.getEl<HTMLButtonElement>('[data-testid="player-queue-toggle"]');

    playBtn?.addEventListener('click', () => {
      void this.togglePlay();
    });
    prevBtn?.addEventListener('click', () => {
      void this.prev();
    });
    nextBtn?.addEventListener('click', () => {
      void this.next(false);
    });

    speedBtn?.addEventListener('click', () => {
      const idx = PLAYBACK_RATES.indexOf(this.playbackRate as (typeof PLAYBACK_RATES)[number]);
      const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
      this.playbackRate = nextRate;
      audio.playbackRate = nextRate;
      this.saveStateV2(true);
      this.renderUi();
    });

    seekInput?.addEventListener('input', () => {
      this.isSeeking = true;
      const val = Number(seekInput.value);
      const currentTimeEl = this.getEl('[data-testid="player-current-time"]');
      if (currentTimeEl && Number.isFinite(val)) {
        currentTimeEl.textContent = formatClock(val);
      }
    });

    seekInput?.addEventListener('change', () => {
      const val = Number(seekInput.value);
      if (Number.isFinite(val)) {
        audio.currentTime = val;
        this.saveStateV2(true);
      }
      this.isSeeking = false;
    });

    queueToggle?.addEventListener('click', () => {
      this.queueOpen = !this.queueOpen;
      this.renderQueuePanel();
      if (this.queueOpen) {
        const closeBtn = this.getEl<HTMLButtonElement>('[data-testid="player-queue-close"]');
        closeBtn?.focus();
      }
    });

    audio.addEventListener('play', () => {
      audio.playbackRate = this.playbackRate;
      this.updateMediaSessionState('playing');
      const track = this.getCurrentTrack();
      if (track && this.lastReportedPlayId !== track.id) {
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
      this.renderUi();
    });

    audio.addEventListener('pause', () => {
      this.updateMediaSessionState('paused');
      this.saveStateV2(true);
      this.persistHistory(true);
      this.renderUi();
    });

    audio.addEventListener('loadedmetadata', () => {
      this.renderProgress();
    });

    audio.addEventListener('timeupdate', () => {
      this.renderProgress();
      this.saveStateV2(false);
      if (!audio.paused && audio.currentTime > 1) {
        this.persistHistory(false);
      }
    });

    // Stop cleanly at end of queue (no infinite looping)
    audio.addEventListener('ended', () => {
      this.persistHistory(true);
      if (this.currentIndex < this.queue.length - 1) {
        void this.next(true);
      } else {
        this.renderUi();
      }
    });
  }

  private bindKeyboardShortcuts(): void {
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && this.queueOpen) {
        this.queueOpen = false;
        this.renderQueuePanel();
        this.getEl<HTMLButtonElement>('[data-testid="player-queue-toggle"]')?.focus();
        return;
      }

      if (!this.visible) return;
      const target = ev.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        tag === 'button' ||
        tag === 'a' ||
        target?.isContentEditable
      ) {
        return;
      }

      const audio = this.getAudio();
      if (!audio) return;

      if (ev.code === 'Space') {
        ev.preventDefault();
        void this.togglePlay();
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        audio.currentTime = Math.max(0, audio.currentTime - 10);
        this.renderProgress();
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        const max = Number.isFinite(audio.duration) ? audio.duration : audio.currentTime + 10;
        audio.currentTime = Math.min(max, audio.currentTime + 10);
        this.renderProgress();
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
    // Individual track Play buttons
    document.querySelectorAll<HTMLButtonElement>('[data-testid="track-play-btn"]').forEach((btn) => {
      if (btn.dataset.gsBound === '1') return;
      btn.dataset.gsBound = '1';
      btn.addEventListener('click', () => {
        const track = this.readTrackFromDataset(btn.dataset);
        if (track) void this.playTrack(track);
      });
    });

    // Individual track Add to Queue buttons
    document.querySelectorAll<HTMLButtonElement>('[data-testid="track-queue-btn"]').forEach((btn) => {
      if (btn.dataset.gsBound === '1') return;
      btn.dataset.gsBound = '1';
      btn.addEventListener('click', () => {
        const track = this.readTrackFromDataset(btn.dataset);
        if (!track) return;
        this.addToQueue(track);
        btn.setAttribute('data-just-added', '1');
        window.setTimeout(() => btn.removeAttribute('data-just-added'), 1400);
      });
    });

    // Category "Play all" button
    document.querySelectorAll<HTMLButtonElement>('[data-testid="kirtan-play-all"]').forEach((btn) => {
      if (btn.dataset.gsBound === '1') return;
      btn.dataset.gsBound = '1';
      btn.addEventListener('click', () => {
        const playBtns = document.querySelectorAll<HTMLButtonElement>(
          '[data-testid="track-row"]:not([hidden]) [data-testid="track-play-btn"]:not(:disabled)',
        );
        const tracks: PlayerTrack[] = [];
        playBtns.forEach((b) => {
          const t = this.readTrackFromDataset(b.dataset);
          if (t) tracks.push(t);
        });
        if (tracks.length > 0) {
          void this.playQueue(tracks, 0);
        }
      });
    });

    // Track ⋯ action menus
    document.querySelectorAll<HTMLButtonElement>('[data-testid="track-menu-btn"]').forEach((btn) => {
      if (btn.dataset.gsBound === '1') return;
      btn.dataset.gsBound = '1';
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const wrap = btn.closest('.track-row__menu-wrap');
        const menu = wrap?.querySelector<HTMLElement>('.track-row__menu');
        if (!menu) return;
        const willOpen = menu.hidden;
        // Close all other open track menus first
        document.querySelectorAll<HTMLElement>('.track-row__menu').forEach((m) => {
          m.hidden = true;
        });
        document.querySelectorAll<HTMLButtonElement>('[data-testid="track-menu-btn"]').forEach((b) => {
          b.setAttribute('aria-expanded', 'false');
        });
        menu.hidden = !willOpen;
        btn.setAttribute('aria-expanded', String(willOpen));
      });
    });

    // "Add to playlist" action inside track ⋯ menu
    document.querySelectorAll<HTMLButtonElement>('[data-testid="track-playlist-btn"]').forEach((btn) => {
      if (btn.dataset.gsBound === '1') return;
      btn.dataset.gsBound = '1';
      btn.addEventListener('click', async () => {
        const track = this.readTrackFromDataset(btn.dataset);
        if (!track) return;
        const playlists = await listPlaylists();
        if (playlists.length === 0) {
          const status = btn.closest('.track-row__menu')?.querySelector<HTMLElement>('[data-playlist-feedback]');
          if (status) {
            status.hidden = false;
          } else {
            window.location.href = `/${getPageLang()}/account`;
          }
          return;
        }
        // Add to most recently updated playlist (or picker if multiple)
        const targetPl = playlists[0];
        await addTrackToUserPlaylist(targetPl.id, {
          id: track.id,
          title: getLocalizedTrackTitle(track),
          artist: getLocalizedArtist(track),
        });
        const origEn = btn.querySelector('[data-ui-en]');
        const origNative = btn.querySelector('[data-ui-native]');
        if (origEn) origEn.textContent = `Added to "${targetPl.name}"`;
        if (origNative) origNative.textContent = `"${targetPl.name}" ਵਿੱਚ ਸ਼ਾਮਲ`;
      });
    });

    // Close track menus on outside click
    if (!(window as Window & { __gsTrackMenuDocBound?: boolean }).__gsTrackMenuDocBound) {
      (window as Window & { __gsTrackMenuDocBound?: boolean }).__gsTrackMenuDocBound = true;
      document.addEventListener('click', (ev) => {
        const target = ev.target as HTMLElement | null;
        if (target?.closest('.track-row__menu-wrap')) return;
        document.querySelectorAll<HTMLElement>('.track-row__menu').forEach((m) => {
          m.hidden = true;
        });
        document.querySelectorAll<HTMLButtonElement>('[data-testid="track-menu-btn"]').forEach((b) => {
          b.setAttribute('aria-expanded', 'false');
        });
      });
    }
  }

  private persistHistory(immediate: boolean): void {
    const audio = this.getAudio();
    const track = this.getCurrentTrack();
    if (!audio || !track) return;

    const now = Date.now();
    if (!immediate && now - this.lastHistorySavedAt < HISTORY_THROTTLE_MS) {
      return;
    }
    this.lastHistorySavedAt = now;

    const lang = getPageLang();
    void saveHistoryProgress(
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

  public async playTrackById(trackId: string, startSec = 0): Promise<void> {
    const cleanId = trackId.replace(/^recording:/, '');
    const catalog = await loadKirtanCatalog();
    const track = catalog.get(cleanId);
    if (track) {
      await this.playTrack(track, startSec);
    }
  }

  public async playQueue(tracks: PlayerTrack[], startIndex = 0): Promise<void> {
    if (tracks.length === 0) return;
    this.persistHistory(true);
    const seen = new Set<string>();
    this.queue = tracks.filter((t) => {
      if (!t.audioUrl || seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
    if (this.queue.length === 0) return;
    this.currentIndex = Math.min(Math.max(0, startIndex), this.queue.length - 1);
    await this.loadAndPlayCurrent(0);
  }

  public async playTrack(track: PlayerTrack, startSec = 0): Promise<void> {
    if (!track.audioUrl) return;
    this.persistHistory(true);

    const existingIdx = this.queue.findIndex((t) => t.id === track.id);
    if (existingIdx >= 0) {
      this.currentIndex = existingIdx;
    } else {
      this.queue.push(track);
      this.currentIndex = this.queue.length - 1;
    }

    await this.loadAndPlayCurrent(startSec);
  }

  private async loadAndPlayCurrent(startSec = 0): Promise<void> {
    const audio = this.getAudio();
    const track = this.getCurrentTrack();
    if (!audio || !track || !track.audioUrl) return;

    this.showPlayer();

    if (audio.getAttribute('src') !== track.audioUrl) {
      this.lastReportedPlayId = null;
      audio.src = track.audioUrl;
      audio.currentTime = 0;
    }

    if (startSec > 0) {
      const seekTo = () => {
        if (!Number.isFinite(audio.duration) || startSec < audio.duration) {
          audio.currentTime = startSec;
        }
      };
      if (audio.readyState >= 1) seekTo();
      else audio.addEventListener('loadedmetadata', seekTo, { once: true });
    }

    audio.playbackRate = this.playbackRate;
    this.updateMediaSessionMetadata(track);
    this.saveStateV2(true);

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

    if (!this.getCurrentTrack()) {
      const saved = this.loadStateV2();
      if (saved && saved.queueIds.length > 0) {
        const catalog = await loadKirtanCatalog();
        const restored = saved.queueIds
          .map((id) => catalog.get(id))
          .filter((t): t is PlayerTrack => Boolean(t));
        if (restored.length > 0) {
          this.queue = restored;
          this.currentIndex = Math.min(saved.currentIndex, restored.length - 1);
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

  public addToQueue(track: PlayerTrack): void {
    if (!track.audioUrl) return;
    // Deduplicate: never insert duplicate track IDs
    if (!this.queue.some((t) => t.id === track.id)) {
      this.queue.push(track);
    }
    this.showPlayer();
    this.saveStateV2(true);
    this.renderUi();
  }

  public removeFromQueue(index: number): void {
    if (index < 0 || index >= this.queue.length || this.queue.length <= 1) return;
    this.queue.splice(index, 1);
    if (index < this.currentIndex) {
      this.currentIndex -= 1;
    } else if (this.currentIndex >= this.queue.length) {
      this.currentIndex = this.queue.length - 1;
    }
    this.saveStateV2(true);
    this.renderUi();
  }

  public async next(autoPlay = false): Promise<void> {
    const audio = this.getAudio();
    if (!audio || this.queue.length === 0) return;
    if (this.currentIndex >= this.queue.length - 1) return;
    const wasPlaying = autoPlay || !audio.paused;
    this.persistHistory(true);
    this.currentIndex += 1;
    const track = this.getCurrentTrack();
    if (!track) return;
    this.lastReportedPlayId = null;
    audio.src = track.audioUrl;
    audio.currentTime = 0;
    this.updateMediaSessionMetadata(track);
    this.saveStateV2(true);
    if (wasPlaying) {
      try {
        await audio.play();
      } catch {
        // Ignore
      }
    }
    this.renderUi();
  }

  public async prev(): Promise<void> {
    const audio = this.getAudio();
    if (!audio || this.queue.length === 0) return;
    const wasPlaying = !audio.paused;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      this.saveStateV2(true);
      this.renderProgress();
      return;
    }
    if (this.currentIndex <= 0) {
      audio.currentTime = 0;
      this.renderProgress();
      return;
    }
    this.persistHistory(true);
    this.currentIndex -= 1;
    const track = this.getCurrentTrack();
    if (!track) return;
    this.lastReportedPlayId = null;
    audio.src = track.audioUrl;
    audio.currentTime = 0;
    this.updateMediaSessionMetadata(track);
    this.saveStateV2(true);
    if (wasPlaying) {
      try {
        await audio.play();
      } catch {
        // Ignore
      }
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
    safeSet('previoustrack', () => {
      void this.prev();
    });
    safeSet('nexttrack', () => {
      void this.next(true);
    });
    safeSet('seekto', (details) => {
      const a = this.getAudio();
      if (a && typeof details.seekTime === 'number') a.currentTime = details.seekTime;
    });
    safeSet('seekbackward', (details) => {
      const a = this.getAudio();
      if (a) a.currentTime = Math.max(0, a.currentTime - (details.seekOffset || 10));
    });
    safeSet('seekforward', (details) => {
      const a = this.getAudio();
      if (a) {
        const target = a.currentTime + (details.seekOffset || 10);
        a.currentTime = Number.isFinite(a.duration) ? Math.min(a.duration, target) : target;
      }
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

    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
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

  private renderQueuePanel(): void {
    const panel = this.getEl<HTMLElement>('[data-testid="player-queue-list"]');
    const toggleBtn = this.getEl<HTMLButtonElement>('[data-testid="player-queue-toggle"]');
    if (!panel) return;

    panel.hidden = !this.queueOpen;
    toggleBtn?.setAttribute('aria-expanded', String(this.queueOpen));

    panel.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'mini-player__queue-header';

    const title = document.createElement('strong');
    title.textContent = `Queue (${this.queue.length})`;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-ghost';
    closeBtn.setAttribute('data-testid', 'player-queue-close');
    closeBtn.setAttribute('aria-label', 'Close queue');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => {
      this.queueOpen = false;
      this.renderQueuePanel();
      toggleBtn?.focus();
    });

    header.appendChild(title);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const ul = document.createElement('ul');
    ul.className = 'mini-player__queue-items';

    this.queue.forEach((track, idx) => {
      const li = document.createElement('li');
      li.className =
        idx === this.currentIndex ? 'mini-player__queue-item is-current' : 'mini-player__queue-item';

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'mini-player__queue-jump';
      jumpBtn.textContent = `${idx + 1}. ${getLocalizedTrackTitle(track)}`;
      jumpBtn.addEventListener('click', () => {
        this.currentIndex = idx;
        void this.loadAndPlayCurrent(0);
      });

      li.appendChild(jumpBtn);

      if (this.queue.length > 1) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'mini-player__queue-remove';
        rmBtn.setAttribute('aria-label', `Remove ${getLocalizedTrackTitle(track)}`);
        rmBtn.textContent = '✕';
        rmBtn.addEventListener('click', () => this.removeFromQueue(idx));
        li.appendChild(rmBtn);
      }

      ul.appendChild(li);
    });

    panel.appendChild(ul);
  }

  public renderUi(): void {
    const audio = this.getAudio();
    const track = this.getCurrentTrack();
    const aside = this.getEl<HTMLElement>('[data-testid="mini-player"]');
    const titleEl = this.getEl('[data-testid="player-track-title"]');
    const romanEl = this.getEl('[data-testid="player-track-roman"]');
    const artistEl = this.getEl('[data-testid="player-track-artist"]');
    const playBtn = this.getEl<HTMLButtonElement>('[data-testid="player-play-btn"]');
    const playIcon = this.getEl<SVGElement>('[data-player-icon="play"]');
    const pauseIcon = this.getEl<SVGElement>('[data-player-icon="pause"]');
    const prevBtn = this.getEl<HTMLButtonElement>('[data-testid="player-prev-btn"]');
    const nextBtn = this.getEl<HTMLButtonElement>('[data-testid="player-next-btn"]');
    const speedBtn = this.getEl<HTMLButtonElement>('[data-testid="player-speed-btn"]');
    const queueCountEl = this.getEl('[data-testid="player-queue-count"]');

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

    if (queueCountEl) queueCountEl.textContent = String(this.queue.length);
    if (speedBtn) speedBtn.textContent = `${this.playbackRate}×`;
    if (prevBtn) prevBtn.disabled = this.currentIndex <= 0 && (!audio || audio.currentTime <= 3);
    if (nextBtn) nextBtn.disabled = this.currentIndex >= this.queue.length - 1;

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
      const active = Boolean(track && row.dataset.trackCardId === track.id && audio && !audio.paused);
      row.classList.toggle('is-playing', active);
    });

    this.renderProgress();
    if (this.queueOpen) {
      this.renderQueuePanel();
    }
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
