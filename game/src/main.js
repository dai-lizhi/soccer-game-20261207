// Harbor Lights Soccer — boot and the one loop: input is read every frame, the
// match advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, play, paused, half-time and full-time.
//
// ?seed=N fixes the random pattern. ?shot=title|play|goal|win (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP, BEST_KEY } from './config.js';
import { createSeededRandom } from './rng.js';
import { createMatch, EVENT_FULLTIME, EVENT_GOAL, EVENT_HALFTIME } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createPitchInput } from './input.js';
import { createPitchRenderer, SCREEN_FULLTIME, SCREEN_HALFTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSoundboard } from './sounds.js';
import { stageShotScene } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const errors = document.getElementById('errors');
const match = createMatch(createSeededRandom(seed));
const renderer = createPitchRenderer(canvas);
const sounds = createSoundboard();

window.addEventListener('error', (event) => {
  if (errors) errors.textContent += `${event.message} @ ${event.filename}:${event.lineno}\n`;
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShotScene(name, match, createSeededRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(match.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createPitchInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let shootQueued = false; // SPACE pressed this frame; the next step spends it

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    match.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sounds.click();
    announce('Playing. Ember Rovers kick off against Tidepool United.');
  }

  function endMatch() {
    screen = SCREEN_FULLTIME;
    const reds = match.state.scoreRed;
    if (reds > best) {
      best = reds;
      saveBest(best);
    }
    announce(`Full time. Ember Rovers ${reds}, Tidepool United ${match.state.scoreBlue}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sounds.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_SHOOT) shootQueued = true;
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startMatch();
      return;
    }
    if (actions & (ACTION_CONFIRM | ACTION_SHOOT) && screen === SCREEN_TITLE) {
      startMatch();
      return;
    }
    if (actions & (ACTION_CONFIRM | ACTION_SHOOT) && screen === SCREEN_FULLTIME) {
      startMatch();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function stepOnce() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the two teams play themselves behind the title.
      match.step(STEP, { mx: 0, my: 0, sprinting: false, shoot: false, passPoint: null, steer: null });
      return;
    }
    const control = input.direction();
    control.sprinting = input.sprinting();
    control.shoot = shootQueued;
    shootQueued = false;
    control.passPoint = input.takePassPoint();
    // A mouse click also shoots when the click lands near the opposing goal.
    if (control.passPoint) {
      const goalX = 1210;
      if (control.passPoint.x > goalX - 260) control.shoot = true;
    }
    const events = match.step(STEP, control);
    if (events & EVENT_GOAL) {
      sounds.goalCheer();
      announce(`Goal! ${match.state.scoreRed} - ${match.state.scoreBlue}.`);
    } else if (events & EVENT_HALFTIME) {
      sounds.whistle();
      screen = SCREEN_HALFTIME;
      announce('Half time.');
    } else if (events & EVENT_FULLTIME) {
      sounds.whistle();
      endMatch();
    }
    if (match.state.phase === 'halftime' && screen === SCREEN_PLAY) screen = SCREEN_HALFTIME;
    if (match.state.phase === 'play' && screen === SCREEN_HALFTIME) screen = SCREEN_PLAY;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_HALFTIME) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_HALFTIME)) {
        stepOnce();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match.state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Harbor Lights Soccer. Click or press Space to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
