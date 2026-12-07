// Derby Senja — the match world: players, ball physics, goals, clock.
// One fixed-step update; the renderer only reads this state.

import { BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAMS, TIMING } from './config.js';
import { clamp, dist, makeRng, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_HALF = 'half';
export const SCREEN_FULL = 'full';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_HALFTIME = 4;
export const EVENT_KICK = 8;

function makePlayer(team, slot, index, rng) {
  const def = FORMATION[slot];
  return {
    team,
    slot,
    role: def.role,
    index,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    homeX: 0,
    homeY: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    kickCooldown: 0,
    skin: TEAMS[team].skin[Math.floor(rng() * TEAMS[team].skin.length)],
    number: team === 'home' ? [7, 4, 5, 8, 9][slot] : [1, 2, 3, 6, 10][slot],
  };
}

function placeTeam(players, team, attackingRight, kickoffSide) {
  for (const p of players) {
    const def = FORMATION[p.slot];
    const fx = attackingRight ? def.x : 1 - def.x;
    p.x = PITCH.x + fx * PITCH.width;
    p.y = PITCH.y + def.y * PITCH.height;
    p.homeX = p.x;
    p.homeY = p.y;
    p.vx = 0;
    p.vy = 0;
    // At kickoff the forward of the kicking-off team stands beside the ball.
    if (p.role === 'FW' && kickoffSide === team) {
      p.x = PITCH.x + PITCH.width / 2 + (attackingRight ? -26 : 26);
      p.y = PITCH.y + PITCH.height / 2 - 6;
    }
  }
}

export function createWorld(seed = 20261208) {
  const rng = makeRng(seed);
  const players = [];
  for (let i = 0; i < 5; i += 1) players.push(makePlayer('home', i, i, rng));
  for (let i = 0; i < 5; i += 1) players.push(makePlayer('away', i, 5 + i, rng));

  const world = {
    rng,
    players,
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null, ownerSince: 0 },
    score: { home: 0, away: 0 },
    clock: 0,
    screen: SCREEN_TITLE,
    phase: 'title',
    goalFlash: 0,
    goalScorer: null,
    phaseTimer: 0,
    kickoffTeam: 'home',
    homeAttacksRight: true,
    half: 1,
    crowdExcite: 0,
    lastEventText: '',
    stats: { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 }, goals: [] },
    seed,
  };

  world.reset = function reset() {
    world.score.home = 0;
    world.score.away = 0;
    world.clock = 0;
    world.half = 1;
    world.screen = SCREEN_TITLE;
    world.phase = 'title';
    world.goalFlash = 0;
    world.goalScorer = null;
    world.phaseTimer = 0;
    world.kickoffTeam = 'home';
    world.homeAttacksRight = true;
    world.crowdExcite = 0;
    world.lastEventText = '';
    world.stats = { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 }, goals: [] };
    world.setupKickoff('home');
  };

  world.setupKickoff = function setupKickoff(team) {
    world.kickoffTeam = team;
    placeTeam(world.players.filter((p) => p.team === 'home'), 'home', world.homeAttacksRight, team);
    placeTeam(world.players.filter((p) => p.team === 'away'), 'away', !world.homeAttacksRight, team);
    world.ball.x = PITCH.x + PITCH.width / 2;
    world.ball.y = PITCH.y + PITCH.height / 2;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.z = 0;
    world.ball.vz = 0;
    world.ball.owner = null;
    world.ball.lastTouch = null;
  };

  world.startMatch = function startMatch() {
    world.reset();
    world.screen = SCREEN_PLAY;
    world.phase = 'play';
    world.phaseTimer = TIMING.kickoffPause;
  };

  world.attackDirection = function attackDirection(team) {
    return team === 'home' ? (world.homeAttacksRight ? 1 : -1) : world.homeAttacksRight ? -1 : 1;
  };

  world.goalLineX = function goalLineX(team) {
    // The x of the goal the team attacks.
    return world.attackDirection(team) > 0 ? PITCH.x + PITCH.width : PITCH.x;
  };

  world.ownGoalX = function ownGoalX(team) {
    return world.attackDirection(team) > 0 ? PITCH.x : PITCH.x + PITCH.width;
  };

  return world;
}

// --- ball + player physics -------------------------------------------------

function ballInGoalMouth(ball, goalX) {
  const cy = PITCH.y + PITCH.height / 2;
  return Math.abs(ball.y - cy) < GOAL.height / 2 - 2;
}

function stepBall(world, dt) {
  const b = world.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.vx *= Math.pow(BALL.friction, dt * 60);
  b.vy *= Math.pow(BALL.friction, dt * 60);
  if (Math.abs(b.vx) < BALL.stopSpeed) b.vx = 0;
  if (Math.abs(b.vy) < BALL.stopSpeed) b.vy = 0;
  // A carried ball can never cross the goal line: you have to shoot to score.
  if (b.owner) {
    b.x = clamp(b.x, PITCH.x + BALL.radius, PITCH.x + PITCH.width - BALL.radius);
    b.y = clamp(b.y, PITCH.y + BALL.radius, PITCH.y + PITCH.height - BALL.radius);
    return null;
  }
  // Loft: z rises with vz, gravity pulls it back; landing makes a soft bounce.
  if (b.z > 0 || b.vz !== 0) {
    b.z += b.vz * dt;
    b.vz -= BALL.gravity * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
    }
  }
  // Pitch bounds: bounce off the touchlines, but let the ball cross the goal
  // line inside the goal mouth (a goal) or behind the goal (goal kick reset).
  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.height - BALL.radius;
  if (b.y < top) {
    b.y = top;
    b.vy = Math.abs(b.vy) * 0.55;
  }
  if (b.y > bottom) {
    b.y = bottom;
    b.vy = -Math.abs(b.vy) * 0.55;
  }
  const left = PITCH.x + BALL.radius;
  const right = PITCH.x + PITCH.width - BALL.radius;
  if (b.x < left) {
    if (ballInGoalMouth(b, left) && b.z < 26) return 'goal-away';
    b.x = left;
    b.vx = Math.abs(b.vx) * 0.55;
  }
  if (b.x > right) {
    if (ballInGoalMouth(b, right) && b.z < 26) return 'goal-home';
    b.x = right;
    b.vx = -Math.abs(b.vx) * 0.55;
  }
  return null;
}

function stepPlayer(world, p, dt, moveX, moveY, sprint) {
  const tired = p.stamina < PLAYER.tiredAt;
  const wantSprint = sprint && !tired && (moveX !== 0 || moveY !== 0);
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  p.sprinting = wantSprint;
  p.vx += moveX * PLAYER.accel * dt;
  p.vy += moveY * PLAYER.accel * dt;
  const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  if (sp > speed) {
    p.vx = (p.vx / sp) * speed;
    p.vy = (p.vy / sp) * speed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.pow(PLAYER.friction, dt * 60);
  p.vy *= Math.pow(PLAYER.friction, dt * 60);
  p.x = clamp(p.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
  p.y = clamp(p.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
}

// The controlled player traps a slow ball at his feet; a fast ball bounces off.
function ballPlayerContact(world, p) {
  const b = world.ball;
  if (b.z > 20) return;
  const d = dist(p.x, p.y, b.x, b.y);
  if (d > PLAYER.radius + BALL.radius + 2) return;
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  if (b.owner && b.owner !== p) {
    // A tackle needs a moment: the carrier keeps the ball for a short grace
    // after receiving it, so a defender glued to his back cannot steal it
    // every frame. After the grace, a touch wins the ball.
    if (world.clock - b.ownerSince < 0.4) return;
  }
  if (speed > 380) {
    // Deflection: a real shot glances off the player. A dribbled ball is
    // slow enough to trap or tackle instead.
    const nx = (b.x - p.x) / (d || 1);
    const ny = (b.y - p.y) / (d || 1);
    b.vx = nx * speed * 0.5 + p.vx * 0.4;
    b.vy = ny * speed * 0.5 + p.vy * 0.4;
    b.owner = null;
    return;
  }
  b.owner = p;
  b.ownerSince = world.clock;
  b.lastTouch = p;
}

function carryBall(world, p, dt) {
  const b = world.ball;
  const dx = p.x + p.vx * 0.08;
  const dy = p.y + p.vy * 0.08;
  b.x += (dx - b.x) * Math.min(1, dt * 18);
  b.y += (dy - b.y) * Math.min(1, dt * 18);
  b.vx = p.vx;
  b.vy = p.vy;
}

// --- actions ----------------------------------------------------------------

export function passBall(world, from) {
  const b = world.ball;
  if (b.owner !== from) return false;
  const mates = world.players.filter((p) => p.team === from.team && p !== from && p.role !== 'GK');
  if (mates.length === 0) return false;
  const dir = world.attackDirection(from.team);
  // Prefer a mate ahead of the ball, otherwise the nearest one.
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const ahead = (m.x - b.x) * dir;
    const d = dist(b.x, b.y, m.x, m.y);
    const score = ahead * 2.0 - d * 0.5 + (m.role === 'FW' ? 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  const dx = best.x - b.x;
  const dy = best.y - b.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  const power = clamp(PLAYER.passPower + d * 0.55, 260, 560);
  b.vx = (dx / d) * power;
  b.vy = (dy / d) * power;
  b.vz = 0;
  b.owner = null;
  b.lastTouch = from;
  world.stats.passes[from.team] += 1;
  return true;
}

export function shootBall(world, from) {
  const b = world.ball;
  if (b.owner !== from) return false;
  const goalX = world.goalLineX(from.team);
  const cy = PITCH.y + PITCH.height / 2;
  // Aim inside the mouth but with real error: long shots often miss wide.
  const goalDist = Math.abs(goalX - b.x);
  const missChance = goalDist > 220 ? 0.45 : 0.2;
  const miss = world.rng() < missChance;
  const aimY = miss
    ? cy + (world.rng() < 0.5 ? -1 : 1) * (GOAL.height / 2 + range(world.rng, 6, 26))
    : cy + range(world.rng, -GOAL.height / 2 + 8, GOAL.height / 2 - 8);
  const dx = goalX - b.x;
  const dy = aimY - b.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  const power = PLAYER.shootPower + range(world.rng, -40, 60);
  b.vx = (dx / d) * power;
  b.vy = (dy / d) * power;
  b.vz = range(world.rng, 90, 190);
  b.owner = null;
  b.lastTouch = from;
  world.stats.shots[from.team] += 1;
  return true;
}

export function nearestToBall(world, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// --- the fixed step ----------------------------------------------------------

export function stepWorld(world, dt, control) {
  let events = EVENT_NONE;
  if (world.phase === 'goal') {
    world.phaseTimer -= dt;
    world.goalFlash = Math.max(0, world.goalFlash - dt);
    world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.25);
    // Players jog back to their spots during the celebration.
    for (const p of world.players) {
      const dx = p.homeX - p.x;
      const dy = p.homeY - p.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 4) {
        p.x += (dx / d) * 40 * dt;
        p.y += (dy / d) * 40 * dt;
      }
    }
    if (world.phaseTimer <= 0) {
      world.setupKickoff(world.kickoffTeam === 'home' ? 'away' : 'home');
      world.phase = 'play';
      world.screen = SCREEN_PLAY;
      world.phaseTimer = TIMING.kickoffPause;
    }
    return events;
  }
  if (world.phase === 'half') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      world.homeAttacksRight = !world.homeAttacksRight;
      world.half = 2;
      world.setupKickoff('away');
      world.phase = 'play';
      world.screen = SCREEN_PLAY;
      world.phaseTimer = TIMING.kickoffPause;
    }
    return events;
  }
  if (world.phase !== 'play') return events;
  if (world.phaseTimer > 0) {
    world.phaseTimer -= dt;
    return events;
  }

  world.clock += dt;
  world.goalFlash = Math.max(0, world.goalFlash - dt);
  world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.12);

  // Human control: the nearest outfield player to the ball.
  const controlled = control && control.enabled ? nearestToBall(world, 'home') : null;
  for (const p of world.players) {
    let mx = 0;
    let my = 0;
    let sprint = false;
    if (controlled === p && control) {
      mx = control.axis.x;
      my = control.axis.y;
      sprint = control.sprint;
      if (control.passPressed) {
        if (passBall(world, p)) events |= EVENT_KICK;
      }
      if (control.shootPressed) {
        if (shootBall(world, p)) events |= EVENT_KICK;
      }
    } else if (control && control.ai) {
      const move = control.ai(world, p, dt);
      mx = move.x;
      my = move.y;
      sprint = move.sprint;
    }
    stepPlayer(world, p, dt, mx, my, sprint);
  }

  for (const p of world.players) ballPlayerContact(world, p);
  if (world.ball.owner) carryBall(world, world.ball.owner, dt);
  const goal = stepBall(world, dt);
  if (goal) {
    const scorerTeam = goal === 'goal-home' ? 'home' : 'away';
    world.score[scorerTeam] += 1;
    world.goalScorer = scorerTeam;
    world.goalFlash = TIMING.goalCelebrate;
    world.crowdExcite = 1;
    world.phase = 'goal';
    world.screen = SCREEN_GOAL;
    world.phaseTimer = TIMING.goalCelebrate;
    world.kickoffTeam = scorerTeam === 'home' ? 'away' : 'home';
    world.stats.goals.push({ team: scorerTeam, minute: Math.floor(world.clock) + 1 });
    world.lastEventText = `GOOOL! ${TEAMS[scorerTeam].name} ${world.score.home} - ${world.score.away}`;
    events |= EVENT_GOAL;
    return events;
  }

  // Ball ran behind a goal outside the mouth: goal kick, back to midfield.
  const b = world.ball;
  if (b.x <= PITCH.x + 2 || b.x >= PITCH.x + PITCH.width - 2) {
    const defending = b.x <= PITCH.x + 2 ? (world.homeAttacksRight ? 'away' : 'home') : world.homeAttacksRight ? 'home' : 'away';
    const gk = world.players.find((p) => p.team === defending && p.role === 'GK');
    if (gk) {
      b.x = gk.x + world.attackDirection(defending) * 30;
      b.y = gk.y;
      b.vx = 0;
      b.vy = 0;
      b.owner = gk;
      b.ownerSince = world.clock;
    }
  }

  if (world.half === 1 && world.clock >= MATCH_SECONDS / 2) {
    world.phase = 'half';
    world.screen = SCREEN_HALF;
    world.phaseTimer = TIMING.halfTimePause;
    events |= EVENT_HALFTIME;
    return events;
  }
  if (world.clock >= MATCH_SECONDS) {
    world.phase = 'full';
    world.screen = SCREEN_FULL;
    world.phaseTimer = 0;
    events |= EVENT_FULLTIME;
    return events;
  }
  return events;
}

// Match clock as "MM:SS" (90 real seconds shown as 90 match minutes).
export function clockText(world) {
  const total = Math.min(Math.floor(world.clock), MATCH_SECONDS);
  const minutes = Math.floor(total);
  const seconds = Math.floor((world.clock - total) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function scoreText(world) {
  return `${world.score.home} - ${world.score.away}`;
}
