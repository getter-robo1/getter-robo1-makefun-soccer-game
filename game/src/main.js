// Derby Senja — entry point: game loop, screens, sound triggers.
// Loads the world, wires input + AI, steps at a fixed 60 Hz and draws.

import { STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { aiMove } from './ai.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { EVENT_FULLTIME, EVENT_GOAL, EVENT_HALFTIME, EVENT_KICK, createWorld, nearestToBall, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '20261208') || 20261208;

const world = createWorld(seed);
// Small debug hook for automated playtests (read-only state view).
window.__derby = { world, get screen() { return world.screen; }, get score() { return { ...world.score }; }, get clock() { return world.clock; } };
const input = createInput(canvas);
const audio = createAudio();
world.mouse = input.mouse;

let accumulator = 0;
let lastTime = performance.now();
let elapsed = 0;

if (shot) {
  stageShot(shot, world);
  world.screen = shot === 'play' ? 'play' : shot === 'goal' ? 'goal' : shot === 'end' ? 'full' : 'title';
  render(ctx, world, 1.5);
} else {
  world.reset();
  requestAnimationFrame(frame);
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;
  accumulator += dt;

  // Screen transitions from clicks / Enter.
  if (world.screen === 'title' && input.startPressed) {
    audio.unlock();
    audio.whistle(1);
    world.startMatch();
  } else if (world.screen === 'full' && input.startPressed) {
    audio.unlock();
    audio.whistle(1);
    world.startMatch();
  }
  if (input.mutePressed) audio.toggleMute();

  const controlled = world.phase === 'play' ? nearestToBall(world, 'home') : null;
  world.controlled = controlled;
  const axis = input.axis();
  const control = {
    enabled: world.phase === 'play',
    axis,
    sprint: input.sprint,
    passPressed: input.passPressed,
    shootPressed: input.shootPressed,
    ai: (w, p) => (controlled === p ? { x: 0, y: 0, sprint: false } : aiMove(w, p)),
  };

  while (accumulator >= STEP) {
    const events = stepWorld(world, STEP, control);
    if (events & EVENT_KICK) audio.kick(0.8);
    if (events & EVENT_GOAL) {
      audio.goalHorn();
      audio.startCheer();
      setTimeout(() => audio.stopCheer(), 2800);
    }
    if (events & EVENT_HALFTIME) audio.whistle(2);
    if (events & EVENT_FULLTIME) {
      audio.whistle(3);
      audio.stopCheer();
    }
    accumulator -= STEP;
  }

  render(ctx, world, elapsed);
  input.endFrame();
  requestAnimationFrame(frame);
}
