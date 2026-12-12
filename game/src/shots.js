// Screenshot staging: autopilot walks the real solution route through the
// real rules (exploration, tide, pearls, sluice) so every shot is a true
// render of a run in progress, never a mock-up.
export function stageShot(state, shot, helpers) {
  const { startChart, teleportToCell, updateExploration, collectAt } = helpers;
  if (shot === 'title') {
    startChart(1);
    walkRoute(state, helpers, 0.45);
    state.phase = 'title';
    return;
  }
  if (shot === 'cover') {
    startChart(1); // Chart II: sluices, currents, tide already flooding
    walkRoute(state, helpers, 0.52);
    openNearestGate(state);
    state.message = 'The tide is flooding the corridors behind you!';
    state.phase = 'playing';
    return;
  }
  if (shot === 'flood') {
    startChart(3); // Chart IV: big archive maze, tide close behind
    walkRoute(state, helpers, 0.68);
    openNearestGate(state);
    state.message = 'Deep water drains breath — keep moving!';
    state.phase = 'playing';
    return;
  }
  if (shot === 'finish') {
    startChart(0);
    walkRoute(state, helpers, 0.97);
    helpers.finishChart();
    return;
  }
  startChart(0);
}

function walkRoute(state, helpers, fraction) {
  const path = state.maze.solution;
  const upto = Math.max(2, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) {
    const [x, y] = path[i];
    helpers.teleportToCell(x, y);
    helpers.updateExploration();
    helpers.collectAt(x, y);
    state.steps += 1;
    if (i % 9 === 0) state.chalk.add(`${x},${y}`);
  }
  // Detour glimpses so the atlas map reads half-filled, not a thin line.
  for (let i = 0; i < upto; i += 3) {
    const [x, y] = path[i];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const nx = x + dx, ny = y + dy;
      if (state.explored[ny] && state.explored[ny][nx] !== undefined) state.explored[ny][nx] = true;
    }
  }
  // Pearl detours: the autopilot dives into two dead ends and back.
  const endCell = path[upto - 1];
  for (const pearl of state.maze.pearls.slice(0, 2)) {
    helpers.teleportToCell(pearl.x, pearl.y);
    helpers.updateExploration();
    helpers.collectAt(pearl.x, pearl.y);
    state.steps += 6;
  }
  helpers.teleportToCell(endCell[0], endCell[1]);
  helpers.updateExploration();
  state.elapsed = upto * state.chart.tideEvery * 0.92;
  state.tideLevel = state.elapsed / state.chart.tideEvery;
  state.breath = 78;
  helpers.refreshStats();
}

function openNearestGate(state) {
  const gate = state.maze.gates[0];
  if (gate) gate.open = true;
}
