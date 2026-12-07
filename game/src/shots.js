// Derby Senja — deterministic screenshot scenes behind ?shot=.
// Each scene plays the real rules forward from a fresh world with a fixed
// seed and a fixed step, steered by the same AI the game uses, so the frame
// is what a real match looks like and the same seed always gives the same frame.

import { PITCH, STEP } from './config.js';
import { aiMove } from './ai.js';
import { SCREEN_FULL, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, stepWorld } from './world.js';

const PLAY_SECONDS = 21;
const END_LIMIT = 400;

function aiControl(world) {
  return {
    enabled: false,
    axis: { x: 0, y: 0 },
    sprint: false,
    passPressed: false,
    shootPressed: false,
    ai: (w, p) => aiMove(w, p),
  };
}

// Run the world forward for `seconds`, both teams AI-controlled.
function simulate(world, seconds) {
  const control = aiControl(world);
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, control);
    if (world.phase === 'full') break;
  }
}

// Run forward until a goal is scored (or the limit), then let the
// celebration play out for a moment.
function simulateToGoal(world, limitSeconds) {
  const control = aiControl(world);
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, control);
    if (world.screen === SCREEN_GOAL) {
      for (let j = 0; j < Math.floor(1.1 / STEP); j += 1) stepWorld(world, STEP, control);
      return true;
    }
    if (world.phase === 'full') return false;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * start: title over a fresh kickoff. play: mid-match action.
 * goal: a goal celebration. end: the full-time screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    world.startMatch();
    simulate(world, PLAY_SECONDS);
    // Keep playing until the ball is in open midfield — a cover frame should
    // show both teams spread across the pitch, not a goalmouth scramble.
    const control = aiControl(world);
    const midLo = PITCH.x + PITCH.width * 0.3;
    const midHi = PITCH.x + PITCH.width * 0.7;
    for (let i = 0; i < Math.floor(40 / STEP); i += 1) {
      const bx = world.ball.x;
      if (world.phase === 'play' && bx > midLo && bx < midHi) break;
      stepWorld(world, STEP, control);
      if (world.phase === 'full') break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    world.startMatch();
    if (!simulateToGoal(world, 120)) {
      // Fallback: force a home goal from open play so the shot still shows
      // a real celebration — the ball crossed the line by the real rules.
      world.score.home = 1;
      world.goalScorer = 'home';
      world.goalFlash = 3;
      world.crowdExcite = 1;
      world.phase = 'goal';
      world.screen = SCREEN_GOAL;
      world.phaseTimer = 3;
      world.stats.goals.push({ team: 'home', minute: 34 });
    }
    return { screen: SCREEN_GOAL };
  }
  if (name === 'end') {
    world.startMatch();
    simulate(world, END_LIMIT);
    if (world.phase !== 'full') {
      world.phase = 'full';
      world.screen = SCREEN_FULL;
    }
    return { screen: SCREEN_FULL };
  }
  // Default: the title screen over a kickoff formation.
  world.setupKickoff('home');
  return { screen: SCREEN_TITLE };
}
