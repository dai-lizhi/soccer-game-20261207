// Harbor Lights Soccer — the match itself: players, ball physics, team AI,
// goals, kickoffs, the clock and the match record. No drawing here; render.js
// paints whatever this state holds. The world advances in fixed 1/60 s steps.

import {
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  GOAL_POST,
  HALF_SECONDS,
  HALFTIME_SECONDS,
  GOAL_FREEZE_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PITCH_CENTRE_X,
  PITCH_CENTRE_Y,
  PLAYER_RADIUS,
  SQUAD_BLUE,
  SQUAD_RED,
  STEP,
  TEAM_BLUE,
  TEAM_RED,
} from './config.js';
import { randomRange } from './rng.js';

export const EVENT_GOAL = 1;
export const EVENT_HALFTIME = 2;
export const EVENT_FULLTIME = 4;
export const EVENT_SAVE = 8;

const WALK_SPEED = 195;
const SPRINT_SPEED = 265;
const AI_SPEED = 185;
const GK_SPEED = 250;
const SHOOT_SPEED = 640;
const PASS_SPEED = 520;
const KICK_RANGE = 26;
const CONTROL_RANGE = 22;
const BALL_FRICTION = 0.42; // per-second exponential damping of ball speed

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a squad lines up for kickoff, as fractions across the pitch. */
function formationSpots(team) {
  const dir = team.attacksRight ? 1 : -1;
  const cx = PITCH_CENTRE_X;
  const cy = PITCH_CENTRE_Y;
  const w = PITCH.right - PITCH.left;
  const h = PITCH.bottom - PITCH.top;
  const gx = team.attacksRight ? PITCH.left + 26 : PITCH.right - 26;
  return [
    { x: gx, y: cy, role: 'GK' },
    { x: cx - dir * w * 0.30, y: cy - h * 0.26, role: 'DF' },
    { x: cx - dir * w * 0.30, y: cy + h * 0.26, role: 'DF' },
    { x: cx - dir * w * 0.10, y: cy, role: 'MF' },
    { x: cx - dir * w * 0.02, y: cy - h * 0.10, role: 'FW' },
  ];
}

function buildSquad(team, squad, random) {
  const spots = formationSpots(team);
  return squad.map((member, index) => ({
    name: member.name,
    number: member.number,
    role: member.role,
    team,
    x: spots[index].x,
    y: spots[index].y,
    homeX: spots[index].x,
    homeY: spots[index].y,
    vx: 0,
    vy: 0,
    cool: 0, // seconds until this player may shoot again
    faceX: team.attacksRight ? 1 : -1,
    faceY: 0,
    jitter: random(),
  }));
}

export function createMatch(random) {
  const state = {
    reds: buildSquad(TEAM_RED, SQUAD_RED, random),
    blues: buildSquad(TEAM_BLUE, SQUAD_BLUE, random),
    ball: { x: PITCH_CENTRE_X, y: PITCH_CENTRE_Y, vx: 0, vy: 0 },
    scoreRed: 0,
    scoreBlue: 0,
    shotsRed: 0,
    shotsBlue: 0,
    savesRed: 0,
    savesBlue: 0,
    elapsed: 0, // seconds of match played
    half: 1,
    phase: 'play', // play | goal | halftime | fulltime
    phaseTimer: 0,
    goalBanner: null, // {scorer, team, minute} while the banner shows
    lastGoalTeam: null,
    kickoffTeam: 'red',
    scorers: [], // {name, team, minute}
    events: [], // newest last, {minute, text}
    controlledIndex: 4, // red outfield player the human drives
    lastTouch: null, // 'red' | 'blue'
    goalFlash: 0,
  };

  function matchMinute() {
    return Math.max(1, Math.floor((state.elapsed / MATCH_SECONDS) * 90) + 1);
  }

  function logEvent(text) {
    state.events.push({ minute: matchMinute(), text });
    if (state.events.length > 7) state.events.shift();
  }

  function resetPositions(kickoffTeam) {
    const spotsRed = formationSpots(TEAM_RED);
    const spotsBlue = formationSpots(TEAM_BLUE);
    state.reds.forEach((player, i) => {
      player.x = spotsRed[i].x;
      player.y = spotsRed[i].y;
      player.vx = 0;
      player.vy = 0;
    });
    state.blues.forEach((player, i) => {
      player.x = spotsBlue[i].x;
      player.y = spotsBlue[i].y;
      player.vx = 0;
      player.vy = 0;
    });
    // The kickoff taker stands beside the ball; the other striker waits behind it.
    const takers = kickoffTeam === 'red' ? state.reds : state.blues;
    takers[4].x = PITCH_CENTRE_X - (kickoffTeam === 'red' ? 26 : -26);
    takers[4].y = PITCH_CENTRE_Y + 12;
    takers[3].x = PITCH_CENTRE_X + (kickoffTeam === 'red' ? 30 : -30);
    takers[3].y = PITCH_CENTRE_Y - 40;
    state.ball.x = PITCH_CENTRE_X;
    state.ball.y = PITCH_CENTRE_Y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.kickoffTeam = kickoffTeam;
    state.controlledIndex = 4;
  }

  function goalTarget(team) {
    const x = team.attacksRight ? PITCH.right : PITCH.left;
    return { x, y: PITCH_CENTRE_Y };
  }

  function ownGoalX(team) {
    return team.attacksRight ? PITCH.left : PITCH.right;
  }

  function allPlayers() {
    return [...state.reds, ...state.blues];
  }

  function nearestToBall(players) {
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      const d = distance(player.x, player.y, state.ball.x, state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return { player: best, dist: bestDist };
  }

  function kickBall(player, tx, ty, speed) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * speed + player.vx * 0.35;
    state.ball.vy = (dy / len) * speed + player.vy * 0.35;
    state.lastTouch = player.team.key;
  }

  function shootAtGoal(player, aimSpread) {
    const target = goalTarget(player.team);
    const spread = randomRange(random, -aimSpread, aimSpread);
    const aimY = clamp(target.y + spread, PITCH_CENTRE_Y - GOAL_MOUTH / 2 + 14, PITCH_CENTRE_Y + GOAL_MOUTH / 2 - 14);
    kickBall(player, target.x, aimY, SHOOT_SPEED);
    if (player.team.key === 'red') state.shotsRed += 1;
    else state.shotsBlue += 1;
    return true;
  }

  function passToTeammate(player) {
    const mates = player.team.key === 'red' ? state.reds : state.blues;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      if (mate === player) continue;
      const forward = player.team.attacksRight ? mate.x - player.x : player.x - mate.x;
      const d = distance(player.x, player.y, mate.x, mate.y);
      const score = forward * 1.4 - d * 0.4 + mate.jitter * 60;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best) kickBall(player, best.x, best.y, PASS_SPEED);
  }

  /** Steer one player toward a point at a given speed. */
  function steer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy);
    if (len < 4) {
      player.vx *= 0.8;
      player.vy *= 0.8;
      return;
    }
    player.vx = (dx / len) * speed;
    player.vy = (dy / len) * speed;
    player.faceX = dx / len;
    player.faceY = dy / len;
  }

  function movePlayer(player, dt) {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    // Keep players on the pitch, allowing the goal area behind the line.
    const margin = player.role === 'GK' ? GOAL_DEPTH + 6 : 0;
    player.x = clamp(player.x, PITCH.left - margin, PITCH.right + margin);
    player.y = clamp(player.y, PITCH.top + 6, PITCH.bottom - 6);
  }

  function separatePlayers() {
    const players = allPlayers();
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER_RADIUS * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function driveKeeper(keeper, dt) {
    const goalX = ownGoalX(keeper.team);
    const ball = state.ball;
    const ballComing = keeper.team.attacksRight ? ball.vx < -120 : ball.vx > 120;
    const nearGoal = Math.abs(ball.x - goalX) < 260;
    let tx = goalX + (keeper.team.attacksRight ? 14 : -14);
    let ty = clamp(ball.y, PITCH_CENTRE_Y - GOAL_MOUTH / 2 - 20, PITCH_CENTRE_Y + GOAL_MOUTH / 2 + 20);
    if (nearGoal && ballComing) {
      tx = ball.x;
      ty = ball.y;
      steer(keeper, tx, ty, GK_SPEED, dt);
    } else {
      steer(keeper, tx, ty, GK_SPEED * 0.7, dt);
    }
    // A keeper who gets to a fast ball smothers it: a genuine save.
    if (distance(keeper.x, keeper.y, ball.x, ball.y) < PLAYER_RADIUS + BALL_RADIUS + 2) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 380) {
        ball.vx = -ball.vx * 0.25 + (keeper.team.attacksRight ? -140 : 140);
        ball.vy = ball.vy * 0.25 + randomRange(random, -120, 120);
        if (keeper.team.key === 'red') state.savesRed += 1;
        else state.savesBlue += 1;
        logEvent(`${keeper.name} makes a save!`);
        return EVENT_SAVE;
      }
      // A slow ball is gathered and cleared upfield, quietly.
      const target = goalTarget(keeper.team);
      kickBall(keeper, target.x, PITCH_CENTRE_Y + randomRange(random, -140, 140), PASS_SPEED * 0.8);
      return 0;
    }
    return 0;
  }

  function driveOutfield(player, dt, isControlled, control) {
    const ball = state.ball;
    const myTeam = player.team.key;
    const nearestMine = nearestToBall(myTeam === 'red' ? state.reds : state.blues);
    const nearestFoe = nearestToBall(myTeam === 'red' ? state.blues : state.reds);
    const iAmNearestMine = nearestMine.player === player;
    const weHaveIt = nearestMine.dist <= nearestFoe.dist;
    const ballDist = distance(player.x, player.y, ball.x, ball.y);

    if (isControlled) {
      // Human: WASD/arrows, or steer toward a mouse-held point.
      if (control && control.steer) {
        steer(player, control.steer.x, control.steer.y, control.sprinting ? SPRINT_SPEED : WALK_SPEED, dt);
      } else if (control && (control.mx !== 0 || control.my !== 0)) {
        player.vx = control.mx * (control.sprinting ? SPRINT_SPEED : WALK_SPEED);
        player.vy = control.my * (control.sprinting ? SPRINT_SPEED : WALK_SPEED);
        player.faceX = control.mx;
        player.faceY = control.my;
      } else {
        player.vx *= 0.82;
        player.vy *= 0.82;
      }
      if (control && control.shoot && ballDist < KICK_RANGE && player.cool <= 0) {
        shootAtGoal(player, 26);
        player.cool = 1.0;
        control.shoot = false;
      }
      if (control && control.passPoint && ballDist < KICK_RANGE + 6) {
        kickBall(player, control.passPoint.x, control.passPoint.y, PASS_SPEED);
        control.passPoint = null;
      }
      return;
    }

    // AI: chase the ball when nearest, otherwise hold a shifted formation spot.
    if (iAmNearestMine) {
      if (ballDist < CONTROL_RANGE) {
        const target = goalTarget(player.team);
        const goalDist = distance(ball.x, ball.y, target.x, target.y);
        const redBias = myTeam === 'red' ? 1 : 0;
        if (goalDist < 380 && random() < 0.12 + redBias * 0.05 && player.cool <= 0) {
          shootAtGoal(player, myTeam === 'red' ? 24 : 38);
          player.cool = 1.2;
          return;
        }
        if (random() < 0.012) {
          passToTeammate(player);
          return;
        }
        // Dribble: push the ball toward the opposing goal.
        steer(player, target.x, ball.y + (target.y - ball.y) * 0.2, AI_SPEED, dt);
      } else {
        steer(player, ball.x, ball.y, AI_SPEED, dt);
      }
      return;
    }
    // Support: a spot between home and the ball, shifted toward our attack.
    const dir = player.team.attacksRight ? 1 : -1;
    const shift = weHaveIt ? 0.35 : 0.15;
    const tx = player.homeX + (ball.x - player.homeX) * shift + dir * 30;
    const ty = player.homeY + (ball.y - player.homeY) * 0.35;
    steer(player, tx, ty, AI_SPEED * 0.85, dt);
  }

  function stepBall(dt) {
    const ball = state.ball;
    const damp = Math.exp(-BALL_FRICTION * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    const mouthTop = PITCH_CENTRE_Y - GOAL_MOUTH / 2;
    const mouthBottom = PITCH_CENTRE_Y + GOAL_MOUTH / 2;
    const inMouth = ball.y > mouthTop && ball.y < mouthBottom;

    // Top and bottom walls always bounce.
    if (ball.y < PITCH.top + BALL_RADIUS) {
      ball.y = PITCH.top + BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * 0.72;
    }
    if (ball.y > PITCH.bottom - BALL_RADIUS) {
      ball.y = PITCH.bottom - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.72;
    }
    // Goal lines: bounce unless the ball is inside the mouth (then it may score).
    if (ball.x < PITCH.left + BALL_RADIUS && !inMouth) {
      ball.x = PITCH.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.72;
    }
    if (ball.x > PITCH.right - BALL_RADIUS && !inMouth) {
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
    // Goal posts: small circles at the mouth corners bounce the ball.
    for (const px of [PITCH.left, PITCH.right]) {
      for (const py of [mouthTop, mouthBottom]) {
        const d = distance(ball.x, ball.y, px, py);
        if (d < BALL_RADIUS + GOAL_POST && d > 0.01) {
          const nx = (ball.x - px) / d;
          const ny = (ball.y - py) / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.8;
            ball.vy *= 0.8;
          }
        }
      }
    }
    // Behind the goal line, inside the mouth: the net stops the ball.
    if (ball.x < PITCH.left - GOAL_DEPTH + BALL_RADIUS && inMouth) {
      ball.x = PITCH.left - GOAL_DEPTH + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.25;
    }
    if (ball.x > PITCH.right + GOAL_DEPTH - BALL_RADIUS && inMouth) {
      ball.x = PITCH.right + GOAL_DEPTH - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.25;
    }
  }

  /** Push the ball when a player runs into it (dribbling and tackling). */
  function collidePlayersBall() {
    for (const player of allPlayers()) {
      const d = distance(player.x, player.y, state.ball.x, state.ball.y);
      const min = PLAYER_RADIUS + BALL_RADIUS;
      if (d < min && d > 0.01) {
        const nx = (state.ball.x - player.x) / d;
        const ny = (state.ball.y - player.y) / d;
        const pushSpeed = Math.hypot(player.vx, player.vy);
        state.ball.x = player.x + nx * min;
        state.ball.y = player.y + ny * min;
        state.ball.vx += nx * (pushSpeed * 0.55 + 26);
        state.ball.vy += ny * (pushSpeed * 0.55 + 26);
        state.lastTouch = player.team.key;
      }
    }
  }

  function checkGoal() {
    const ball = state.ball;
    const mouthTop = PITCH_CENTRE_Y - GOAL_MOUTH / 2;
    const mouthBottom = PITCH_CENTRE_Y + GOAL_MOUTH / 2;
    if (ball.y <= mouthTop || ball.y >= mouthBottom) return 0;
    if (ball.x <= PITCH.left - GOAL_DEPTH + BALL_RADIUS + 2) {
      return registerGoal('blue'); // ball in the left net: blue scored
    }
    if (ball.x >= PITCH.right + GOAL_DEPTH - BALL_RADIUS - 2) {
      return registerGoal('red'); // ball in the right net: red scored
    }
    return 0;
  }

  function registerGoal(scoringTeam) {
    const scorerTeam = scoringTeam === 'red' ? state.reds : state.blues;
    const scorer = state.lastTouch === scoringTeam
      ? scorerTeam.reduce((best, p) => (distance(p.x, p.y, state.ball.x, state.ball.y) < distance(best.x, best.y, state.ball.x, state.ball.y) ? p : best), scorerTeam[4])
      : scorerTeam[4];
    if (scoringTeam === 'red') state.scoreRed += 1;
    else state.scoreBlue += 1;
    const minute = matchMinute();
    const entry = { name: scorer.name, team: scoringTeam, minute };
    state.scorers.push(entry);
    state.goalBanner = entry;
    state.lastGoalTeam = scoringTeam;
    state.phase = 'goal';
    state.phaseTimer = GOAL_FREEZE_SECONDS;
    state.goalFlash = 1;
    logEvent(`GOAL! ${scorer.name} scores for ${scoringTeam === 'red' ? TEAM_RED.name : TEAM_BLUE.name} (${state.scoreRed}-${state.scoreBlue})`);
    return EVENT_GOAL;
  }

  function step(dt, control) {
    if (state.phase === 'fulltime') return 0;
    let events = 0;

    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      state.goalFlash = Math.max(0, state.goalFlash - dt * 0.6);
      if (state.phaseTimer <= 0) {
        state.goalBanner = null;
        state.phase = 'play';
        resetPositions(state.lastGoalTeam === 'red' ? 'blue' : 'red');
      }
      return 0;
    }
    if (state.phase === 'halftime') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        state.half = 2;
        resetPositions(state.lastGoalTeam === 'red' ? 'blue' : 'red');
      }
      return 0;
    }

    state.elapsed += dt;
    if (state.half === 1 && state.elapsed >= HALF_SECONDS) {
      state.phase = 'halftime';
      state.phaseTimer = HALFTIME_SECONDS;
      logEvent(`Half time: ${TEAM_RED.short} ${state.scoreRed} - ${state.scoreBlue} ${TEAM_BLUE.short}`);
      return EVENT_HALFTIME;
    }
    if (state.elapsed >= MATCH_SECONDS) {
      state.elapsed = MATCH_SECONDS;
      state.phase = 'fulltime';
      state.phaseTimer = 0;
      const winner = state.scoreRed === state.scoreBlue ? 'draw'
        : state.scoreRed > state.scoreBlue ? 'red' : 'blue';
      logEvent(winner === 'draw' ? 'Full time: honours even' : `Full time: ${winner === 'red' ? TEAM_RED.name : TEAM_BLUE.name} win`);
      return EVENT_FULLTIME;
    }

    // The human drives the red outfield player nearest the ball.
    const redField = state.reds.slice(1);
    const nearest = nearestToBall(redField);
    if (nearest.player) {
      state.controlledIndex = state.reds.indexOf(nearest.player);
    }
    for (const player of allPlayers()) {
      if (player.cool > 0) player.cool -= dt;
    }

    const controlled = state.reds[state.controlledIndex];
    for (const player of state.reds) {
      if (player.role === 'GK') events |= driveKeeper(player, dt);
      else driveOutfield(player, dt, player === controlled, control);
    }
    for (const player of state.blues) {
      if (player.role === 'GK') events |= driveKeeper(player, dt);
      else driveOutfield(player, dt, false, null);
    }
    for (const player of allPlayers()) movePlayer(player, dt);
    separatePlayers();
    collidePlayersBall();
    stepBall(dt);
    events |= checkGoal();
    return events;
  }

  function reset() {
    state.scoreRed = 0;
    state.scoreBlue = 0;
    state.shotsRed = 0;
    state.shotsBlue = 0;
    state.savesRed = 0;
    state.savesBlue = 0;
    state.elapsed = 0;
    state.half = 1;
    state.phase = 'play';
    state.phaseTimer = 0;
    state.goalBanner = null;
    state.lastGoalTeam = null;
    state.scorers = [];
    state.events = [];
    state.lastTouch = null;
    state.goalFlash = 0;
    resetPositions('red');
    logEvent('Kick off! Ember Rovers vs Tidepool United');
  }

  resetPositions('red');
  logEvent('Kick off! Ember Rovers vs Tidepool United');

  return { state, step, reset, resetPositions, matchMinute };
}
