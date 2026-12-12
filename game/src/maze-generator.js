// Procedural hedge labyrinths: a carved perfect maze, braided
// with loops, then dressed with a golden exit gate, locked vine
// gates whose brass keys hide in reachable dead ends, fireflies
// worth detouring for, thorn beds, and tool refills.

import { makeRandom } from "./seeded-random.js";
import { DIRS, floodDistances, routeBetween, tileKey } from "./pathfinding.js";

export const TILE = { FLOOR: 0, WALL: 1 };

function carvePerfectMaze(cols, rows, rng) {
  const tiles = new Uint8Array(cols * rows).fill(TILE.WALL);
  const at = (x, y) => y * cols + x;
  const stack = [{ x: 1, y: 1 }];
  tiles[at(1, 1)] = TILE.FLOOR;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x * 2;
      const ny = cell.y + dir.y * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && tiles[at(nx, ny)] === TILE.WALL) {
        options.push({ nx, ny, wx: cell.x + dir.x, wy: cell.y + dir.y });
      }
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const step = rng.pick(options);
    tiles[at(step.wx, step.wy)] = TILE.FLOOR;
    tiles[at(step.nx, step.ny)] = TILE.FLOOR;
    stack.push({ x: step.nx, y: step.ny });
  }
  return tiles;
}

// Knock through some dead-end walls so later gardens loop:
// escape routes for the keeper, ambush routes for the owls.
function braidLoops(tiles, cols, rows, rng, braidShare) {
  const deadEnds = findDeadEnds(tiles, cols, rows);
  for (const cell of deadEnds) {
    if (!rng.chance(braidShare)) continue;
    const knockable = DIRS
      .map((dir) => ({ wx: cell.x + dir.x, wy: cell.y + dir.y, bx: cell.x + dir.x * 2, by: cell.y + dir.y * 2 }))
      .filter((c) => c.bx > 0 && c.by > 0 && c.bx < cols - 1 && c.by < rows - 1
        && tiles[c.wy * cols + c.wx] === TILE.WALL && tiles[c.by * cols + c.bx] === TILE.FLOOR);
    if (knockable.length) {
      const hole = rng.pick(knockable);
      tiles[hole.wy * cols + hole.wx] = TILE.FLOOR;
    }
  }
}

export function findDeadEnds(tiles, cols, rows) {
  const ends = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (tiles[y * cols + x] !== TILE.FLOOR) continue;
      let open = 0;
      for (const dir of DIRS) {
        if (tiles[(y + dir.y) * cols + (x + dir.x)] === TILE.FLOOR) open++;
      }
      if (open === 1) ends.push({ x, y });
    }
  }
  return ends;
}

export function generateMaze(level, seedText) {
  const rng = makeRandom(seedText);
  const { cols, rows } = level;
  const tiles = carvePerfectMaze(cols, rows, rng);
  braidLoops(tiles, cols, rows, rng, level.braid);

  const start = { x: 1, y: rows - 2 };
  const exit = { x: cols - 2, y: 1 };
  const isFloor = (x, y) => tiles[y * cols + x] === TILE.FLOOR;
  const solution = routeBetween(cols, rows, start, exit, isFloor) || [start, exit];
  const solutionKeys = new Set(solution.map((c) => tileKey(c.x, c.y)));
  const taken = new Set([tileKey(start.x, start.y), tileKey(exit.x, exit.y)]);

  // Locked vine gates stand on the true route, so each one must
  // be opened. Every brass key waits in a dead end reachable
  // while ALL gates are still locked, so no key can ever hide
  // behind a later gate and soft-lock the run.
  const gates = [];
  const keys = [];
  for (let g = 0; g < level.gates; g++) {
    const share = (g + 1) / (level.gates + 1);
    let idx = Math.floor(solution.length * share);
    while (idx < solution.length - 2 && taken.has(tileKey(solution[idx].x, solution[idx].y))) idx++;
    const gateCell = solution[Math.min(idx, solution.length - 2)];
    const gate = { x: gateCell.x, y: gateCell.y, id: g, open: false };
    gates.push(gate);
    taken.add(tileKey(gate.x, gate.y));
  }
  const blockedByGates = new Set(gates.map((item) => tileKey(item.x, item.y)));
  for (let g = 0; g < level.gates; g++) {
    const reachable = floodDistances(cols, rows, start,
      (x, y) => isFloor(x, y) && !blockedByGates.has(tileKey(x, y)));
    const deadEnds = findDeadEnds(tiles, cols, rows)
      .filter((c) => reachable.has(tileKey(c.x, c.y)) && !taken.has(tileKey(c.x, c.y)))
      .sort((a, b) => reachable.get(tileKey(b.x, b.y)).dist - reachable.get(tileKey(a.x, a.y)).dist);
    let keyCell = deadEnds.length ? deadEnds[rng.int(0, Math.min(2, deadEnds.length - 1))] : null;
    if (!keyCell) {
      const pool = [...reachable.values()]
        .filter((c) => !taken.has(tileKey(c.x, c.y)) && c.dist > 6)
        .sort((a, b) => b.dist - a.dist);
      keyCell = pool.length ? pool[0] : { x: start.x + 2, y: start.y };
    }
    keys.push({ x: keyCell.x, y: keyCell.y, id: g, taken: false });
    taken.add(tileKey(keyCell.x, keyCell.y));
  }

  const distFromStart = floodDistances(cols, rows, start, isFloor);
  const floorCells = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (isFloor(x, y) && !taken.has(tileKey(x, y))) floorCells.push({ x, y });
    }
  }
  const farCells = floorCells.filter((c) => (distFromStart.get(tileKey(c.x, c.y))?.dist || 0) >= 5);
  const deadEndKeys = new Set(findDeadEnds(tiles, cols, rows).map((c) => tileKey(c.x, c.y)));

  function scatter(count, preferDeadEnds, avoidSolution) {
    const placed = [];
    let pool = rng.shuffle(farCells.filter((c) => !taken.has(tileKey(c.x, c.y))));
    if (preferDeadEnds) {
      pool.sort((a, b) => (deadEndKeys.has(tileKey(b.x, b.y)) ? 1 : 0) - (deadEndKeys.has(tileKey(a.x, a.y)) ? 1 : 0));
    }
    if (avoidSolution) {
      pool.sort((a, b) => (solutionKeys.has(tileKey(a.x, a.y)) ? 1 : 0) - (solutionKeys.has(tileKey(b.x, b.y)) ? 1 : 0));
    }
    for (const cell of pool) {
      if (placed.length >= count) break;
      if (placed.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < 3)) continue;
      placed.push({ x: cell.x, y: cell.y });
      taken.add(tileKey(cell.x, cell.y));
    }
    return placed;
  }

  const fireflies = scatter(level.fireflies, true, false)
    .map((c, i) => ({ ...c, id: i, taken: false, phase: rng.range(0, Math.PI * 2) }));
  const thorns = scatter(level.thorns, false, true)
    .map((c, i) => ({ ...c, id: i }));
  const refills = [
    ...scatter(2, true, false).map((c) => ({ ...c, kind: "oil", taken: false })),
    ...scatter(2, true, false).map((c) => ({ ...c, kind: "thread", taken: false })),
    ...scatter(1, true, false).map((c) => ({ ...c, kind: "compass", taken: false })),
  ];

  const sentrySpawns = scatter(level.sentries, false, false)
    .filter((c) => (distFromStart.get(tileKey(c.x, c.y))?.dist || 0) >= Math.floor(cols * 0.55));
  while (sentrySpawns.length < level.sentries && farCells.length) {
    const cell = rng.pick(farCells);
    if (!sentrySpawns.some((s) => s.x === cell.x && s.y === cell.y)) sentrySpawns.push(cell);
  }

  return {
    cols, rows, tiles, start, exit, solution, gates, keys,
    fireflies, thorns, refills, sentrySpawns,
    seedText,
  };
}

export function isWallTile(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return true;
  return maze.tiles[y * maze.cols + x] === TILE.WALL;
}

export function gateAt(maze, x, y) {
  return maze.gates.find((gate) => gate.x === x && gate.y === y) || null;
}

export function countFloorTiles(maze) {
  let total = 0;
  for (const tile of maze.tiles) if (tile === TILE.FLOOR) total++;
  return total;
}

// Open for walking: floor, and not a still-locked vine gate.
export function isWalkable(maze, x, y) {
  if (isWallTile(maze, x, y)) return false;
  const gate = gateAt(maze, x, y);
  return !gate || gate.open;
}
