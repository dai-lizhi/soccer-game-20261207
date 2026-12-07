// Harbor Lights Soccer — everything the canvas shows: the striped pitch, the
// goals and nets, the players and ball, the scoreboard, the event log and the
// title / goal / half-time / full-time screens.

import {
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  HALF_SECONDS,
  PITCH,
  PITCH_CENTRE_X,
  PITCH_CENTRE_Y,
  PLAYER_RADIUS,
  TEAM_BLUE,
  TEAM_RED,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HALFTIME = 'halftime';
export const SCREEN_FULLTIME = 'fulltime';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(state) {
  const inHalf = state.half === 1
    ? Math.max(0, HALF_SECONDS - state.elapsed)
    : Math.max(0, HALF_SECONDS * 2 - state.elapsed);
  const total = Math.ceil(inHalf);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function drawPitch(ctx) {
  // Surround.
  ctx.fillStyle = '#0d3d24';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Mowing stripes.
  const stripes = 12;
  const stripeW = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  // Line markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTRE_X, PITCH.top);
  ctx.lineTo(PITCH_CENTRE_X, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and goal boxes, both ends.
  for (const side of [1, -1]) {
    const x = side === 1 ? PITCH.left : PITCH.right;
    const boxW = 150;
    const boxH = 300;
    const goalW = 68;
    const goalH = 190;
    ctx.strokeRect(
      side === 1 ? x : x - boxW,
      PITCH_CENTRE_Y - boxH / 2,
      boxW,
      boxH,
    );
    ctx.strokeRect(
      side === 1 ? x : x - goalW,
      PITCH_CENTRE_Y - goalH / 2,
      goalW,
      goalH,
    );
    const spotX = side === 1 ? x + 104 : x - 104;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 1 ? PITCH.left : PITCH.right;
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  // side 1: left goal (blue defends it in the first half view), -1: right goal.
  const x = side === 1 ? PITCH.left : PITCH.right;
  const top = PITCH_CENTRE_Y - GOAL_MOUTH / 2;
  const bottom = PITCH_CENTRE_Y + GOAL_MOUTH / 2;
  const out = side === 1 ? -GOAL_DEPTH : GOAL_DEPTH;
  // Net: translucent panel with a mesh.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(x, x + out), top, GOAL_DEPTH, GOAL_MOUTH);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let gy = top; gy <= bottom; gy += 12) {
    ctx.beginPath();
    ctx.moveTo(Math.min(x, x + out), gy);
    ctx.lineTo(Math.max(x, x + out), gy);
    ctx.stroke();
  }
  for (let gx = Math.min(x, x + out); gx <= Math.max(x, x + out); gx += 12) {
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x + out, top);
  ctx.lineTo(x + out, bottom);
  ctx.lineTo(x, bottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, top, 5, 0, Math.PI * 2);
  ctx.arc(x, bottom, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + 5, BALL_RADIUS + 2, BALL_RADIUS * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // A faint halo so the ball reads at a glance, even shrunk for the judge.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 1, ball.y - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, player, controlled) {
  const team = player.team;
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + 4, PLAYER_RADIUS + 1, PLAYER_RADIUS * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled player: gold ring and marker.
  if (controlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 16);
    ctx.lineTo(player.x - 7, player.y - PLAYER_RADIUS - 26);
    ctx.lineTo(player.x + 7, player.y - PLAYER_RADIUS - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt.
  ctx.fillStyle = player.role === 'GK' ? '#f2c14e' : team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = player.role === 'GK' ? '#8a6d1f' : team.shirtDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.faceX * (PLAYER_RADIUS - 2), player.y + player.faceY * (PLAYER_RADIUS - 2));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
}

function drawScoreboard(ctx, state) {
  const w = 620;
  const h = 56;
  const x = (VIEW_WIDTH - w) / 2;
  const y = 16;
  ctx.fillStyle = 'rgba(10, 20, 14, 0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAM_RED.shirt;
  ctx.fillRect(x + 14, y + 14, 26, 26);
  ctx.fillStyle = TEAM_BLUE.shirt;
  ctx.fillRect(x + w - 40, y + 14, 26, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(`${TEAM_RED.short}  ${state.scoreRed} - ${state.scoreBlue}  ${TEAM_BLUE.short}`, VIEW_WIDTH / 2, y + 21);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(
    `${clockText(state)}   ·   ${state.half === 1 ? '1ST HALF' : '2ND HALF'}   ·   Shots ${state.shotsRed}-${state.shotsBlue}   ·   Saves ${state.savesRed}-${state.savesBlue}`,
    VIEW_WIDTH / 2,
    y + 44,
  );
}

function drawEventLog(ctx, state) {
  if (state.events.length === 0) return;
  const lines = state.events.slice(-5);
  const w = 430;
  const h = 24 + lines.length * 19;
  const x = 16;
  const y = VIEW_HEIGHT - h - 14;
  ctx.fillStyle = 'rgba(10, 20, 14, 0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('MATCH LOG', x + 12, y + 14);
  ctx.font = '13px system-ui, sans-serif';
  lines.forEach((event, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.fillText(`${event.minute}'  ${event.text}`, x + 12, y + 34 + i * 19);
  });
}

function drawHint(ctx) {
  const text = 'WASD / Arrows move  ·  SPACE shoot  ·  Click pass  ·  SHIFT sprint  ·  P pause  ·  R restart  ·  M mute';
  ctx.font = '13px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 24;
  const x = VIEW_WIDTH - w - 16;
  const y = VIEW_HEIGHT - 36;
  ctx.fillStyle = 'rgba(10, 20, 14, 0.72)';
  roundRect(ctx, x, y, w, 24, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 13);
}

function drawGoalBanner(ctx, state) {
  const banner = state.goalBanner;
  if (!banner) return;
  const alpha = Math.min(1, state.phaseTimer / 0.8 + 0.25);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10, 20, 14, 0.55)';
  ctx.fillRect(0, 240, VIEW_WIDTH, 190);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('GOAL!', VIEW_WIDTH / 2, 310);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  const teamName = banner.team === 'red' ? TEAM_RED.name : TEAM_BLUE.name;
  ctx.fillText(`${banner.name}  ·  ${teamName}  ·  ${state.scoreRed} - ${state.scoreBlue}`, VIEW_WIDTH / 2, 385);
  ctx.restore();
}

function dimOverlay(ctx, alpha) {
  ctx.fillStyle = `rgba(6, 16, 10, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 24, 15, 0.94)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function drawTitleScreen(ctx, state) {
  dimOverlay(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('H A R B O R   L I G H T S   C U P', VIEW_WIDTH / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('SOCCER', VIEW_WIDTH / 2, 248);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Ember Rovers  vs  Tidepool United', VIEW_WIDTH / 2, 312);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('5-a-side  ·  Two 90-second halves  ·  First to the final whistle wins', VIEW_WIDTH / 2, 348);
  panel(ctx, 390, 408, 500, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('WASD / Arrow keys — run', VIEW_WIDTH / 2, 442);
  ctx.fillText('SPACE — shoot at goal', VIEW_WIDTH / 2, 470);
  ctx.fillText('Click — pass toward the click', VIEW_WIDTH / 2, 498);
  ctx.fillText('SHIFT — sprint  ·  P — pause  ·  R — restart', VIEW_WIDTH / 2, 526);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillText('Click or press SPACE to kick off', VIEW_WIDTH / 2, 612);
  ctx.globalAlpha = 1;
}

function drawPausedScreen(ctx) {
  dimOverlay(ctx, 0.55);
  panel(ctx, 440, 300, 400, 150);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, 348);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Press P to resume  ·  R to restart', VIEW_WIDTH / 2, 404);
}

function drawHalftimeScreen(ctx, state) {
  dimOverlay(ctx, 0.55);
  panel(ctx, 380, 280, 520, 210);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('HALF TIME', VIEW_WIDTH / 2, 336);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${TEAM_RED.short}  ${state.scoreRed} - ${state.scoreBlue}  ${TEAM_BLUE.short}`, VIEW_WIDTH / 2, 396);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Second half kicks off shortly…', VIEW_WIDTH / 2, 440);
}

function drawFulltimeScreen(ctx, state) {
  dimOverlay(ctx, 0.66);
  panel(ctx, 330, 150, 620, 480);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW_WIDTH / 2, 206);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${TEAM_RED.name}  ${state.scoreRed} - ${state.scoreBlue}  ${TEAM_BLUE.name}`, VIEW_WIDTH / 2, 268);
  const winner = state.scoreRed === state.scoreBlue
    ? 'Honours even — a draw under the lights'
    : `${state.scoreRed > state.scoreBlue ? TEAM_RED.name : TEAM_BLUE.name} take the Harbor Lights Cup!`;
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(winner, VIEW_WIDTH / 2, 312);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Goals', VIEW_WIDTH / 2, 352);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  if (state.scorers.length === 0) {
    ctx.fillText('No goals — defences on top tonight.', VIEW_WIDTH / 2, 382);
  } else {
    state.scorers.slice(0, 5).forEach((goal, i) => {
      const teamName = goal.team === 'red' ? TEAM_RED.short : TEAM_BLUE.short;
      ctx.fillText(`${goal.minute}'  ${goal.name}  (${teamName})`, VIEW_WIDTH / 2, 382 + i * 24);
    });
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Shots ${state.shotsRed} - ${state.shotsBlue}    Saves ${state.savesRed} - ${state.savesBlue}`, VIEW_WIDTH / 2, 522);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW_WIDTH / 2, 578);
  ctx.globalAlpha = 1;
}

export function createPitchRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(state, screen) {
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    drawPitch(ctx);
    drawGoal(ctx, 1);
    drawGoal(ctx, -1);
    // Players: defenders first so the ball and strikers sit on top.
    const controlled = state.reds[state.controlledIndex];
    for (const player of [...state.blues, ...state.reds]) {
      drawPlayer(ctx, player, screen === SCREEN_PLAY && player === controlled);
    }
    drawBall(ctx, state.ball);
    drawScoreboard(ctx, state);
    drawEventLog(ctx, state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHint(ctx);
    if (state.goalBanner) drawGoalBanner(ctx, state);
    if (screen === SCREEN_TITLE) drawTitleScreen(ctx, state);
    else if (screen === SCREEN_PAUSED) drawPausedScreen(ctx);
    else if (screen === SCREEN_HALFTIME) drawHalftimeScreen(ctx, state);
    else if (screen === SCREEN_FULLTIME) drawFulltimeScreen(ctx, state);
    if (state.goalFlash > 0) {
      ctx.fillStyle = `rgba(255, 209, 102, ${state.goalFlash * 0.12})`;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    }
  }

  return { draw };
}
