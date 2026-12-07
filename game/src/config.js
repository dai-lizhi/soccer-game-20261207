// Harbor Lights Soccer — shared constants: pitch geometry, teams, match rules.
// All sizes are in the game's logical canvas pixels (1280 x 800).

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// The pitch sits below the scoreboard strip.
export const PITCH = {
  left: 70,
  top: 104,
  right: 1210,
  bottom: 736,
};
export const PITCH_WIDTH = PITCH.right - PITCH.left;
export const PITCH_HEIGHT = PITCH.bottom - PITCH.top;
export const PITCH_CENTRE_X = (PITCH.left + PITCH.right) / 2;
export const PITCH_CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

export const GOAL_MOUTH = 150; // height of the goal opening, centred on the pitch
export const GOAL_DEPTH = 26; // how far the net sticks out past the goal line
export const GOAL_POST = 5;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;

export const STEP = 1 / 60;

// A match is two halves of 90 seconds.
export const HALF_SECONDS = 90;
export const MATCH_SECONDS = HALF_SECONDS * 2;
export const GOAL_FREEZE_SECONDS = 2.4; // celebration banner after a goal
export const HALFTIME_SECONDS = 3.0;

export const TEAM_RED = {
  key: 'red',
  name: 'Ember Rovers',
  short: 'EMBER',
  shirt: '#e5484d',
  shirtDark: '#a92c31',
  trim: '#ffd166',
  attacksRight: true,
};

export const TEAM_BLUE = {
  key: 'blue',
  name: 'Tidepool United',
  short: 'TIDEPOOL',
  shirt: '#2f7fe0',
  shirtDark: '#1c4f96',
  trim: '#9fd8ff',
  attacksRight: false,
};

// Squad order: goalkeeper, two defenders, midfielder, striker.
export const SQUAD_RED = [
  { name: 'Bram', number: 1, role: 'GK' },
  { name: 'Rowan', number: 2, role: 'DF' },
  { name: 'Ash', number: 3, role: 'DF' },
  { name: 'Finn', number: 4, role: 'MF' },
  { name: 'Kai', number: 5, role: 'FW' },
];

export const SQUAD_BLUE = [
  { name: 'Wren', number: 1, role: 'GK' },
  { name: 'Reef', number: 2, role: 'DF' },
  { name: 'Marina', number: 3, role: 'DF' },
  { name: 'Coral', number: 4, role: 'MF' },
  { name: 'Dune', number: 5, role: 'FW' },
];

export const BEST_KEY = 'harbor-lights-soccer-best';
