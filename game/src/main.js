// Tidebound Atlas — game state and rules: the flooding tide, breath,
// sluice gates, currents, whirlpools, chalk, anchor rope, pearls,
// five charts, grades. Rendering lives in render.js.
import { CHARTS, PLAYER_SPEED, SPRINT_SPEED, BREATH_MAX } from './config.js';
import { generateChart, WALL, GATE } from './maze.js';
import { createInput } from './input.js';
import { drawGame, cellSize, mazeOrigin, cellCenter, formatTime } from './render.js';
import { sfx, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 12);
const shot = params.get('shot');

const state = {
  t: 0, phase: 'title', chartIndex: 0, chart: CHARTS[0], maze: null,
  player: { x: 0, y: 0, faceX: 1, moving: false, wet: false },
  playerCell: { x: 1, y: 1 }, explored: [], chalk: new Set(), anchor: null,
  elapsed: 0, steps: 0, tideLevel: 0, tidePct: 0, breath: BREATH_MAX,
  pearlsGot: 0, mapPct: 0, message: '', messageUntil: 0, particles: [],
  totalTime: 0, totalSteps: 0, totalPearls: 0, lastResult: null,
  reachedExit: false, finalGrade: 'C',
  best: Number(localStorage.getItem('tidebound-best') || 0) || null,
  warned: false, whirlpoolCooldown: 0, stepSoundAt: 0,
};

function startChart(index) {
  state.chartIndex = index;
  state.chart = CHARTS[index];
  state.maze = generateChart(state.chart, seed + index * 101);
  state.explored = Array.from({ length: state.maze.rows }, () => new Array(state.maze.cols).fill(false));
  state.chalk = new Set();
  state.anchor = null;
  state.elapsed = 0; state.steps = 0; state.tideLevel = 0; state.tidePct = 0;
  state.breath = BREATH_MAX; state.pearlsGot = 0; state.mapPct = 0;
  state.message = ''; state.particles = []; state.reachedExit = false;
  state.warned = false; state.whirlpoolCooldown = 0;
  teleportToCell(state.maze.start.x, state.maze.start.y);
  updateExploration();
  refreshStats();
  state.phase = 'playing';
}

function teleportToCell(cx, cy) {
  const c = cellCenter(state, cx, cy);
  state.player.x = c.x; state.player.y = c.y;
  state.playerCell = { x: cx, y: cy };
}

function updateExploration() {
  const { x, y } = state.playerCell;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    if (Math.abs(dx) + Math.abs(dy) > 4) continue;
    const nx = x + dx, ny = y + dy;
    if (state.explored[ny] && state.explored[ny][nx] !== undefined) state.explored[ny][nx] = true;
  }
}

function refreshStats() {
  let seen = 0, total = 0;
  for (let y = 0; y < state.maze.rows; y++) for (let x = 0; x < state.maze.cols; x++) {
    total++;
    if (state.explored[y][x]) seen++;
  }
  state.mapPct = 100 * seen / total;
  const exitDist = state.maze.dist[state.maze.exit.y][state.maze.exit.x];
  state.tidePct = Math.min(1, state.tideLevel / Math.max(1, exitDist));
}

function say(text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = state.t + seconds;
}

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 110;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50,
      r: 2 + Math.random() * 3.5, life: 0.9, color,
    });
  }
}

function collectAt(cx, cy) {
  for (const pearl of state.maze.pearls) {
    if (!pearl.taken && pearl.x === cx && pearl.y === cy) {
      pearl.taken = true;
      state.pearlsGot++;
      const c = cellCenter(state, cx, cy);
      burst(c.x, c.y, '#ffd97a', 22);
      sfx.pearl();
      say(`Pearl recovered! ${state.pearlsGot}/${state.maze.pearls.length}`);
    }
  }
}

function solidAt(cx, cy) {
  if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) return true;
  const tile = state.maze.grid[cy][cx];
  if (tile === WALL) return true;
  if (tile === GATE) {
    const gate = state.maze.gates.find(g => g.x === cx && g.y === cy);
    return !(gate && gate.open);
  }
  return false;
}

function movePlayer(dt, input) {
  const axis = input.axis();
  const cs = cellSize(state);
  const depth = state.tideLevel - state.maze.dist[state.playerCell.y][state.playerCell.x];
  state.player.wet = depth > 0.5;
  let speed = input.sprinting() ? SPRINT_SPEED : PLAYER_SPEED;
  if (state.player.wet) speed *= 0.55;
  let vx = axis.dx * speed, vy = axis.dy * speed;
  const current = state.maze.currents.find(c => c.x === state.playerCell.x && c.y === state.playerCell.y);
  if (current) { vx += current.dx * 95; vy += current.dy * 95; }
  state.player.moving = axis.moving;
  if (axis.dx) state.player.faceX = Math.sign(axis.dx);

  const o = mazeOrigin(state);
  const r = cs * 0.30;
  const tryMove = (nx, ny) => {
    const corners = [[nx - r, ny - r], [nx + r, ny - r], [nx - r, ny + r], [nx + r, ny + r]];
    return corners.every(([px, py]) =>
      !solidAt(Math.floor((px - o.x) / cs), Math.floor((py - o.y) / cs)));
  };
  if (tryMove(state.player.x + vx * dt, state.player.y)) state.player.x += vx * dt;
  if (tryMove(state.player.x, state.player.y + vy * dt)) state.player.y += vy * dt;

  const cell = {
    x: Math.floor((state.player.x - o.x) / cs),
    y: Math.floor((state.player.y - o.y) / cs),
  };
  if (cell.x !== state.playerCell.x || cell.y !== state.playerCell.y) {
    state.playerCell = cell;
    state.steps++;
    updateExploration();
    collectAt(cell.x, cell.y);
    if (state.t - state.stepSoundAt > 0.16) { sfx.step(state.player.wet); state.stepSoundAt = state.t; }
    checkWhirlpool(cell);
    if (cell.x === state.maze.exit.x && cell.y === state.maze.exit.y) finishChart();
  }
}

function checkWhirlpool(cell) {
  if (state.t < state.whirlpoolCooldown) return;
  const idx = state.maze.whirlpools.findIndex(w => w.x === cell.x && w.y === cell.y);
  if (idx < 0) return;
  const other = state.maze.whirlpools[1 - idx];
  const c = cellCenter(state, cell.x, cell.y);
  burst(c.x, c.y, '#1b9aaa', 26);
  teleportToCell(other.x, other.y);
  updateExploration();
  state.whirlpoolCooldown = state.t + 2.5;
  sfx.whirlpool();
  say('The whirlpool spits you out across the chart!');
}

function gradeFor(time, pearls, totalPearls, mapPct) {
  const par = state.maze.solution.length * 0.62;
  let score = 100 - Math.max(0, time - par) * 0.45 + pearls * 7 + Math.max(0, mapPct - 45) * 0.25;
  if (pearls >= totalPearls) score += 8;
  return score >= 108 ? 'S' : score >= 92 ? 'A' : score >= 74 ? 'B' : 'C';
}

function finishChart() {
  if (state.phase !== 'playing') return;
  state.reachedExit = true;
  const grade = gradeFor(state.elapsed, state.pearlsGot, state.maze.pearls.length, state.mapPct);
  state.lastResult = {
    time: state.elapsed, steps: state.steps, mapPct: state.mapPct,
    pearls: state.pearlsGot, grade,
  };
  state.totalTime += state.elapsed;
  state.totalSteps += state.steps;
  state.totalPearls += state.pearlsGot;
  const c = cellCenter(state, state.maze.exit.x, state.maze.exit.y);
  burst(c.x, c.y, '#f2b234', 40);
  sfx.win();
  state.phase = 'chartDone';
}

function washBack() {
  sfx.washed();
  say('Washed back to the entrance! +30 seconds.', 4);
  state.elapsed += 30;
  state.breath = BREATH_MAX;
  teleportToCell(state.maze.start.x, state.maze.start.y);
  updateExploration();
}

function handleActions(input) {
  for (const key of input.takePressed()) {
    if (key === 'm') { say(toggleMute() ? 'Sound off' : 'Sound on'); continue; }
    if (state.phase === 'title' && (key === 'enter' || key === ' ')) {
      state.totalTime = 0; state.totalSteps = 0; state.totalPearls = 0;
      startChart(0); sfx.click();
      say('Reach the golden EXIT before the tide drowns the chart!');
    } else if (state.phase === 'chartDone' && (key === 'enter' || key === ' ')) {
      if (state.chartIndex >= CHARTS.length - 1) {
        state.finalGrade = state.totalPearls >= 16 ? 'S' : state.totalPearls >= 12 ? 'A' : state.totalPearls >= 7 ? 'B' : 'C';
        if (!state.best || state.totalTime < state.best) {
          state.best = state.totalTime;
          localStorage.setItem('tidebound-best', String(Math.round(state.totalTime)));
        }
        state.phase = 'campaignDone';
      } else {
        startChart(state.chartIndex + 1);
        say(state.chart.name + ' — the tide runs faster here.');
      }
      sfx.click();
    } else if (state.phase === 'campaignDone' && (key === 'enter' || key === ' ')) {
      state.totalTime = 0; state.totalSteps = 0; state.totalPearls = 0;
      startChart(0);
    } else if (key === 'p' && (state.phase === 'playing' || state.phase === 'paused')) {
      state.phase = state.phase === 'playing' ? 'paused' : 'playing';
    } else if (state.phase === 'playing' && key === 'e') {
      turnSluice();
    } else if (state.phase === 'playing' && key === 'q') {
      state.anchor = { ...state.playerCell };
      say('Anchor dropped. Press R to rope back here.');
      sfx.chalk();
    } else if (state.phase === 'playing' && key === 'r' && state.anchor) {
      teleportToCell(state.anchor.x, state.anchor.y);
      state.steps += 5;
      updateExploration();
      say('Roped back to your anchor (+5 steps).');
      sfx.whirlpool();
    }
  }
  for (const click of input.takeClicks()) {
    if (state.phase === 'title') {
      state.totalTime = 0; state.totalSteps = 0; state.totalPearls = 0;
      startChart(0); sfx.click();
    } else if (state.phase === 'playing' && click.cell) {
      const key = `${click.cell.x},${click.cell.y}`;
      if (state.chalk.has(key)) state.chalk.delete(key);
      else { state.chalk.add(key); sfx.chalk(); }
    }
  }
}

function turnSluice() {
  const { x, y } = state.playerCell;
  const gate = state.maze.gates.find(g => Math.abs(g.x - x) + Math.abs(g.y - y) <= 1);
  if (!gate) { say('No sluice wheel within reach — stand beside a wooden gate.'); return; }
  gate.open = !gate.open;
  sfx.sluice();
  const c = cellCenter(state, gate.x, gate.y);
  burst(c.x, c.y, '#c9f2ee', 18);
  say(gate.open ? 'Sluice open! A shortcut through the wall.' : 'Sluice closed.');
}

const input = createInput(canvas, (px, py) => {
  if (!state.maze) return null;
  const o = mazeOrigin(state);
  const cx = Math.floor((px - o.x) / o.cs), cy = Math.floor((py - o.y) / o.cs);
  if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) return null;
  if (state.maze.grid[cy][cx] === WALL) return null;
  return { x: cx, y: cy };
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.t += dt;
  handleActions(input);
  if (state.phase === 'playing') {
    state.elapsed += dt;
    state.tideLevel = state.elapsed / state.chart.tideEvery;
    movePlayer(dt, input);
    const depth = state.tideLevel - state.maze.dist[state.playerCell.y][state.playerCell.x];
    if (depth > 2.5) {
      state.breath = Math.max(0, state.breath - dt * 16);
      if (state.breath < 35 && !state.warned) { state.warned = true; sfx.warning(); say('Breath failing — get to dry stone!'); }
      if (state.breath <= 0) washBack();
    } else {
      state.breath = Math.min(BREATH_MAX, state.breath + dt * 22);
      if (state.breath > 60) state.warned = false;
    }
    refreshStats();
  }
  if (state.message && state.t > state.messageUntil && !shot) state.message = '';
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt * 1.1;
  }
  state.particles = state.particles.filter(p => p.life > 0);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

startChart(0);
state.phase = 'title';
if (shot) {
  stageShot(state, shot, { startChart, teleportToCell, updateExploration, collectAt, refreshStats, finishChart });
}
window.__tidebound = state;
requestAnimationFrame(frame);
