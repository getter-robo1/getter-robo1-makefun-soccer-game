// Derby Senja — configuration: pitch, teams, match rules, tuning.
// All numbers are in canvas pixels (1280x480) unless noted otherwise.

export const VIEW = { width: 1280, height: 480 };

// The pitch sits between the crowd stands (top) and the control bar (bottom).
export const PITCH = {
  x: 48,
  y: 64,
  width: 1184,
  height: 330,
};
export const GOAL = { width: 26, height: 96, depth: 14 };
export const STEP = 1 / 60;

// A full match lasts 90 real seconds and is shown as a 90-minute clock.
export const MATCH_SECONDS = 90;
export const HALF_SECONDS = 45;

export const BALL = {
  radius: 7,
  friction: 0.985,
  stopSpeed: 6,
  maxSpeed: 620,
  // A shot leaves the ground: z is height in pixels, vz its vertical speed.
  gravity: 900,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 170,
  sprintSpeed: 265,
  accel: 1400,
  friction: 0.86,
  kickPower: 430,
  shootPower: 640,
  passPower: 330,
  // Stamina: sprint drains it, walking/jogging refills it.
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 16,
  tiredAt: 25,
};

// Formation slots, as fractions of the pitch (x from own goal, y across).
// 5-a-side: goalkeeper, two defenders, one midfielder, one forward.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.28 },
  { role: 'DF', x: 0.22, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.72, y: 0.5 },
];

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Senja FC',
    short: 'SEN',
    shirt: '#f97316',
    shirtDark: '#c2410c',
    shorts: '#1e293b',
    socks: '#f97316',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#f1c27d'],
  },
  away: {
    key: 'away',
    name: 'Bulan FC',
    short: 'BUL',
    shirt: '#0ea5e9',
    shirtDark: '#0369a1',
    shorts: '#f8fafc',
    socks: '#0ea5e9',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#f1c27d'],
  },
};

export const CROWD_ROWS = 3;
export const CROWD_DOT_GAP = 11;

// Celebration and restart timings, in seconds.
export const TIMING = {
  goalCelebrate: 3.0,
  kickoffPause: 0.9,
  halfTimePause: 2.2,
  whistleLength: 0.7,
};
