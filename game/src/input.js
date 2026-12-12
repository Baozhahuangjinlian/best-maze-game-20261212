// Keyboard + mouse input: movement keys held, one-shot actions queued,
// mouse clicks converted to maze cells for chalk marks.
export function createInput(canvas, cellAtPoint) {
  const held = new Set();
  const pressed = new Set();
  const clicks = [];
  const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (MOVE.includes(k) || k === ' ') e.preventDefault();
    if (!held.has(k)) pressed.add(k);
    held.add(k);
  });
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    clicks.push({ x, y, cell: cellAtPoint(x, y) });
  });
  return {
    axis() {
      let dx = 0, dy = 0;
      if (held.has('arrowleft') || held.has('a')) dx -= 1;
      if (held.has('arrowright') || held.has('d')) dx += 1;
      if (held.has('arrowup') || held.has('w')) dy -= 1;
      if (held.has('arrowdown') || held.has('s')) dy += 1;
      const len = Math.hypot(dx, dy) || 1;
      return { dx: dx / len, dy: dy / len, moving: dx !== 0 || dy !== 0 };
    },
    sprinting: () => held.has('shift'),
    takePressed() { const out = [...pressed]; pressed.clear(); return out; },
    takeClicks() { const out = clicks.splice(0); return out; },
  };
}
