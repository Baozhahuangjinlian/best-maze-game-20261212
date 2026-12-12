// Maze generation: recursive backtracker + braiding, then the chart furniture
// (pearls in dead ends, sluice gates through walls, currents on the true route,
// a whirlpool pair) and the tide's BFS flood distances from the entrance.
import { makeRng, shuffle } from './random.js';

export const WALL = 1, FLOOR = 0, GATE = 2;

export function generateChart(chart, seed) {
  const { cols, rows } = chart;
  const rng = makeRng(seed * 7919 + cols * 131 + rows);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const stack = [[1, 1]];
  grid[1][1] = FLOOR;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === WALL;
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = options[Math.floor(rng() * options.length)];
    grid[y + dy / 2][x + dx / 2] = FLOOR;
    grid[y + dy][x + dx] = FLOOR;
    stack.push([x + dx, y + dy]);
  }
  // Braid: knock through a few walls so loops reward route choice.
  let braided = 0, guard = 0;
  while (braided < chart.braid && guard++ < 400) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (grid[y][x] !== WALL) continue;
    const horiz = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
    const vert = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
    if (horiz !== vert) { grid[y][x] = FLOOR; braided++; }
  }

  const start = { x: 1, y: rows - 2 };
  const exit = { x: cols - 2, y: 1 };
  const dist = floodDistances(grid, cols, rows, start);
  const solution = tracePath(grid, cols, rows, start, exit);

  // Pearls: the farthest dead ends, worth the detour before the tide arrives.
  const deadEnds = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (grid[y][x] !== FLOOR) continue;
    const open = neighbours(grid, cols, rows, x, y).filter(([nx, ny]) => grid[ny][nx] === FLOOR).length;
    if (open === 1 && !(x === start.x && y === start.y) && !(x === exit.x && y === exit.y)) {
      deadEnds.push({ x, y, d: dist[y][x] });
    }
  }
  deadEnds.sort((a, b) => b.d - a.d);
  const pearls = [];
  for (const spot of deadEnds) {
    if (pearls.length >= chart.pearls) break;
    if (pearls.every(p => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) > 6)) {
      pearls.push({ x: spot.x, y: spot.y, taken: false });
    }
  }

  // Sluice gates: wall cells between two floors; opening one cuts a shortcut.
  const gateSpots = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (grid[y][x] !== WALL) continue;
    const horiz = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
    const vert = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
    if (horiz !== vert && dist[y][x - 1] > 8 && Math.abs(x-exit.x)+Math.abs(y-exit.y)>3 && Math.abs(x-start.x)+Math.abs(y-start.y)>3) gateSpots.push({ x, y });
  }
  shuffle(rng, gateSpots);
  const gates = [];
  for (const spot of gateSpots) {
    if (gates.length >= chart.sluices) break;
    if (gates.every(g => Math.abs(g.x - spot.x) + Math.abs(g.y - spot.y) > 7)) {
      grid[spot.y][spot.x] = GATE;
      gates.push({ x: spot.x, y: spot.y, open: false });
    }
  }

  // Currents: arrows laid along the true route; they push whoever stands in them.
  const currents = [];
  const stride = Math.max(4, Math.floor(solution.length / (chart.currents + 1)));
  for (let i = stride; i < solution.length - 2 && currents.length < chart.currents; i += stride) {
    const [x, y] = solution[i], [nx, ny] = solution[i + 1];
    currents.push({ x, y, dx: nx - x, dy: ny - y });
  }

  // Whirlpool pair: two distant dead ends joined under the chart.
  let whirlpools = [];
  const far = deadEnds.filter(d => !pearls.some(p => p.x === d.x && p.y === d.y));
  if (far.length >= 2) {
    const a = far[0];
    const b = far.reduce((best, d) =>
      Math.abs(d.x - a.x) + Math.abs(d.y - a.y) > Math.abs(best.x - a.x) + Math.abs(best.y - a.y) ? d : best, far[1]);
    whirlpools = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
  }

  return { grid, cols, rows, start, exit, dist, solution, pearls, gates, currents, whirlpools };
}

export function neighbours(grid, cols, rows, x, y) {
  const out = [];
  if (x > 0) out.push([x - 1, y]);
  if (x < cols - 1) out.push([x + 1, y]);
  if (y > 0) out.push([x, y - 1]);
  if (y < rows - 1) out.push([x, y + 1]);
  return out;
}

export function floodDistances(grid, cols, rows, from) {
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(Infinity));
  const queue = [[from.x, from.y]];
  dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [nx, ny] of neighbours(grid, cols, rows, x, y)) {
      if (grid[ny][nx] !== WALL && dist[ny][nx] === Infinity) {
        dist[ny][nx] = dist[y][x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

export function tracePath(grid, cols, rows, from, to) {
  const dist = floodDistances(grid, cols, rows, to);
  const path = [[from.x, from.y]];
  let [x, y] = [from.x, from.y];
  while (!(x === to.x && y === to.y)) {
    const next = neighbours(grid, cols, rows, x, y)
      .filter(([nx, ny]) => grid[ny][nx] !== WALL)
      .sort((a, b) => dist[a[1]][a[0]] - dist[b[1]][b[0]])[0];
    if (!next) break;
    [x, y] = next;
    path.push([x, y]);
  }
  return path;
}
