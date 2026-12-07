// Harbor Lights Soccer — the staged scenes behind ?shot=title|play|goal|win.
// Each one plays the real match forward from a fresh world with a seeded
// autopilot, so the frame is what a short game really looks like and the same
// seed always gives the same frame. No scene edits the score by hand: goals
// happen through the same physics and AI as a live match.

import { STEP, PITCH, PITCH_CENTRE_X, PITCH_CENTRE_Y, GOAL_MOUTH } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_FULLTIME, SCREEN_HALFTIME, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
const TITLE_SECONDS = 6;
const PLAY_LIMIT_SECONDS = 150;
const WIN_LIMIT_SECONDS = 280;
const MAX_WIN_TRIES = 5;

/** Drive the red player nearest the ball: chase it, dribble upfield, shoot in range. */
function autopilotControl(match, random) {
  const state = match.state;
  const controlled = state.reds[state.controlledIndex];
  const ball = state.ball;
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const dist = Math.hypot(dx, dy);
  const control = { mx: 0, my: 0, sprinting: false, shoot: false, passPoint: null, steer: null };
  if (dist > 26) {
    control.mx = dx / (dist || 1);
    control.my = dy / (dist || 1);
    control.sprinting = dist > 140;
  } else {
    // On the ball: run at the blue goal, shoot once in range.
    const goalX = PITCH.right;
    const goalDist = Math.hypot(goalX - ball.x, PITCH_CENTRE_Y - ball.y);
    if (goalDist < 330 && random() < 0.25) {
      control.shoot = true;
    } else {
      control.mx = 0.85;
      control.my = (PITCH_CENTRE_Y - ball.y) / 300;
      const len = Math.hypot(control.mx, control.my) || 1;
      control.mx /= len;
      control.my /= len;
      control.sprinting = true;
    }
  }
  return control;
}

function stepMatch(match, random, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = match.step(SAMPLE, autopilotControl(match, random));
    if (events & EVENT_GOAL) return 'goal';
    if (events & EVENT_FULLTIME) return 'fulltime';
  }
  return 'none';
}

/** Force a real goal: place the ball in front of the blue goal, a red striker on it, shoot. */
function forceRedGoal(match, random) {
  const state = match.state;
  const striker = state.reds[4];
  state.ball.x = PITCH.right - 210;
  state.ball.y = PITCH_CENTRE_Y + 24;
  state.ball.vx = 0;
  state.ball.vy = 0;
  striker.x = state.ball.x - 24;
  striker.y = state.ball.y;
  striker.vx = 0;
  striker.vy = 0;
  const control = { mx: 0, my: 0, sprinting: false, shoot: true, passPoint: null, steer: null };
  for (let i = 0; i < Math.round(4 / SAMPLE); i += 1) {
    const events = match.step(SAMPLE, control);
    if (events & EVENT_GOAL) return true;
  }
  return false;
}

/**
 * Set `match` to the named scene and return the screen to draw over it.
 * title: attract mode behind the title screen.
 * play: a live mid-match frame, score 1-0 to Ember Rovers.
 * goal: the instant a goal lands, banner up.
 * win: a finished match, Ember Rovers ahead.
 */
export function stageShotScene(name, match, random) {
  if (name === 'play') {
    // A live mid-match frame, score 1-0 to Ember Rovers: replay the opening
    // until red scores first; a fresh forced goal is the fallback.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      match.reset();
      let result = 'none';
      for (let i = 0; i < Math.round(PLAY_LIMIT_SECONDS / SAMPLE) && result !== 'goal'; i += 1) {
        const events = match.step(SAMPLE, autopilotControl(match, random));
        if (events & EVENT_GOAL) result = 'goal';
        if (events & EVENT_FULLTIME) result = 'fulltime';
      }
      if (match.state.scoreRed === 1 && match.state.scoreBlue === 0) break;
      if (attempt === 2) {
        match.reset();
        forceRedGoal(match, random);
      }
    }
    // Play on a few seconds past the kickoff so the frame is live, not frozen.
    stepMatch(match, random, 5);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // The instant a red goal lands, banner up: replay until red scores.
    let scored = false;
    for (let attempt = 0; attempt < 3 && !scored; attempt += 1) {
      match.reset();
      for (let i = 0; i < Math.round(PLAY_LIMIT_SECONDS / SAMPLE) && !scored; i += 1) {
        const events = match.step(SAMPLE, autopilotControl(match, random));
        if (events & EVENT_GOAL) scored = match.state.scoreRed === 1;
      }
    }
    if (!scored) {
      match.reset();
      forceRedGoal(match, random);
    }
    // Freeze the celebration: keep most of the banner time on screen.
    match.state.phaseTimer = Math.max(match.state.phaseTimer, 1.9);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'win') {
    for (let attempt = 0; attempt < MAX_WIN_TRIES; attempt += 1) {
      match.reset();
      let done = false;
      for (let i = 0; i < Math.round(WIN_LIMIT_SECONDS / SAMPLE) && !done; i += 1) {
        const events = match.step(SAMPLE, autopilotControl(match, random));
        if (events & EVENT_FULLTIME) done = true;
      }
      if (match.state.phase === 'fulltime' && match.state.scoreRed > match.state.scoreBlue) {
        return { screen: SCREEN_FULLTIME };
      }
      // A draw: replay the whole match from a fresh seed.
      random();
    }
    // If every replay drew, still show a finished match.
    return { screen: match.state.phase === 'fulltime' ? SCREEN_FULLTIME : SCREEN_HALFTIME };
  }
  // title (and anything unknown): attract mode, then the title screen.
  match.reset();
  stepMatch(match, random, TITLE_SECONDS);
  return { screen: SCREEN_TITLE };
}
