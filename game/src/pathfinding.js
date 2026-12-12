// Breadth-first search over the tile grid: distances, routes,
// reachable regions, and straight-line sight checks.

export const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function tileKey(x, y) {
  return x + "," + y;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// passable(x, y) decides what counts as open. Returns a Map of
// "x,y" -> { x, y, dist, from } for every reached tile.
export function floodDistances(cols, rows, start, passable) {
  const seen = new Map();
  const queue = [{ x: start.x, y: start.y, dist: 0, from: null }];
  seen.set(tileKey(start.x, start.y), queue[0]);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const key = tileKey(nx, ny);
      if (seen.has(key) || !passable(nx, ny)) continue;
      const next = { x: nx, y: ny, dist: cell.dist + 1, from: cell };
      seen.set(key, next);
      queue.push(next);
    }
  }
  return seen;
}

export function routeBetween(cols, rows, start, goal, passable) {
  const seen = floodDistances(cols, rows, start, passable);
  let cell = seen.get(tileKey(goal.x, goal.y));
  if (!cell) return null;
  const route = [];
  while (cell) {
    route.push({ x: cell.x, y: cell.y });
    cell = cell.from;
  }
  route.reverse();
  return route;
}

export function nearestReachable(cols, rows, start, wanted, passable) {
  const seen = floodDistances(cols, rows, start, passable);
  let best = null;
  let bestScore = Infinity;
  for (const cell of seen.values()) {
    const score = Math.abs(cell.x - wanted.x) + Math.abs(cell.y - wanted.y);
    if (score < bestScore) {
      bestScore = score;
      best = cell;
    }
  }
  return best ? { x: best.x, y: best.y } : null;
}

// Sampled sight line: true when no wall tile blocks the segment.
export function hasLineOfSight(x0, y0, x1, y1, isWall) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist * 4));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const tx = Math.floor(x0 + (x1 - x0) * t);
    const ty = Math.floor(y0 + (y1 - y0) * t);
    if (isWall(tx, ty)) return false;
  }
  return true;
}
