// Deterministic staging for the maker's screenshots: the same
// game code, posed mid-run via ?shot=cover|chase|clear|deep so
// each frame shows the maze, the marked gate, the filling map,
// and the timed, counted run all at once.

import { finishRun, revealAround, say, useCompassPing } from "./game-state.js";
import { makeRandom } from "./seeded-random.js";
import { tileKey } from "./pathfinding.js";

export const SHOT_PLANS = {
  cover: { levelIndex: 2, seed: "hollow-cover-owlwatch" },
  chase: { levelIndex: 4, seed: "hollow-chase-duskberry" },
  clear: { levelIndex: 2, seed: "hollow-clear-owlwatch" },
  deep: { levelIndex: 6, seed: "hollow-deep-nightjar" },
};

export function shotPlanFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get("shot");
  if (!name || !SHOT_PLANS[name]) return null;
  return { name, ...SHOT_PLANS[name] };
}

// Walk the true route partway, teaching the map as a real run
// would, and leave the keeper standing at that point.
function exploreRoute(run, share, branchShare) {
  const route = run.maze.solution;
  const rng = makeRandom(run.maze.seedText + "-explore");
  const upto = Math.max(2, Math.floor(route.length * share));
  for (let i = 0; i < upto; i++) {
    const cell = route[i];
    revealAround(run, cell.x + 0.5, cell.y + 0.5, run.level.lanternRadius + 0.5);
    if (rng.chance(branchShare)) {
      revealAround(run, cell.x + 0.5 + rng.range(-2.4, 2.4),
        cell.y + 0.5 + rng.range(-2.4, 2.4), run.level.lanternRadius + 0.2);
    }
  }
  const here = route[upto - 1];
  run.player.x = here.x + 0.5;
  run.player.y = here.y + 0.5;
  run.player.lastTileX = here.x;
  run.player.lastTileY = here.y;
  run.steps = Math.round(upto * 4.6);
  return { route, upto, here };
}

function layThreadAlong(run, route, upto, count) {
  run.threadMarks = [];
  for (let i = 1; i <= count; i++) {
    const cell = route[Math.floor((upto * i) / (count + 1))];
    if (cell && !run.threadMarks.some((mark) => mark.x === cell.x && mark.y === cell.y)) {
      run.threadMarks.push({ x: cell.x, y: cell.y, order: run.threadMarks.length + 1 });
    }
  }
  run.tools.thread = Math.max(1, run.level.thread - run.threadMarks.length);
}

function collectSomeFireflies(run, count) {
  // Explored fireflies first, then any others, so the HUD count
  // always matches the staged run.
  const ordered = run.maze.fireflies.slice().sort((a, b) =>
    (run.explored.has(tileKey(b.x, b.y)) ? 1 : 0)
    - (run.explored.has(tileKey(a.x, a.y)) ? 1 : 0));
  let found = 0;
  for (const firefly of ordered) {
    if (found >= count) break;
    firefly.taken = true;
    found++;
  }
  run.firefliesFound = found;
  return found;
}

function poseWardens(run, wardens, route, upto) {
  wardens.forEach((warden, index) => {
    const back = Math.max(0, upto - 7 - index * 9);
    const ahead = Math.min(route.length - 1, upto + 6 + index * 8);
    const cell = index % 2 === 0 ? route[back] : route[ahead];
    if (cell) {
      warden.x = cell.x + 0.5;
      warden.y = cell.y + 0.5;
    }
    warden.state = index === 0 ? "chase" : "patrol";
  });
}

export function stageShot(name, run, wardens) {
  if (name === "cover") {
    const { route, upto } = exploreRoute(run, 0.8, 0.85);
    layThreadAlong(run, route, upto, 3);
    collectSomeFireflies(run, 7);
    run.elapsed = 72.4;
    run.steps = 214;
    run.score = 1250;
    run.keysHeld = 1;
    if (run.maze.keys[0]) run.maze.keys[0].taken = true;
    run.tools.compass = 2;
    poseWardens(run, wardens, route, upto);
    say(run, "Brass key in hand — a vine gate waits ahead", 999);
  } else if (name === "chase") {
    const { route, upto } = exploreRoute(run, 0.66, 0.55);
    layThreadAlong(run, route, upto, 4);
    collectSomeFireflies(run, 10);
    run.elapsed = 96.8;
    run.score = 1680;
    run.keysHeld = 1;
    run.gatesOpened = 1;
    if (run.maze.gates[0]) run.maze.gates[0].open = true;
    run.tools.compass = 4;
    useCompassPing(run);
    run.score = 1680;
    run.compassUntil = run.elapsed + 999;
    run.flareUntil = run.elapsed + 999;
    run.tools.flare = 2;
    run.player.stamina = 0.62;
    poseWardens(run, wardens, route, upto);
    say(run, "Compass ping: the golden gate lies that way!", 999);
  } else if (name === "clear") {
    const { route, upto } = exploreRoute(run, 1, 0.7);
    layThreadAlong(run, route, upto, 3);
    collectSomeFireflies(run, 11);
    run.player.x = run.maze.exit.x + 0.5;
    run.player.y = run.maze.exit.y + 0.5;
    run.elapsed = 78.6;
    run.score = 1740;
    run.gatesOpened = 1;
    if (run.maze.gates[0]) run.maze.gates[0].open = true;
    finishRun(run);
  } else if (name === "deep") {
    const { route, upto } = exploreRoute(run, 0.8, 0.65);
    layThreadAlong(run, route, upto, 5);
    collectSomeFireflies(run, 15);
    run.elapsed = 143.2;
    run.score = 2310;
    run.keysHeld = 1;
    run.gatesOpened = 1;
    if (run.maze.gates[0]) run.maze.gates[0].open = true;
    run.tools.compass = 4;
    useCompassPing(run);
    run.score = 2310;
    run.compassUntil = run.elapsed + 999;
    poseWardens(run, wardens, route, upto);
    say(run, "Nightjar Court — four owls, one gate, no shortcuts", 999);
  }
  return run;
}
