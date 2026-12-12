// Owl wardens: they patrol the corridors, hoot when they spot
// the lantern, and chase by the shortest open route. Sprinting
// carries; walking quietly past a hedge often does not.

import { isWalkable, isWallTile } from "./maze-generator.js";
import { hasLineOfSight, nearestReachable, routeBetween } from "./pathfinding.js";

export function createWardens(run) {
  return run.maze.sentrySpawns.map((spawn, index) => ({
    id: index,
    x: spawn.x + 0.5,
    y: spawn.y + 0.5,
    homeX: spawn.x,
    homeY: spawn.y,
    state: "patrol", // patrol | chase | return
    path: [],
    pathIndex: 0,
    repathIn: Math.random() * 0.5,
    hootCooldown: 0,
    flapPhase: Math.random() * Math.PI * 2,
    facing: 1,
    stunUntil: -1,
  }));
}

function planRoute(run, warden, goalTile) {
  const maze = run.maze;
  const startTile = { x: Math.floor(warden.x), y: Math.floor(warden.y) };
  const goal = nearestReachable(maze.cols, maze.rows, startTile, goalTile,
    (x, y) => isWalkable(maze, x, y));
  if (!goal) return;
  const route = routeBetween(maze.cols, maze.rows, startTile, goal,
    (x, y) => isWalkable(maze, x, y));
  warden.path = route ? route.slice(1) : [];
  warden.pathIndex = 0;
}

function pickPatrolGoal(run, warden) {
  const maze = run.maze;
  for (let tries = 0; tries < 24; tries++) {
    const x = 1 + Math.floor(Math.random() * (maze.cols - 2));
    const y = 1 + Math.floor(Math.random() * (maze.rows - 2));
    if (!isWalkable(maze, x, y)) continue;
    const dist = Math.abs(x - warden.x) + Math.abs(y - warden.y);
    if (dist >= 5 && dist <= 16) return { x, y };
  }
  return { x: warden.homeX, y: warden.homeY };
}

export function wardenSeesKeeper(run, warden) {
  const player = run.player;
  const dist = Math.hypot(player.x - warden.x, player.y - warden.y);
  const hearing = player.sprinting && player.moving ? 6.2 : 2.1;
  if (dist <= hearing) return true;
  if (dist > 5.4) return false;
  return hasLineOfSight(warden.x, warden.y, player.x, player.y,
    (x, y) => isWallTile(run.maze, x, y));
}

// Returns "caught" when a warden reaches the keeper.
export function updateWardens(run, wardens, dt, events) {
  const player = run.player;
  let caught = false;
  for (const warden of wardens) {
    warden.flapPhase += dt * (warden.state === "chase" ? 13 : 8);
    warden.hootCooldown = Math.max(0, warden.hootCooldown - dt);
    if (run.elapsed < warden.stunUntil) continue;

    const sees = wardenSeesKeeper(run, warden);
    if (sees && warden.state !== "chase") {
      warden.state = "chase";
      warden.repathIn = 0;
      if (warden.hootCooldown <= 0) {
        events.push({ kind: "hoot", x: warden.x, y: warden.y });
        warden.hootCooldown = 4;
      }
    } else if (!sees && warden.state === "chase") {
      warden.state = "patrol";
      warden.path = [];
      warden.repathIn = 0.4;
    }

    warden.repathIn -= dt;
    if (warden.state === "chase" && warden.repathIn <= 0) {
      planRoute(run, warden, { x: Math.floor(player.x), y: Math.floor(player.y) });
      warden.repathIn = 0.45;
    }
    if (warden.state === "patrol" && (warden.pathIndex >= warden.path.length)) {
      if (warden.repathIn <= 0) {
        planRoute(run, warden, pickPatrolGoal(run, warden));
        warden.repathIn = 1.2;
      }
    }

    // A lantern flare dazzles owls: they hunt slower in bright light.
    const dazzled = run.elapsed < run.flareUntil ? 0.78 : 1;
    const speed = run.level.sentrySpeed * (warden.state === "chase" ? 1.22 : 0.72) * dazzled;
    let remaining = speed * dt;
    while (remaining > 0 && warden.pathIndex < warden.path.length) {
      const target = warden.path[warden.pathIndex];
      const tx = target.x + 0.5;
      const ty = target.y + 0.5;
      const dx = tx - warden.x;
      const dy = ty - warden.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.02) {
        warden.pathIndex++;
        continue;
      }
      const step = Math.min(dist, remaining);
      warden.x += (dx / dist) * step;
      warden.y += (dy / dist) * step;
      if (Math.abs(dx) > 0.05) warden.facing = dx > 0 ? 1 : -1;
      remaining -= step;
      if (step >= dist - 0.001) warden.pathIndex++;
    }
    // Final approach in a chase is direct, so corners feel fair.
    if (warden.state === "chase") {
      const dist = Math.hypot(player.x - warden.x, player.y - warden.y);
      if (dist < 1.1 && dist > 0.001) {
        const step = Math.min(dist, speed * dt * 0.85);
        warden.x += ((player.x - warden.x) / dist) * step;
        warden.y += ((player.y - warden.y) / dist) * step;
      }
      if (dist < 0.46) caught = true;
    }
  }
  return caught;
}

export function stunWardens(run, wardens, seconds) {
  for (const warden of wardens) {
    warden.stunUntil = run.elapsed + seconds;
    warden.state = "patrol";
    warden.path = [];
  }
}
