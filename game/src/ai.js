// Derby Senja — team AI: pressing, marking, shape, goalkeeping.
// Every outfield player who is not human-controlled is steered by this file.
// The human team gets the same brain for its other four players.

import { GOAL, PITCH, PLAYER } from './config.js';
import { clamp, dist } from './random.js';
import { nearestToBall, passBall, shootBall } from './world.js';

function moveToward(p, tx, ty, sprint, dead = 6) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < dead) return { x: 0, y: 0, sprint: false };
  return { x: dx / d, y: dy / d, sprint };
}

function goalkeeperAI(world, p) {
  const b = world.ball;
  const ownX = world.ownGoalX(p.team);
  const cy = PITCH.y + PITCH.height / 2;
  // With the ball, distribute it upfield after a beat.
  if (b.owner === p) {
    if (p.kickCooldown <= 0) {
      passBall(world, p);
      p.kickCooldown = 1;
    }
    return { x: 0, y: 0, sprint: false };
  }
  // Stand a step off the line, tracking the ball's height across the pitch.
  const gx = ownX + (ownX < PITCH.x + PITCH.width / 2 ? 16 : -16);
  const gy = cy + clamp((b.y - cy) * 0.3, -GOAL.height / 2 + 8, GOAL.height / 2 - 8);
  // A shot flying toward our goal: predict where it crosses the line and
  // dive there. A slow ball is trapped on contact; a fast one is parried.
  const towardGoal = ownX < PITCH.x + PITCH.width / 2 ? b.vx < -80 : b.vx > 80;
  const ballDist = Math.abs(b.x - ownX);
  if (towardGoal && ballDist < 200 && b.z < 30) {
    const timeToLine = ballDist / Math.abs(b.vx);
    const crossY = b.y + b.vy * timeToLine + (world.rng() - 0.5) * 80;
    return moveToward(p, gx, clamp(crossY, cy - GOAL.height / 2 + 6, cy + GOAL.height / 2 - 6), true, 3);
  }
  const d = dist(p.x, p.y, b.x, b.y);
  if (!b.owner && d < 110 && Math.abs(b.x - ownX) < 150) {
    return moveToward(p, b.x, b.y, true, 4);
  }
  return moveToward(p, gx, gy, false, 3);
}

function outfieldAI(world, p) {
  const b = world.ball;
  const dir = world.attackDirection(p.team);
  const myGoalX = world.ownGoalX(p.team);
  const theirGoalX = world.goalLineX(p.team);
  const hasBall = b.owner === p;
  const teamHasBall = b.owner && b.owner.team === p.team;

  // --- with the ball: dribble upfield, pass when pressed, shoot in range.
  if (hasBall) {
    const goalDist = Math.abs(theirGoalX - b.x);
    if (goalDist < 280 && p.kickCooldown <= 0) {
      shootBall(world, p);
      p.kickCooldown = 0.5;
      return { x: 0, y: 0, sprint: false };
    }
    const nearestOpp = nearestOpponent(world, p);
    // In the final third, dribble at goal unless a defender is right on top.
    const pressDist = goalDist < 420 ? 22 : 34;
    if (nearestOpp && dist(p.x, p.y, nearestOpp.x, nearestOpp.y) < pressDist && p.kickCooldown <= 0) {
      passBall(world, p);
      p.kickCooldown = 0.5;
      return { x: 0, y: 0, sprint: false };
    }
    // Dribble toward goal, steering away from the nearest opponent.
    let tx = theirGoalX - dir * 60;
    let ty = PITCH.y + PITCH.height / 2 + (p.slot % 2 === 0 ? -40 : 40);
    if (nearestOpp) {
      const away = Math.atan2(p.y - nearestOpp.y, p.x - nearestOpp.x);
      tx = p.x + Math.cos(away) * 60 + dir * 40;
      ty = p.y + Math.sin(away) * 60;
    }
    return moveToward(p, tx, clamp(ty, PITCH.y + 30, PITCH.y + PITCH.height - 30), true, 8);
  }

  // --- our team has the ball: support the carrier, keep the shape.
  if (teamHasBall) {
    const carrier = b.owner;
    const home = homePosition(world, p, b);
    // The forward makes a run behind the defence; others hold shape.
    if (p.role === 'FW') {
      const runX = carrier.x + dir * 170;
      const runY = PITCH.y + PITCH.height / 2 + (p.slot % 2 === 0 ? -70 : 70);
      return moveToward(p, clamp(runX, PITCH.x + 40, PITCH.x + PITCH.width - 40), runY, true, 10);
    }
    return moveToward(p, home.x, home.y, false, 12);
  }

  // --- defending: nearest outfield player presses, others mark and cover.
  const chaser = nearestToBall(world, p.team);
  if (chaser === p) {
    // Press the carrier, or chase a loose ball.
    const sprint = dist(p.x, p.y, b.x, b.y) > 60;
    return moveToward(p, b.x, b.y, sprint, 6);
  }
  // Mark the nearest opponent, staying goal-side of him.
  const opp = nearestOpponent(world, p);
  if (opp) {
    const mx = opp.x + (myGoalX - opp.x) * 0.12;
    const my = opp.y + (PITCH.y + PITCH.height / 2 - opp.y) * 0.08;
    return moveToward(p, clamp(mx, PITCH.x + 20, PITCH.x + PITCH.width - 20), my, false, 10);
  }
  const home = homePosition(world, p, b);
  return moveToward(p, home.x, home.y, false, 12);
}

function nearestOpponent(world, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

// The formation slot, pulled toward the ball so the team keeps its shape
// while still closing the ball down when defending.
function homePosition(world, p, b) {
  const hx = p.homeX + (b.x - p.homeX) * 0.22;
  const hy = p.homeY + (b.y - p.homeY) * 0.25;
  return {
    x: clamp(hx, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius),
    y: clamp(hy, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius),
  };
}

export function aiMove(world, p) {
  if (p.role === 'GK') return goalkeeperAI(world, p);
  return outfieldAI(world, p);
}
