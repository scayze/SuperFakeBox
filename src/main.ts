import './style.css';
import { GameAudio } from './audio/audio.ts';
import { World } from './game/world.ts';
import { Input } from './input/input.ts';
import { listenToKeyboard } from './input/keyboard.ts';
import { listenToTouch } from './input/touch.ts';
import { startLoop } from './loop.ts';
import { enterFullscreen, setUpPlatform } from './platform.ts';
import { loadImages } from './render/images.ts';
import { Renderer } from './render/renderer.ts';
import { load, save } from './storage.ts';

type Screen = 'title' | 'playing' | 'paused' | 'dead';

/** Keeps a last panicked button press from skipping the score. */
const RESTART_DELAY_TICKS = 40;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');
const touchArea = $('touch');
const playButton = $<HTMLButtonElement>('play');
const muteButton = $<HTMLButtonElement>('mute');
const pauseButton = $<HTMLButtonElement>('pause');

const [images] = await Promise.all([loadImages(), document.fonts.load('30px Pixeled')]);

const world = new World();
const renderer = new Renderer(canvas, images);
const input = new Input();
const audio = new GameAudio();

let screen: Screen = 'title';
let best = Number(load('best')) || 0;

function show(next: Screen): void {
  screen = next;
  document.body.dataset.screen = next;
  playButton.textContent = next === 'paused' ? 'RESUME' : 'PLAY';
  $('best').textContent = best > 0 ? `BEST ${best}` : '';
}

function play(): void {
  input.reset();
  audio.resume();
  if (usesTouch()) void enterFullscreen();
  if (screen === 'dead') world.restart();
  show('playing');
}

function pause(): void {
  if (screen !== 'playing') return;
  audio.suspend();
  show('paused');
}

function restartAfterDeath(): void {
  if (screen === 'dead' && world.ticksSinceDeath >= RESTART_DELAY_TICKS) play();
}

function setMuted(muted: boolean): void {
  audio.muted = muted;
  muteButton.classList.toggle('off', muted);
  muteButton.setAttribute('aria-pressed', String(muted));
  save('muted', muted ? '1' : '');
}

const usesTouch = () => document.body.classList.contains('uses-touch');
const setUsesTouch = (on: boolean) => document.body.classList.toggle('uses-touch', on);

setUsesTouch(matchMedia('(pointer: coarse)').matches);
addEventListener('pointerdown', (event) => event.pointerType !== 'mouse' && setUsesTouch(true), true);

listenToKeyboard(input);
listenToTouch(touchArea, input);
touchArea.addEventListener('pointerup', restartAfterDeath);

addEventListener('keydown', (event) => {
  if (event.repeat) return;
  setUsesTouch(false);
  if (event.code === 'Enter') {
    event.preventDefault();
    if (screen === 'dead') restartAfterDeath();
    else if (screen !== 'playing') play();
  } else if (event.code === 'Escape' || event.code === 'KeyP') {
    if (screen === 'paused') play();
    else pause();
  } else if (event.code === 'KeyM') {
    setMuted(!audio.muted);
  }
});

playButton.addEventListener('click', play);
pauseButton.addEventListener('click', pause);
muteButton.addEventListener('click', () => {
  setMuted(!audio.muted);
  muteButton.blur();
});

addEventListener('blur', () => input.reset());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (screen === 'playing') pause();
  else audio.suspend();
});
new ResizeObserver(() => renderer.resize()).observe(canvas);

startLoop(
  () => {
    if (screen === 'title' || screen === 'paused') return;
    world.update(input.sample());
    for (const sound of world.sounds) audio.play(sound);
    world.sounds.clear();

    if (world.player.dead && screen === 'playing') {
      if (world.score > best) {
        best = world.score;
        save('best', String(best));
      }
      show('dead');
    }
  },
  (alpha) => renderer.render(world, screen === 'title' || screen === 'paused' ? 1 : alpha, screen !== 'title'),
);

setMuted(load('muted') === '1');
show('title');
void audio.load();
setUpPlatform();
