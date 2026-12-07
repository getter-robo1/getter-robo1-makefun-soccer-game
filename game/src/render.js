// Derby Senja — all drawing: stands, pitch, players, ball, scoreboard, screens.
// The canvas is 1280x480, the same ratio as the screenshots.

import { BALL, CROWD_DOT_GAP, CROWD_ROWS, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clamp, makeRng } from './random.js';
import { SCREEN_FULL, SCREEN_GOAL, SCREEN_HALF, SCREEN_PLAY, SCREEN_TITLE, clockText } from './world.js';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#a78bfa', '#f8fafc', '#fb923c'];
const crowdDots = [];
{
  const rng = makeRng(77);
  for (let row = 0; row < CROWD_ROWS; row += 1) {
    for (let x = 8; x < VIEW.width - 8; x += CROWD_DOT_GAP) {
      crowdDots.push({
        x: x + (rng() - 0.5) * 5,
        y: 14 + row * 15 + (rng() - 0.5) * 4,
        color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
        phase: rng() * Math.PI * 2,
        speed: 3 + rng() * 3,
      });
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world, t) {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, VIEW.width, 56);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 50, VIEW.width, 6);
  const excite = world.crowdExcite;
  for (const dot of crowdDots) {
    const jump = excite > 0 ? Math.abs(Math.sin(t * dot.speed + dot.phase)) * 9 * excite : Math.sin(t * 1.2 + dot.phase) * 0.8;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floodlight glow at the corners.
  ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
  ctx.beginPath();
  ctx.arc(24, 10, 7, 0, Math.PI * 2);
  ctx.arc(VIEW.width - 24, 10, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawPitch(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  ctx.fillStyle = '#15803d';
  ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
  // Mowing stripes.
  for (let i = 0; i < 10; i += 1) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + (i * w) / 10, y, w / 10, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, y + 62, 150, h - 124);
    ctx.strokeRect(side === 0 ? x : x + w - 62, y + 118, 62, h - 236);
    ctx.beginPath();
    ctx.arc(bx, y + h / 2, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(bx, y, 12, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, y + h, 12, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
    void dir;
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.height / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x - GOAL.width : PITCH.x + PITCH.width;
    const gy = cy - GOAL.height / 2;
    // Net.
    ctx.fillStyle = 'rgba(226,232,240,0.28)';
    ctx.fillRect(gx, gy, GOAL.width, GOAL.height);
    ctx.strokeStyle = 'rgba(226,232,240,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GOAL.width) / 5, gy);
      ctx.lineTo(gx + (i * GOAL.width) / 5, gy + GOAL.height);
      ctx.stroke();
    }
    for (let i = 1; i < 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (i * GOAL.height) / 8);
      ctx.lineTo(gx + GOAL.width, gy + (i * GOAL.height) / 8);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    const postX = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    ctx.beginPath();
    ctx.moveTo(postX, gy);
    ctx.lineTo(postX, gy + GOAL.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(postX, gy);
    ctx.lineTo(gx + (side === 0 ? 0 : GOAL.width), gy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(postX, gy + GOAL.height);
    ctx.lineTo(gx + (side === 0 ? 0 : GOAL.width), gy + GOAL.height);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, world, t) {
  const team = TEAMS[p.team];
  const isControlled = world.controlled === p;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.radius * 0.85, PLAYER.radius * 0.9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt circle with a darker ring, shorts arc, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 7, 7, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 2);
  // Stamina ring under the controlled player, plus a marker.
  if (isControlled) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 6, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(t * 5) * 3;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 14 + bob);
    ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 22 + bob);
    ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 22 + bob);
    ctx.closePath();
    ctx.fill();
    // Stamina bar.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, p.x - 18, p.y + PLAYER.radius + 6, 36, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = p.stamina < 25 ? '#ef4444' : '#4ade80';
    roundRect(ctx, p.x - 18, p.y + PLAYER.radius + 6, 36 * (p.stamina / 100), 5, 2.5);
    ctx.fill();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const scale = 1 + b.z / 220;
  // Shadow shrinks as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + BALL.radius, BALL.radius * (1.1 - Math.min(0.5, b.z / 400)), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(b.x, by, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x - 4 * scale, by - 3 * scale, 1.4, 0, Math.PI * 2);
  ctx.arc(b.x + 4 * scale, by - 2 * scale, 1.4, 0, Math.PI * 2);
  ctx.arc(b.x, by + 4.5 * scale, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const cx = VIEW.width / 2;
  const w = 340;
  const h = 44;
  const x = cx - w / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  // Team chips.
  ctx.fillStyle = TEAMS.home.shirt;
  roundRect(ctx, x + 10, y + 10, 62, 24, 6);
  ctx.fill();
  ctx.fillStyle = TEAMS.away.shirt;
  roundRect(ctx, x + w - 72, y + 10, 62, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SEN', x + 41, y + 23);
  ctx.fillText('BUL', x + w - 41, y + 23);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${world.score.home}  -  ${world.score.away}`, cx, y + 22);
  // Clock + half, right of the board.
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  roundRect(ctx, x + w + 8, y, 118, h, 10);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(clockText(world), x + w + 67, y + 16);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 12px sans-serif';
  const halfLabel = world.phase === 'full' ? 'FULL-TIME' : world.half === 1 ? '1st HALF' : '2nd HALF';
  ctx.fillText(halfLabel, x + w + 67, y + 34);
}

function drawHud(ctx, world) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, VIEW.height - 34, VIEW.width, 34);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / Panah: gerak   •   Spasi / X: umpan   •   C: tembak   •   Shift: sprint (stamina)   •   M: suara   •   Klik: mulai / ulang', 14, VIEW.height - 17);
  const shots = `${world.stats.shots.home} tembakan · ${world.stats.passes.home} umpan`;
  ctx.textAlign = 'right';
  ctx.fillText(shots, VIEW.width - 14, VIEW.height - 17);
}

function banner(ctx, title, sub, color) {
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(0, 150, VIEW.width, 150);
  ctx.fillStyle = color;
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, VIEW.width / 2, 205);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '20px sans-serif';
  ctx.fillText(sub, VIEW.width / 2, 258);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DERBY SENJA', VIEW.width / 2, 168);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '22px sans-serif';
  ctx.fillText('Senja FC vs Bulan FC  •  5 lawan 5  •  90 menit dalam 90 detik', VIEW.width / 2, 222);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px sans-serif';
  ctx.fillText('Bangun serangan, umpan ke depan, tembak saat celah terbuka. Sprint menguras stamina —', VIEW.width / 2, 256);
  ctx.fillText('jalan sebentar untuk memulihkannya. Gol pertama yang paling keras disoraki penonton.', VIEW.width / 2, 280);
  // Start button.
  const bw = 260;
  const bh = 52;
  const bx = VIEW.width / 2 - bw / 2;
  const by = 312;
  const hover = world.mouse && world.mouse.x >= bx && world.mouse.x <= bx + bw && world.mouse.y >= by && world.mouse.y <= by + bh;
  ctx.fillStyle = hover ? '#ea580c' : '#f97316';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('▶  MULAI PERTANDINGAN', VIEW.width / 2, by + 27);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.fillText('atau tekan Enter', VIEW.width / 2, by + 78);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(2,6,23,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const winner =
    world.score.home > world.score.away
      ? 'SENJA FC MENANG!'
      : world.score.away > world.score.home
        ? 'BULAN FC MENANG!'
        : 'HASIL IMBANG!';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL-TIME', VIEW.width / 2, 140);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`Senja FC  ${world.score.home}  -  ${world.score.away}  Bulan FC`, VIEW.width / 2, 205);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(winner, VIEW.width / 2, 258);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px sans-serif';
  const goals = world.stats.goals.map((g) => `${TEAMS[g.team].short} ${g.minute}'`).join('   •   ') || 'Tanpa gol — pertahanan terlalu rapat.';
  ctx.fillText(`Gol: ${goals}`, VIEW.width / 2, 296);
  ctx.fillText(`Tembakan Senja ${world.stats.shots.home} · Bulan ${world.stats.shots.away}   •   Umpan Senja ${world.stats.passes.home} · Bulan ${world.stats.passes.away}`, VIEW.width / 2, 322);
  const bw = 240;
  const bh = 50;
  const bx = VIEW.width / 2 - bw / 2;
  const by = 348;
  const hover = world.mouse && world.mouse.x >= bx && world.mouse.x <= bx + bw && world.mouse.y >= by && world.mouse.y <= by + bh;
  ctx.fillStyle = hover ? '#ea580c' : '#f97316';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('↻  MAIN LAGI', VIEW.width / 2, by + 26);
}

export function render(ctx, world, t) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, world, t);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players sorted by y so nearer ones draw on top; ball between.
  const players = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, world, t);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  drawHud(ctx, world);

  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_GOAL) {
    const team = TEAMS[world.goalScorer || 'home'];
    banner(ctx, 'GOOOL!', `${team.name} mencetak gol — ${world.score.home} - ${world.score.away}  •  penonton bersorak!`, team.shirt);
  } else if (world.screen === SCREEN_HALF) {
    banner(ctx, 'HALF-TIME', `Senja FC ${world.score.home} - ${world.score.away} Bulan FC  •  babak kedua segera dimulai`, '#e2e8f0');
  } else if (world.screen === SCREEN_FULL) {
    drawFullTime(ctx, world);
  }
  void SCREEN_PLAY;
  void MATCH_SECONDS;
  void clamp;
}
