import { savePlaybackProgress } from './wave2Bridge';

export interface PlayerTrack {
  id: string;
  title: string;
  artist: string;
  category?: string;
  audioUrl: string;
}

interface PersistedPlayerState {
  queue: PlayerTrack[];
  currentIndex: number;
  currentTime: number;
  volume: number;
}

const STORAGE_KEY = 'gs_player_state_v1';
const THEME_STORAGE_KEY = 'gs_theme';
const VALID_THEMES = new Set(['parchment', 'saffron', 'night']);

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export class PersistentPlayerController {
  private queue: PlayerTrack[] = [];
  private currentIndex = 0;
  private lastSavedAt = 0;
  private boundAudio: HTMLAudioElement | null = null;
  private isSeeking = false;
  private queueOpen = false;
  private lastReportedPlayId: string | null = null;

  constructor(defaultTracks: PlayerTrack[]) {
    const restored = this.loadState();
    if (restored && restored.queue.length > 0) {
      this.queue = restored.queue;
      this.currentIndex = Math.min(Math.max(0, restored.currentIndex), this.queue.length - 1);
    } else {
      this.queue = defaultTracks.length > 0 ? [...defaultTracks] : [];
      this.currentIndex = 0;
    }
  }

  private getEl<T extends HTMLElement>(selector: string): T | null {
    return document.querySelector<T>(selector);
  }

  private loadState(): PersistedPlayerState | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PersistedPlayerState>;
      if (!Array.isArray(parsed.queue) || parsed.queue.length === 0) return null;
      return {
        queue: parsed.queue.filter((t): t is PlayerTrack => !!t && !!t.audioUrl && !!t.title),
        currentIndex: typeof parsed.currentIndex === 'number' ? parsed.currentIndex : 0,
        currentTime: typeof parsed.currentTime === 'number' ? parsed.currentTime : 0,
        volume: typeof parsed.volume === 'number' ? parsed.volume : 1,
      };
    } catch {
      return null;
    }
  }

  private saveState(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastSavedAt < 1000) return;
    this.lastSavedAt = now;
    try {
      const audio = this.getAudio();
      const state: PersistedPlayerState = {
        queue: this.queue,
        currentIndex: this.currentIndex,
        currentTime: audio ? audio.currentTime : 0,
        volume: audio ? audio.volume : 1,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  private getAudio(): HTMLAudioElement | null {
    return this.getEl<HTMLAudioElement>('[data-testid="player-audio"]');
  }

  public getCurrentTrack(): PlayerTrack | null {
    return this.queue[this.currentIndex] ?? null;
  }

  /**
   * Initializes the persistent <audio> element and mini-player controls ONCE.
   * Safe to call on every `astro:page-load` — if the persisted <audio> node is already
   * bound, playback is NEVER interrupted or reloaded.
   */
  public sync(): void {
    const audio = this.getAudio();
    if (!audio) return;

    if (this.boundAudio !== audio) {
      this.boundAudio = audio;
      this.bindPlayerDom(audio);
      const track = this.getCurrentTrack();
      // Only set src if the <audio> element does not already have one loaded
      if (track && !audio.getAttribute('src')) {
        audio.src = track.audioUrl;
        const restored = this.loadState();
        if (restored && restored.currentTime > 0 && restored.currentTime < 60 * 60) {
          audio.addEventListener(
            'loadedmetadata',
            () => {
              if (audio.paused && restored.currentTime < audio.duration) {
                audio.currentTime = restored.currentTime;
              }
            },
            { once: true },
          );
        }
      }
      this.setupMediaSession();
    }

    this.bindPageTrackButtons();
    this.renderUi();
  }

  private bindPlayerDom(audio: HTMLAudioElement): void {
    const playBtn = this.getEl<HTMLButtonElement>('[data-testid="player-play-btn"]');
    const prevBtn = this.getEl<HTMLButtonElement>('[data-testid="player-prev-btn"]');
    const nextBtn = this.getEl<HTMLButtonElement>('[data-testid="player-next-btn"]');
    const seekInput = this.getEl<HTMLInputElement>('[data-testid="player-seek"]');
    const queueToggle = this.getEl<HTMLButtonElement>('[data-testid="player-queue-toggle"]');

    playBtn?.addEventListener('click', () => {
      void this.togglePlay();
    });
    prevBtn?.addEventListener('click', () => {
      void this.prev();
    });
    nextBtn?.addEventListener('click', () => {
      void this.next();
    });

    seekInput?.addEventListener('input', () => {
      this.isSeeking = true;
      const val = Number(seekInput.value);
      const currentTimeEl = this.getEl('[data-testid="player-current-time"]');
      if (currentTimeEl && Number.isFinite(val)) {
        currentTimeEl.textContent = formatTime(val);
      }
    });

    seekInput?.addEventListener('change', () => {
      const val = Number(seekInput.value);
      if (Number.isFinite(val)) {
        audio.currentTime = val;
        this.saveState(true);
      }
      this.isSeeking = false;
    });

    queueToggle?.addEventListener('click', () => {
      this.queueOpen = !this.queueOpen;
      this.renderQueuePanel();
    });

    audio.addEventListener('play', () => {
      this.updateMediaSessionState('playing');
      const track = this.getCurrentTrack();
      if (track && this.lastReportedPlayId !== track.id) {
        this.lastReportedPlayId = track.id;
        window.dispatchEvent(
          new CustomEvent('gs:media-play', {
            detail: {
              itemId: track.id,
              itemType: 'recording',
              lang: document.documentElement.lang || 'pa',
            },
          }),
        );
      }
      this.renderUi();
    });

    audio.addEventListener('pause', () => {
      this.updateMediaSessionState('paused');
      this.saveState(true);
      this.persistHistory(true);
      this.renderUi();
    });

    audio.addEventListener('loadedmetadata', () => {
      this.renderProgress();
    });

    audio.addEventListener('timeupdate', () => {
      this.renderProgress();
      this.saveState(false);
      if (!audio.paused && audio.currentTime > 1) {
        this.persistHistory(false);
      }
    });

    audio.addEventListener('ended', () => {
      // Auto-advance seamlessly so queue never stalls
      void this.next(true);
    });
  }

  private bindPageTrackButtons(): void {
    const playButtons = document.querySelectorAll<HTMLButtonElement>(
      '[data-testid="track-play-btn"]',
    );
    playButtons.forEach((btn) => {
      if (btn.dataset.gsBound === '1') return;
      btn.dataset.gsBound = '1';
      btn.addEventListener('click', () => {
        const track = this.readTrackFromDataset(btn.dataset);
        if (track) void this.playTrack(track);
      });
    });

    const queueButtons = document.querySelectorAll<HTMLButtonElement>(
      '[data-testid="track-queue-btn"]',
    );
    queueButtons.forEach((btn) => {
      if (btn.dataset.gsBound === '1') return;
      btn.dataset.gsBound = '1';
      btn.addEventListener('click', () => {
        const track = this.readTrackFromDataset(btn.dataset);
        if (track) {
          this.addToQueue(track);
          const addedLabel = btn.dataset.addedLabel || 'Added';
          const orig = btn.textContent || '';
          btn.textContent = addedLabel;
          window.setTimeout(() => {
            btn.textContent = orig;
          }, 1500);
        }
      });
    });
  }

  private readTrackFromDataset(ds: DOMStringMap): PlayerTrack | null {
    if (!ds.trackId || !ds.trackTitle || !ds.trackUrl) return null;
    return {
      id: ds.trackId,
      title: ds.trackTitle,
      artist: ds.trackArtist || 'Gurmat Sidhant',
      category: ds.trackCategory || 'Kirtan',
      audioUrl: ds.trackUrl,
    };
  }

  public async togglePlay(): Promise<void> {
    const audio = this.getAudio();
    if (!audio) return;
    if (!audio.getAttribute('src')) {
      const track = this.getCurrentTrack();
      if (!track) return;
      audio.src = track.audioUrl;
    }
    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        // Ignore autoplay rejection if triggered programmatically without gesture
      }
    } else {
      audio.pause();
    }
    this.renderUi();
  }

  private persistHistory(immediate: boolean): void {
    const audio = this.getAudio();
    const track = this.getCurrentTrack();
    if (!audio || !track) return;
    void savePlaybackProgress(
      {
        id: track.id,
        title: track.title,
        artist: track.artist,
        audioUrl: track.audioUrl,
        positionSec: Math.floor(audio.currentTime || 0),
        durationSec: Number.isFinite(audio.duration) ? Math.floor(audio.duration) : undefined,
      },
      { immediate },
    );
  }

  public async playTrack(track: PlayerTrack, startSec = 0): Promise<void> {
    const audio = this.getAudio();
    if (!audio) return;

    this.persistHistory(true);

    const existingIdx = this.queue.findIndex((t) => t.id === track.id);
    if (existingIdx >= 0) {
      this.currentIndex = existingIdx;
    } else {
      this.queue.push(track);
      this.currentIndex = this.queue.length - 1;
    }

    const currentSrc = audio.getAttribute('src');
    if (currentSrc !== track.audioUrl) {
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
      if (audio.readyState >= 1) {
        seekTo();
      } else {
        audio.addEventListener('loadedmetadata', seekTo, { once: true });
      }
    }
    this.updateMediaSessionMetadata(track);
    this.saveState(true);
    try {
      await audio.play();
    } catch {
      // Ignore autoplay restriction
    }
    this.renderUi();
  }

  public addToQueue(track: PlayerTrack): void {
    const exists = this.queue.some((t) => t.id === track.id);
    if (!exists) {
      this.queue.push(track);
    } else {
      // Allow queueing another instance with unique queue position if already present
      this.queue.push({ ...track });
    }
    this.saveState(true);
    this.renderUi();
  }

  public removeFromQueue(index: number): void {
    if (index < 0 || index >= this.queue.length || this.queue.length <= 1) return;
    this.queue.splice(index, 1);
    if (index < this.currentIndex) {
      this.currentIndex -= 1;
    } else if (this.currentIndex >= this.queue.length) {
      this.currentIndex = 0;
    }
    this.saveState(true);
    this.renderUi();
  }

  public async next(autoPlay = false): Promise<void> {
    const audio = this.getAudio();
    if (!audio || this.queue.length === 0) return;
    const wasPlaying = autoPlay || !audio.paused;
    this.currentIndex = (this.currentIndex + 1) % this.queue.length;
    const track = this.getCurrentTrack();
    if (!track) return;
    audio.src = track.audioUrl;
    audio.currentTime = 0;
    this.updateMediaSessionMetadata(track);
    this.saveState(true);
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
      this.saveState(true);
      this.renderProgress();
      return;
    }
    this.currentIndex = (this.currentIndex - 1 + this.queue.length) % this.queue.length;
    const track = this.getCurrentTrack();
    if (!track) return;
    audio.src = track.audioUrl;
    audio.currentTime = 0;
    this.updateMediaSessionMetadata(track);
    this.saveState(true);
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
    const track = this.getCurrentTrack();
    if (track) this.updateMediaSessionMetadata(track);

    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported MediaSession action in this browser
      }
    };

    safeSet('play', () => {
      const audio = this.getAudio();
      if (audio) void audio.play();
    });
    safeSet('pause', () => {
      const audio = this.getAudio();
      if (audio) audio.pause();
    });
    safeSet('previoustrack', () => {
      void this.prev();
    });
    safeSet('nexttrack', () => {
      void this.next(true);
    });
    safeSet('seekto', (details) => {
      const audio = this.getAudio();
      if (audio && typeof details.seekTime === 'number') {
        audio.currentTime = details.seekTime;
      }
    });
    safeSet('seekbackward', (details) => {
      const audio = this.getAudio();
      if (audio) {
        audio.currentTime = Math.max(0, audio.currentTime - (details.seekOffset || 10));
      }
    });
    safeSet('seekforward', (details) => {
      const audio = this.getAudio();
      if (audio) {
        const target = audio.currentTime + (details.seekOffset || 10);
        audio.currentTime = Number.isFinite(audio.duration) ? Math.min(audio.duration, target) : target;
      }
    });
  }

  private updateMediaSessionMetadata(track: PlayerTrack): void {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.category || 'Gurmat Sidhant',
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

    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    if (seekInput && !this.isSeeking) {
      seekInput.max = String(duration > 0 ? duration : 100);
      seekInput.value = String(audio.currentTime || 0);
    }
    if (currentTimeEl && !this.isSeeking) {
      currentTimeEl.textContent = formatTime(audio.currentTime);
    }
    if (durationEl) {
      durationEl.textContent = formatTime(duration);
    }
  }

  private renderQueuePanel(): void {
    const panel = this.getEl<HTMLElement>('[data-testid="player-queue-list"]');
    const toggleBtn = this.getEl<HTMLButtonElement>('[data-testid="player-queue-toggle"]');
    if (!panel) return;

    panel.hidden = !this.queueOpen;
    toggleBtn?.setAttribute('aria-expanded', String(this.queueOpen));

    panel.innerHTML = '';
    const ul = document.createElement('ul');
    ul.className = 'mini-player__queue-items';
    ul.style.listStyle = 'none';
    ul.style.margin = '0';
    ul.style.padding = '0';
    ul.style.display = 'flex';
    ul.style.flexDirection = 'column';
    ul.style.gap = '0.35rem';

    this.queue.forEach((track, idx) => {
      const li = document.createElement('li');
      li.style.display = 'flex';
      li.style.alignItems = 'center';
      li.style.justifyContent = 'space-between';
      li.style.gap = '0.5rem';
      li.style.padding = '0.35rem 0.5rem';
      li.style.borderRadius = '0.375rem';
      if (idx === this.currentIndex) {
        li.style.background = 'var(--color-accent-soft, rgba(184,107,25,0.12))';
        li.style.fontWeight = '600';
      }

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'btn-ghost';
      jumpBtn.style.border = '0';
      jumpBtn.style.background = 'transparent';
      jumpBtn.style.textAlign = 'left';
      jumpBtn.style.flex = '1';
      jumpBtn.style.fontSize = '0.82rem';
      jumpBtn.textContent = `${idx + 1}. ${track.title}`;
      jumpBtn.addEventListener('click', () => {
        this.currentIndex = idx;
        const audio = this.getAudio();
        if (audio) {
          audio.src = track.audioUrl;
          audio.currentTime = 0;
          void audio.play().catch(() => {});
        }
        this.saveState(true);
        this.renderUi();
      });

      li.appendChild(jumpBtn);

      if (this.queue.length > 1) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.setAttribute('aria-label', `Remove ${track.title}`);
        rmBtn.style.border = '0';
        rmBtn.style.background = 'transparent';
        rmBtn.style.cursor = 'pointer';
        rmBtn.style.fontSize = '0.8rem';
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
    const titleEl = this.getEl('[data-testid="player-track-title"]');
    const artistEl = this.getEl('[data-testid="player-track-artist"]');
    const playBtn = this.getEl<HTMLButtonElement>('[data-testid="player-play-btn"]');
    const queueCountEl = this.getEl('[data-testid="player-queue-count"]');

    if (titleEl && track) titleEl.textContent = track.title;
    if (artistEl && track) artistEl.textContent = track.artist;
    if (queueCountEl) queueCountEl.textContent = String(this.queue.length);

    if (playBtn && audio) {
      const playing = !audio.paused;
      playBtn.setAttribute('aria-pressed', String(playing));
      playBtn.setAttribute(
        'aria-label',
        playing
          ? playBtn.dataset.pauseLabel || 'Pause'
          : playBtn.dataset.playLabel || 'Play',
      );
      playBtn.textContent = playing ? '❚❚' : '▶';
    }

    // Highlight active track item on current page if present
    const trackItems = document.querySelectorAll<HTMLElement>('[data-track-card-id]');
    trackItems.forEach((card) => {
      const isActive = !!track && card.dataset.trackCardId === track.id && !!audio && !audio.paused;
      card.classList.toggle('is-playing', isActive);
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
    __gsThemeBound?: boolean;
  }
}

export function initPersistentPlayer(defaultTracks: PlayerTrack[]): PersistentPlayerController {
  if (!window.__gsPlayer) {
    window.__gsPlayer = new PersistentPlayerController(defaultTracks);
  }
  window.__gsPlayer.sync();
  return window.__gsPlayer;
}

export function getSavedTheme(): string | null {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    return t && VALID_THEMES.has(t) ? t : null;
  } catch {
    return null;
  }
}

export function applyTheme(theme: string): void {
  if (!VALID_THEMES.has(theme)) return;
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
  updateThemeButtons(theme);
}

function updateThemeButtons(activeTheme: string): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-value]');
  buttons.forEach((btn) => {
    const isSelected = btn.dataset.themeValue === activeTheme;
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.classList.toggle('is-active', isSelected);
  });
}

export function initThemeSwitcher(): void {
  const saved = getSavedTheme();
  const current =
    saved ||
    document.documentElement.getAttribute('data-theme') ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'parchment');

  document.documentElement.setAttribute('data-theme', current);
  updateThemeButtons(current);

  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-value]');
  buttons.forEach((btn) => {
    if (btn.dataset.gsThemeBound === '1') return;
    btn.dataset.gsThemeBound = '1';
    btn.addEventListener('click', () => {
      const nextTheme = btn.dataset.themeValue;
      if (nextTheme) applyTheme(nextTheme);
    });
  });

  if (!window.__gsThemeBound) {
    window.__gsThemeBound = true;
    document.addEventListener('astro:before-swap', (event: Event) => {
      const swapEvent = event as CustomEvent & { newDocument?: Document };
      const theme = getSavedTheme() || document.documentElement.getAttribute('data-theme');
      if (theme && swapEvent.newDocument?.documentElement) {
        swapEvent.newDocument.documentElement.setAttribute('data-theme', theme);
      }
    });
  }
}
