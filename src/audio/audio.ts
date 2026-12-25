import { SOUND_NAMES, type SoundName } from '../game/sounds.ts';
import musicUrl from '../assets/sounds/music.mp3?url';

const urls = import.meta.glob<string>('../assets/sounds/*.wav', {
  eager: true,
  query: '?url',
  import: 'default',
});

const EFFECTS_VOLUME = 0.5;
const MUSIC_VOLUME = 0.35;

export class GameAudio {
  readonly #context = new AudioContext();
  readonly #effects = this.#context.createGain();
  readonly #buffers = new Map<SoundName, AudioBuffer>();
  readonly #music = new Audio(musicUrl);
  #muted = false;
  #playing = false;

  constructor() {
    this.#effects.gain.value = EFFECTS_VOLUME;
    this.#effects.connect(this.#context.destination);
    this.#music.loop = true;
    this.#music.volume = MUSIC_VOLUME;
  }

  get muted(): boolean {
    return this.#muted;
  }

  set muted(muted: boolean) {
    this.#muted = muted;
    this.#effects.gain.value = muted ? 0 : EFFECTS_VOLUME;
    this.#updateMusic();
  }

  /** Loads the sound effects. A sound that fails to load stays silent and never blocks the game. */
  async load(): Promise<void> {
    await Promise.allSettled(
      SOUND_NAMES.map(async (name) => {
        const response = await fetch(urls[`../assets/sounds/${name}.wav`]!);
        this.#buffers.set(name, await this.#context.decodeAudioData(await response.arrayBuffer()));
      }),
    );
  }

  /** Browsers only allow sound after a tap or key press, so call this from one. */
  resume(): void {
    this.#playing = true;
    void this.#context.resume();
    this.#updateMusic();
  }

  suspend(): void {
    this.#playing = false;
    void this.#context.suspend();
    this.#updateMusic();
  }

  play(name: SoundName): void {
    const buffer = this.#buffers.get(name);
    if (!buffer || this.#muted || this.#context.state !== 'running') return;
    const source = this.#context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.#effects);
    source.start();
  }

  #updateMusic(): void {
    if (this.#playing && !this.#muted) this.#music.play().catch(() => {});
    else this.#music.pause();
  }
}
