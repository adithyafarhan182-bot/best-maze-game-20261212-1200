// One run through one garden: the keeper, the clock, the score,
// the tools, and everything the map has learned so far.

import { levelByIndex } from "./level-design.js";
import { generateMaze, isWalkable } from "./maze-generator.js";
import { floodDistances, tileKey } from "./pathfinding.js";

export const SCORE = {
  firefly: 100,
  key: 150,
  gate: 200,
  threadAnchor: 10,
  compassCost: 40,
  caughtPenalty: 250,
  thornSecond: 1,
  parBonusPerSecond: 12,
  finishBase: 500,
};

export function createRun(levelIndex, seedText) {
  const level = levelByIndex(levelIndex);
  const maze = generateMaze(level, seedText || ("hollow-" + levelIndex + "-" + Date.now()));
  const run = {
    levelIndex,
    level,
    maze,
    phase: "playing", // playing | paused | clear | caught-flash
    elapsed: 0,
    penaltySeconds: 0,
    steps: 0,
    score: 0,
    firefliesFound: 0,
    fireflyCombo: 0,
    comboTimer: 0,
    keysHeld: 0,
    gatesOpened: 0,
    timesCaught: 0,
    thornSeconds: 0,
    player: {
      x: maze.start.x + 0.5,
      y: maze.start.y + 0.5,
      facing: 1,
      moving: false,
      sprinting: false,
      stamina: 1,
      walkCycle: 0,
      lastTileX: maze.start.x,
      lastTileY: maze.start.y,
      hurtFlash: 0,
    },
    tools: {
      thread: level.thread,
      compass: level.compass,
      flare: level.flare,
    },
    threadMarks: [],
    compassUntil: -1,
    compassReveal: new Set(),
    flareUntil: -1,
    explored: new Set(),
    exploredFloor: 0,
    totalFloor: 0,
    message: "",
    messageUntil: 0,
    result: null,
  };
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (maze.tiles[y * maze.cols + x] === 0) run.totalFloor++;
    }
  }
  revealAround(run, run.player.x, run.player.y, level.lanternRadius + 0.6);
  return run;
}

export function runClock(run) {
  return run.elapsed + run.penaltySeconds;
}

export function say(run, text, seconds) {
  run.message = text;
  run.messageUntil = run.elapsed + (seconds || 2.6);
}

// The lantern teaches the map: every tile inside its reach is
// drawn on the hollow map for the rest of the run.
export function revealAround(run, cx, cy, radius) {
  const { maze } = run;
  const x0 = Math.max(0, Math.floor(cx - radius - 1));
  const x1 = Math.min(maze.cols - 1, Math.ceil(cx + radius + 1));
  const y0 = Math.max(0, Math.floor(cy - radius - 1));
  const y1 = Math.min(maze.rows - 1, Math.ceil(cy + radius + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (dist > radius + 0.45) continue;
      const key = tileKey(x, y);
      if (!run.explored.has(key)) {
        run.explored.add(key);
        if (maze.tiles[y * maze.cols + x] === 0) run.exploredFloor++;
      }
    }
  }
}

export function exploredShare(run) {
  return run.totalFloor ? run.exploredFloor / run.totalFloor : 0;
}

export function lightRadius(run) {
  const flaring = run.elapsed < run.flareUntil;
  return run.level.lanternRadius * (flaring ? 1.85 : 1);
}

export function dropThreadMark(run) {
  if (run.tools.thread <= 0) return "empty";
  const tileX = Math.floor(run.player.x);
  const tileY = Math.floor(run.player.y);
  if (run.threadMarks.some((mark) => mark.x === tileX && mark.y === tileY)) return "here";
  run.tools.thread--;
  run.threadMarks.push({ x: tileX, y: tileY, order: run.threadMarks.length + 1 });
  run.score += SCORE.threadAnchor;
  return "dropped";
}

// A compass ping costs score, points at the golden gate, and
// sketches the gate's neighbourhood onto the map.
export function useCompassPing(run) {
  if (run.tools.compass <= 0) return false;
  run.tools.compass--;
  run.score = Math.max(0, run.score - SCORE.compassCost);
  run.compassUntil = run.elapsed + 5;
  const { maze } = run;
  for (let y = maze.exit.y - 3; y <= maze.exit.y + 3; y++) {
    for (let x = maze.exit.x - 3; x <= maze.exit.x + 3; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (Math.hypot(x - maze.exit.x, y - maze.exit.y) <= 3.4) {
        run.compassReveal.add(tileKey(x, y));
      }
    }
  }
  // The ping also rings every unclaimed brass key once.
  for (const key of maze.keys) {
    if (!key.taken) run.compassReveal.add(tileKey(key.x, key.y));
  }
  return true;
}

export function useLanternFlare(run) {
  if (run.tools.flare <= 0) return false;
  run.tools.flare--;
  run.flareUntil = run.elapsed + 5;
  revealAround(run, run.player.x, run.player.y, lightRadius(run) + 0.8);
  return true;
}

export function lockedGatesRemaining(run) {
  return run.maze.gates.filter((gate) => !gate.open).length;
}

export function compassBearing(run) {
  const dx = run.maze.exit.x + 0.5 - run.player.x;
  const dy = run.maze.exit.y + 0.5 - run.player.y;
  return Math.atan2(dy, dx);
}

// Walking into a locked vine gate with a brass key spends the key.
export function tryOpenGate(run, gate) {
  if (!gate || gate.open) return "open";
  if (run.keysHeld <= 0) return "locked";
  run.keysHeld--;
  gate.open = true;
  run.gatesOpened++;
  run.score += SCORE.gate;
  return "opened";
}

export function collectAtPlayer(run, events) {
  const { maze, player } = run;
  const tileX = Math.floor(player.x);
  const tileY = Math.floor(player.y);

  for (const firefly of maze.fireflies) {
    if (firefly.taken) continue;
    if (Math.hypot(firefly.x + 0.5 - player.x, firefly.y + 0.5 - player.y) < 0.55) {
      firefly.taken = true;
      run.firefliesFound++;
      run.fireflyCombo = run.comboTimer > 0 ? run.fireflyCombo + 1 : 0;
      run.comboTimer = 6;
      const gained = SCORE.firefly + run.fireflyCombo * 25;
      run.score += gained;
      events.push({ kind: "firefly", x: firefly.x + 0.5, y: firefly.y + 0.5, gained, combo: run.fireflyCombo });
    }
  }
  for (const key of maze.keys) {
    if (!key.taken && key.x === tileX && key.y === tileY) {
      key.taken = true;
      run.keysHeld++;
      run.score += SCORE.key;
      events.push({ kind: "key", x: key.x + 0.5, y: key.y + 0.5 });
    }
  }
  for (const refill of maze.refills) {
    if (!refill.taken && refill.x === tileX && refill.y === tileY) {
      refill.taken = true;
      if (refill.kind === "oil") run.tools.flare += 2;
      if (refill.kind === "thread") run.tools.thread += 4;
      if (refill.kind === "compass") run.tools.compass += 2;
      events.push({ kind: "refill", refillKind: refill.kind, x: refill.x + 0.5, y: refill.y + 0.5 });
    }
  }
  const onThorns = maze.thorns.some((thorn) => thorn.x === tileX && thorn.y === tileY);
  return onThorns;
}

export function finishRun(run) {
  const clock = runClock(run);
  const parBonus = Math.max(0, Math.round((run.level.parSeconds - clock) * SCORE.parBonusPerSecond));
  const mapBonus = Math.round(exploredShare(run) * 300);
  const allFireflies = run.firefliesFound === run.maze.fireflies.length;
  const fireflyBonus = allFireflies ? 400 : 0;
  const total = run.score + SCORE.finishBase + parBonus + mapBonus + fireflyBonus;
  let stars = 1;
  if (clock <= run.level.parSeconds * 1.35) stars = 2;
  if (clock <= run.level.parSeconds && run.timesCaught === 0) stars = 3;
  run.result = {
    clock, parBonus, mapBonus, fireflyBonus, allFireflies,
    baseScore: run.score, finishBase: SCORE.finishBase, total, stars,
  };
  run.score = total;
  run.phase = "clear";
  return run.result;
}

// Where an owl sends you: back to your newest thread mark, or to
// the garden entrance when you never laid one.
export function respawnPoint(run) {
  const mark = run.threadMarks[run.threadMarks.length - 1];
  if (mark) return { x: mark.x + 0.5, y: mark.y + 0.5, viaThread: true };
  return { x: run.maze.start.x + 0.5, y: run.maze.start.y + 0.5, viaThread: false };
}

export function reachableTiles(run) {
  return floodDistances(run.maze.cols, run.maze.rows,
    { x: Math.floor(run.player.x), y: Math.floor(run.player.y) },
    (x, y) => isWalkable(run.maze, x, y));
}
