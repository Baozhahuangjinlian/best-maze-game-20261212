// All drawing: the flooding maze, the cartographer, the golden exit,
// the atlas panel whose map fills as you explore, and every screen.
import { W, H, MAZE_X, MAZE_Y, MAZE_W, MAZE_H, PANEL_X, PANEL_W, PALETTE as P } from './config.js';
import { WALL, GATE } from './maze.js';
import { hash2 } from './random.js';

export function cellSize(state) {
  return Math.min(MAZE_W / state.maze.cols, MAZE_H / state.maze.rows);
}
export function mazeOrigin(state) {
  const cs = cellSize(state);
  return {
    x: MAZE_X + (MAZE_W - cs * state.maze.cols) / 2,
    y: MAZE_Y + (MAZE_H - cs * state.maze.rows) / 2,
    cs,
  };
}
export function cellCenter(state, cx, cy) {
  const o = mazeOrigin(state);
  return { x: o.x + (cx + 0.5) * o.cs, y: o.y + (cy + 0.5) * o.cs, cs: o.cs };
}
export function formatTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
function label(ctx, text, x, y, size, color, align = 'left', weight = 700, font = 'Georgia, serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawGame(ctx, state) {
  drawBackdrop(ctx, state);
  drawHeader(ctx, state);
  drawMaze(ctx, state);
  drawPanel(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'chartDone') drawChartDone(ctx, state);
  if (state.phase === 'campaignDone') drawCampaignDone(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx, state);
  if (state.message && state.phase === 'playing') drawMessage(ctx, state);
}

function drawBackdrop(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#123a52'); g.addColorStop(1, '#0b2233');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(201,242,238,0.10)';
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 7) * W, y = hash2(i, 13) * H;
    ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(201,242,238,0.07)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const y = 740 + i * 9 + Math.sin(x / 90 + state.t * 0.7 + i) * 4;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawHeader(ctx, state) {
  label(ctx, 'TIDEBOUND ATLAS', 26, 34, 30, P.cream, 'left', 700);
  label(ctx, state.chart.name, 28, 64, 16, '#9fd8d2', 'left', 400, 'Verdana, sans-serif');
  const stats = [
    ['TIME', formatTime(state.elapsed)],
    ['STEPS', String(state.steps)],
    ['MAP', `${Math.round(state.mapPct)}%`],
    ['PEARLS', `${state.pearlsGot}/${state.maze.pearls.length}`],
    ['CHART', `${state.chartIndex + 1}/5`],
  ];
  let x = 470;
  for (const [name, value] of stats) {
    roundRect(ctx, x, 14, 104, 54, 9);
    ctx.fillStyle = 'rgba(247,236,210,0.13)'; ctx.fill();
    ctx.strokeStyle = 'rgba(201,242,238,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    label(ctx, name, x + 52, 30, 12, '#9fd8d2', 'center', 700, 'Verdana, sans-serif');
    label(ctx, value, x + 52, 53, 22, P.cream, 'center', 700, 'Verdana, sans-serif');
    x += 114;
  }
  // Tide + breath bars, top right.
  const bx = 1046, bw = 208;
  label(ctx, 'TIDE', bx, 26, 12, '#9fd8d2', 'left', 700, 'Verdana, sans-serif');
  roundRect(ctx, bx, 36, bw, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  roundRect(ctx, bx, 36, Math.max(12, bw * state.tidePct), 12, 6); ctx.fillStyle = P.water; ctx.fill();
  label(ctx, 'BREATH', bx, 60, 12, '#9fd8d2', 'left', 700, 'Verdana, sans-serif');
  roundRect(ctx, bx + 62, 54, bw - 62, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  roundRect(ctx, bx + 62, 54, Math.max(10, (bw - 62) * state.breath / 100), 12, 6);
  ctx.fillStyle = state.breath < 35 ? P.red : P.gold; ctx.fill();
}

function drawMaze(ctx, state) {
  const { maze } = state;
  const o = mazeOrigin(state), cs = o.cs;
  // Parchment chart under the maze.
  roundRect(ctx, o.x - 14, o.y - 14, cs * maze.cols + 28, cs * maze.rows + 28, 14);
  ctx.fillStyle = P.parchment; ctx.fill();
  ctx.strokeStyle = P.brown; ctx.lineWidth = 3; ctx.stroke();

  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const px = o.x + x * cs, py = o.y + y * cs;
    const tile = maze.grid[y][x];
    if (tile === WALL) {
      ctx.fillStyle = P.wall; ctx.fillRect(px, py, cs + 0.5, cs + 0.5);
      ctx.fillStyle = P.wallTop; ctx.fillRect(px, py, cs + 0.5, Math.max(3, cs * 0.22));
      if (hash2(x, y) > 0.55) {
        ctx.fillStyle = 'rgba(201,242,238,0.20)';
        ctx.beginPath(); ctx.arc(px + cs * (0.25 + hash2(y, x) * 0.5), py + cs * 0.62, cs * 0.07, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = (x + y) % 2 ? P.sand : P.sandDark;
      ctx.fillRect(px, py, cs + 0.5, cs + 0.5);
      if (state.explored[y][x]) {
        ctx.fillStyle = 'rgba(23,135,123,0.13)';
        ctx.fillRect(px, py, cs + 0.5, cs + 0.5);
      }
      const depth = state.tideLevel - maze.dist[y][x];
      if (depth > 0) drawWater(ctx, px, py, cs, Math.min(1, depth / 6), state.t, x, y);
      if (tile === GATE) drawGate(ctx, state, x, y, px, py, cs);
    }
  }

  for (const c of maze.currents) {
    const { x, y } = cellCenter(state, c.x, c.y);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(c.dy, c.dx));
    ctx.fillStyle = 'rgba(17,112,140,0.75)';
    ctx.beginPath();
    ctx.moveTo(cs * 0.26, 0); ctx.lineTo(-cs * 0.1, -cs * 0.2); ctx.lineTo(-cs * 0.1, cs * 0.2);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  for (const w of maze.whirlpools) drawWhirlpool(ctx, state, w.x, w.y);
  for (const key of state.chalk) {
    const [x, y] = key.split(',').map(Number);
    const c = cellCenter(state, x, y);
    ctx.strokeStyle = P.red; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.x - cs * 0.2, c.y - cs * 0.2); ctx.lineTo(c.x + cs * 0.2, c.y + cs * 0.2);
    ctx.moveTo(c.x + cs * 0.2, c.y - cs * 0.2); ctx.lineTo(c.x - cs * 0.2, c.y + cs * 0.2);
    ctx.stroke();
  }
  for (const pearl of maze.pearls) if (!pearl.taken) drawPearl(ctx, state, pearl.x, pearl.y);
  drawExit(ctx, state);
  drawStart(ctx, state);
  drawPlayer(ctx, state);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawWater(ctx, px, py, cs, depth, t, x, y) {
  ctx.fillStyle = depth > 0.55 ? 'rgba(17,112,140,0.88)' : 'rgba(27,154,170,0.72)';
  ctx.fillRect(px, py, cs + 0.5, cs + 0.5);
  ctx.strokeStyle = 'rgba(201,242,238,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath();
  const wy = py + cs * (0.35 + 0.18 * Math.sin(t * 2.4 + x * 1.3 + y));
  ctx.moveTo(px + 3, wy);
  ctx.quadraticCurveTo(px + cs * 0.5, wy - cs * 0.16, px + cs - 3, wy);
  ctx.stroke();
}

function drawGate(ctx, state, gx, gy, px, py, cs) {
  const gate = state.maze.gates.find(g => g.x === gx && g.y === gy);
  if (gate && gate.open) {
    ctx.strokeStyle = P.brown; ctx.lineWidth = 3;
    ctx.strokeRect(px + 3, py + 3, cs - 6, cs - 6);
    label(ctx, 'OPEN', px + cs / 2, py + cs / 2, Math.max(9, cs * 0.3), P.teal, 'center', 700, 'Verdana, sans-serif');
    return;
  }
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(px, py, cs + 0.5, cs + 0.5);
  ctx.strokeStyle = '#5d3b1e'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(px + cs * i / 4, py + 2); ctx.lineTo(px + cs * i / 4, py + cs - 2); ctx.stroke();
  }
  const cx = px + cs / 2, cy = py + cs / 2;
  ctx.strokeStyle = P.gold; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 0.27, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + state.t * 0.4;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * cs * 0.34, cy + Math.sin(a) * cs * 0.34); ctx.stroke();
  }
}

function drawWhirlpool(ctx, state, gx, gy) {
  const { x, y, cs } = cellCenter(state, gx, gy);
  ctx.strokeStyle = P.waterDeep; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x, y, cs * (0.14 + i * 0.11), state.t * 2 + i, state.t * 2 + i + 4.2);
    ctx.stroke();
  }
}

function drawPearl(ctx, state, gx, gy) {
  const { x, y, cs } = cellCenter(state, gx, gy);
  const bob = Math.sin(state.t * 3 + gx) * cs * 0.05;
  const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, cs * 0.55);
  glow.addColorStop(0, 'rgba(255,217,122,0.85)'); glow.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y + bob, cs * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath(); ctx.arc(x, y + bob, cs * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x - cs * 0.07, y + bob - cs * 0.07, cs * 0.06, 0, Math.PI * 2); ctx.fill();
}

function drawExit(ctx, state) {
  const { x, y, cs } = cellCenter(state, state.maze.exit.x, state.maze.exit.y);
  const pulse = 0.75 + 0.25 * Math.sin(state.t * 3);
  const glow = ctx.createRadialGradient(x, y, 4, x, y, cs * 1.5);
  glow.addColorStop(0, `rgba(242,178,52,${0.55 * pulse})`); glow.addColorStop(1, 'rgba(242,178,52,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, cs * 1.5, 0, Math.PI * 2); ctx.fill();
  // Lighthouse arch: two posts, a lamp, a beam.
  ctx.fillStyle = P.cream;
  ctx.fillRect(x - cs * 0.34, y - cs * 0.1, cs * 0.18, cs * 0.52);
  ctx.fillRect(x + cs * 0.16, y - cs * 0.1, cs * 0.18, cs * 0.52);
  ctx.fillStyle = P.red;
  ctx.fillRect(x - cs * 0.34, y + cs * 0.08, cs * 0.18, cs * 0.12);
  ctx.fillRect(x + cs * 0.16, y + cs * 0.08, cs * 0.18, cs * 0.12);
  ctx.fillStyle = P.gold;
  ctx.beginPath();
  ctx.moveTo(x - cs * 0.44, y - cs * 0.08); ctx.lineTo(x, y - cs * 0.5); ctx.lineTo(x + cs * 0.44, y - cs * 0.08);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.goldLight;
  ctx.beginPath(); ctx.arc(x, y - cs * 0.16, cs * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = P.brown; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, 'EXIT', x, y + cs * 0.62, Math.max(11, cs * 0.34), '#8a5a00', 'center', 800, 'Verdana, sans-serif');
}

function drawStart(ctx, state) {
  const { x, y, cs } = cellCenter(state, state.maze.start.x, state.maze.start.y);
  ctx.strokeStyle = P.teal; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, cs * 0.34, 0, Math.PI * 2); ctx.stroke();
  label(ctx, 'IN', x, y, Math.max(10, cs * 0.3), P.teal, 'center', 800, 'Verdana, sans-serif');
}

function drawPlayer(ctx, state) {
  const { x, y } = state.player;
  const cs = cellSize(state);
  const bob = state.player.moving ? Math.abs(Math.sin(state.t * 11)) * cs * 0.06 : 0;
  const r = cs * 0.42;
  ctx.fillStyle = 'rgba(14,42,63,0.30)';
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.95, r * 0.9, r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  // Red cloak, cream face, wide cartographer's hat, gold scarf.
  ctx.fillStyle = P.red;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.55 - bob);
  ctx.quadraticCurveTo(x + r * 1.05, y + r * 0.55, x + r * 0.72, y + r * 1.0);
  ctx.quadraticCurveTo(x, y + r * 0.78, x - r * 0.72, y + r * 1.0);
  ctx.quadraticCurveTo(x - r * 1.05, y + r * 0.55, x, y - r * 0.55 - bob);
  ctx.fill();
  ctx.fillStyle = P.redDark;
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.62, r * 0.62, r * 0.4, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(x, y - r * 0.52 - bob, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = P.ink;
  ctx.beginPath(); ctx.arc(x - r * 0.18 + state.player.faceX * 3, y - r * 0.5 - bob, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.18 + state.player.faceX * 3, y - r * 0.5 - bob, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = P.gold;
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.86 - bob, r * 0.95, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d99a22';
  ctx.beginPath(); ctx.ellipse(x, y - r * 1.0 - bob, r * 0.55, r * 0.42, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = P.goldLight; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.4, y - r * 0.05);
  ctx.quadraticCurveTo(x - r * 1.25, y + r * 0.25 + Math.sin(state.t * 5) * 3, x - r * 1.45, y + r * 0.7);
  ctx.stroke();
  if (state.player.wet) {
    ctx.strokeStyle = 'rgba(201,242,238,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * (1.1 + 0.15 * Math.sin(state.t * 6)), r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawPanel(ctx, state) {
  const x = PANEL_X, w = PANEL_W;
  roundRect(ctx, x, MAZE_Y, w, MAZE_H, 14);
  ctx.fillStyle = P.parchment; ctx.fill();
  ctx.strokeStyle = P.brown; ctx.lineWidth = 3; ctx.stroke();
  label(ctx, 'THE ATLAS', x + w / 2, MAZE_Y + 30, 24, P.ink, 'center', 700);
  label(ctx, `map fills as you go — ${Math.round(state.mapPct)}% charted`, x + w / 2, MAZE_Y + 56, 14, P.brown, 'center', 400, 'Verdana, sans-serif');
  drawMinimap(ctx, state, x + 26, MAZE_Y + 76, w - 52, 252);

  const oy = MAZE_Y + 348;
  label(ctx, 'THE RUN', x + 28, oy, 17, P.ink, 'left', 700, 'Verdana, sans-serif');
  const rows = [
    ['Reach the golden EXIT arch', state.phase !== 'playing' || state.reachedExit],
    [`Gather pearls  ${state.pearlsGot}/${state.maze.pearls.length}`, state.pearlsGot >= state.maze.pearls.length],
    [`Chart the map  ${Math.round(state.mapPct)}%`, state.mapPct >= 60],
    ['Outrun the flooding tide', state.tidePct < 0.85],
  ];
  rows.forEach(([text, done], i) => {
    const yy = oy + 30 + i * 28;
    ctx.strokeStyle = done ? P.teal : P.brown; ctx.lineWidth = 2;
    ctx.strokeRect(x + 28, yy - 8, 16, 16);
    if (done) {
      ctx.strokeStyle = P.teal; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 30, yy); ctx.lineTo(x + 35, yy + 6); ctx.lineTo(x + 43, yy - 7); ctx.stroke();
    }
    label(ctx, text, x + 56, yy, 16, P.ink, 'left', 400, 'Verdana, sans-serif');
  });

  const hy = oy + 150;
  label(ctx, 'HOW TO SAIL', x + 28, hy, 17, P.ink, 'left', 700, 'Verdana, sans-serif');
  const help = [
    'WASD / arrows — move      Shift — sprint',
    'E — turn a sluice wheel (opens a gate)',
    'Mouse click — chalk a mark on a corridor',
    'Q — drop anchor      R — rope back to it',
    'Currents push you · whirlpools leap',
    'Deep water drains breath — keep moving!',
  ];
  help.forEach((line, i) =>
    label(ctx, line, x + 28, hy + 26 + i * 22, 14.5, '#43586a', 'left', 400, 'Verdana, sans-serif'));
}

function drawMinimap(ctx, state, x, y, w, h) {
  const { maze } = state;
  const cs = Math.min(w / maze.cols, h / maze.rows);
  const ox = x + (w - cs * maze.cols) / 2, oy = y + (h - cs * maze.rows) / 2;
  roundRect(ctx, ox - 8, oy - 8, cs * maze.cols + 16, cs * maze.rows + 16, 8);
  ctx.fillStyle = '#e9d9b4'; ctx.fill();
  ctx.strokeStyle = 'rgba(122,82,48,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  for (let gy = 0; gy < maze.rows; gy++) for (let gx = 0; gx < maze.cols; gx++) {
    const px = ox + gx * cs, py = oy + gy * cs;
    if (!state.explored[gy][gx]) {
      ctx.fillStyle = 'rgba(122,82,48,0.16)';
      ctx.fillRect(px, py, cs - 0.5, cs - 0.5);
      continue;
    }
    if (maze.grid[gy][gx] === WALL) { ctx.fillStyle = P.ink; }
    else if (state.tideLevel - maze.dist[gy][gx] > 0) { ctx.fillStyle = P.water; }
    else if (maze.grid[gy][gx] === GATE) { ctx.fillStyle = '#b07a3f'; }
    else { ctx.fillStyle = '#fff3d6'; }
    ctx.fillRect(px, py, cs - 0.5, cs - 0.5);
  }
  // Exit star is always charted: the way out is worth finding.
  const ex = ox + (maze.exit.x + 0.5) * cs, ey = oy + (maze.exit.y + 0.5) * cs;
  ctx.fillStyle = P.gold; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? cs * 0.32 : cs * 0.72;
    const px = ex + Math.cos(a) * r, py = ey + Math.sin(a) * r;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  const pc = state.playerCell;
  ctx.fillStyle = P.red; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + (pc.x + 0.5) * cs, oy + (pc.y + 0.5) * cs, Math.max(4, cs * 0.42), 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  if (state.anchor) {
    ctx.fillStyle = P.teal;
    ctx.beginPath(); ctx.arc(ox + (state.anchor.x + 0.5) * cs, oy + (state.anchor.y + 0.5) * cs, Math.max(3, cs * 0.3), 0, Math.PI * 2); ctx.fill();
  }
}

function overlay(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(9,30,45,0.62)'; ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 290, 168, 700, 464, 20);
  ctx.fillStyle = P.parchment; ctx.fill();
  ctx.strokeStyle = P.brown; ctx.lineWidth = 4; ctx.stroke();
  label(ctx, title, W / 2, 248, 46, P.ink, 'center', 700);
  lines.forEach((line, i) =>
    label(ctx, line, W / 2, 316 + i * 36, 20, '#43586a', 'center', 400, 'Verdana, sans-serif'));
  label(ctx, footer, W / 2, 576, 21, P.teal, 'center', 800, 'Verdana, sans-serif');
}
function drawTitle(ctx, state) {
  overlay(ctx, 'TIDEBOUND ATLAS', [
    'Chart five flooding mazes before the tide',
    'drowns every corridor behind you.',
    '',
    'Find the golden EXIT arch · gather the pearls',
    'turn sluice wheels · ride currents and whirlpools',
    'chalk your wrong turns · fill the atlas map',
    '',
    `Best atlas: ${state.best ? formatTime(state.best) : '— not yet charted —'}`,
  ], 'Press ENTER or click to set sail');
}
function drawChartDone(ctx, state) {
  const r = state.lastResult;
  overlay(ctx, 'CHART COMPLETE!', [
    `${state.chart.name} is yours.`,
    '',
    `Time ${formatTime(r.time)}    Steps ${r.steps}    Map ${Math.round(r.mapPct)}%`,
    `Pearls ${r.pearls}/${state.maze.pearls.length}    Grade ${r.grade}`,
    '',
    r.pearls >= state.maze.pearls.length ? 'Every pearl recovered from the flood.' : 'Pearls left behind glint under the tide…',
  ], state.chartIndex >= 4 ? 'Press ENTER for the final reckoning' : 'Press ENTER for the next chart');
}
function drawCampaignDone(ctx, state) {
  overlay(ctx, 'THE ATLAS IS WHOLE', [
    'Five charts, one cartographer, dry boots.',
    '',
    `Total time ${formatTime(state.totalTime)}    Total steps ${state.totalSteps}`,
    `Pearls ${state.totalPearls}    Final grade ${state.finalGrade}`,
    '',
    `Best atlas: ${state.best ? formatTime(state.best) : '—'}`,
  ], 'Press ENTER to chart the flood again');
}
function drawPaused(ctx) {
  overlay(ctx, 'PAUSED', ['The tide holds its breath…', '', 'WASD move · Shift sprint · E sluice', 'Click chalk · Q anchor · R rope back'], 'Press P or ENTER to continue');
}
function drawMessage(ctx, state) {
  roundRect(ctx, 140, 726, 560, 44, 12);
  ctx.fillStyle = 'rgba(14,42,63,0.88)'; ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, state.message, 420, 749, 19, P.cream, 'center', 700, 'Verdana, sans-serif');
}
