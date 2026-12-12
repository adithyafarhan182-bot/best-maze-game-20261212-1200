// Firefly Hollow — entry point and game loop. Wires the maze,
// the keeper, the owl wardens, the tools, the HUD and the sound
// into one timed, counted run through each garden.

import { LEVELS } from "./level-design.js";
import {
  SCORE, collectAtPlayer, createRun, dropThreadMark, finishRun,
  lightRadius, respawnPoint, revealAround, say, tryOpenGate,
  useCompassPing, useLanternFlare,
} from "./game-state.js";
import { KeeperControls } from "./player-controls.js";
import { createWardens, stunWardens, updateWardens } from "./sentry-wardens.js";
import { MazeRenderer } from "./maze-renderer.js";
import { MinimapRenderer } from "./minimap-renderer.js";
import { HudPanels } from "./hud-panels.js";
import { ParticleField } from "./particles.js";
import { SoundEngine } from "./sound-engine.js";
import { shotPlanFromUrl, stageShot } from "./screenshot-staging.js";

const stageCanvas = document.getElementById("stage");
const minimapCanvas = document.getElementById("minimap");
const renderer = new MazeRenderer(stageCanvas);
const minimap = new MinimapRenderer(minimapCanvas);
const particles = new ParticleField();
const sound = new SoundEngine();
const shotPlan = shotPlanFromUrl();

let run = null;
let wardens = [];
let mode = "menu"; // menu | playing | paused | clear
let attempt = 0;
let visualTime = 0;
let thornTick = 0;
let gateBumpCooldown = 0;

const hud = new HudPanels({
  onTool: (kind) => useTool(kind),
});

const controls = new KeeperControls(stageCanvas, {
  onKeyPress: (key) => handleKeyPress(key),
  onStageClick: (px, py) => {
    sound.ensureStarted();
    if (mode !== "playing" || !run) return;
    const tile = renderer.tileAtPixel(run, px, py);
    if (controls.routeToTile(run, tile.x, tile.y)) {
      particles.burst(tile.x + 0.5, tile.y + 0.5, 7, "#fff3c4", 1.1);
    } else {
      say(run, "No open path there — hedges and locked gates block the way");
    }
  },
});

function startLevel(levelIndex, seedText) {
  attempt++;
  const seed = seedText || ("hollow-" + levelIndex + "-" + attempt + "-" + Math.floor(Math.random() * 1e9));
  run = createRun(levelIndex, seed);
  wardens = createWardens(run);
  particles.seedMotes(run.maze.cols, run.maze.rows, 90);
  controls.clearRoute();
  renderer.updateCamera(run, true);
  hud.hideOverlay();
  mode = "playing";
  say(run, "Level " + (levelIndex + 1) + " · " + run.level.name + " — " + run.level.lesson, 4.2);
}

function showMenu() {
  mode = "menu";
  if (!run) {
    run = createRun(2, "hollow-menu-backdrop");
    wardens = createWardens(run);
    particles.seedMotes(run.maze.cols, run.maze.rows, 90);
    revealAround(run, run.player.x, run.player.y, 9);
    renderer.updateCamera(run, true);
  }
  hud.showStart((levelIndex) => {
    sound.ensureStarted();
    startLevel(levelIndex);
  });
}

function handleKeyPress(key) {
  sound.ensureStarted();
  if (key === "m") {
    const muted = sound.toggleMute();
    if (run) say(run, muted ? "Sound off" : "Sound on");
    return;
  }
  if (mode === "menu") {
    if (key === "enter" || key === " ") startLevel(0);
    return;
  }
  if (!run) return;
  if (key === "p" || key === "escape") {
    if (mode === "playing") pauseGame();
    else if (mode === "paused") resumeGame();
    return;
  }
  if (key === "r" && (mode === "playing" || mode === "paused" || mode === "clear")) {
    startLevel(run.levelIndex);
    return;
  }
  if (mode !== "playing") return;
  if (key === "t") useTool("thread");
  if (key === "c") useTool("compass");
  if (key === "f") useTool("flare");
}

function pauseGame() {
  mode = "paused";
  hud.showPause(resumeGame, () => startLevel(run.levelIndex), showMenu);
}

function resumeGame() {
  mode = "playing";
  hud.hideOverlay();
}

function useTool(kind) {
  sound.ensureStarted();
  if (!run || mode !== "playing") return;
  if (kind === "thread") {
    const outcome = dropThreadMark(run);
    if (outcome === "dropped") {
      sound.threadDrop();
      particles.ring(run.player.x, run.player.y, "#7fe7dc");
      say(run, "Glow thread laid — owls send you back to your newest mark");
    } else if (outcome === "here") {
      say(run, "A thread mark already glows here");
    } else {
      say(run, "Out of glow thread — find a teal spool");
    }
  } else if (kind === "compass") {
    if (useCompassPing(run)) {
      sound.compassPing();
      particles.ring(run.maze.exit.x + 0.5, run.maze.exit.y + 0.5, "#7fe7dc");
      say(run, "Compass ping (−" + SCORE.compassCost + "): gate sketched on the map");
    } else {
      say(run, "No compass pings left — find a blue compass badge");
    }
  } else if (kind === "flare") {
    if (useLanternFlare(run)) {
      sound.flare();
      particles.burst(run.player.x, run.player.y, 34, "#ffdc82", 2.6);
      say(run, "Lantern flare! The map learns everything in the light");
    } else {
      say(run, "No flare oil left — find a golden flask");
    }
  }
}

function handleEvents(events) {
  for (const event of events) {
    if (event.kind === "step") {
      sound.step(event.sprinting);
    } else if (event.kind === "bump") {
      sound.bump();
    } else if (event.kind === "gate-bump") {
      if (gateBumpCooldown > 0) continue;
      gateBumpCooldown = 0.8;
      const outcome = tryOpenGate(run, event.gate);
      if (outcome === "opened") {
        sound.gateOpen();
        controls.clearRoute();
        particles.burst(event.gate.x + 0.5, event.gate.y + 0.5, 30, "#ffcf5c", 2.2);
        say(run, "Brass key turned — the vine gate swings open (+" + SCORE.gate + ")");
      } else if (outcome === "locked") {
        sound.gateLocked();
        controls.clearRoute();
        say(run, "Locked vine gate — its brass key hides in a dead end");
      }
    } else if (event.kind === "firefly") {
      sound.firefly(event.combo);
      particles.burst(event.x, event.y, 16, "#ffe97a", 1.7);
      say(run, "Firefly " + run.firefliesFound + "/" + run.maze.fireflies.length
        + " (+" + event.gained + (event.combo ? ", combo ×" + (event.combo + 1) : "") + ")", 1.8);
    } else if (event.kind === "key") {
      sound.keyPickup();
      particles.burst(event.x, event.y, 24, "#ffcf5c", 2);
      say(run, "Brass key! Walk into a vine gate to open it (+" + SCORE.key + ")", 3);
    } else if (event.kind === "refill") {
      sound.refill();
      particles.burst(event.x, event.y, 14, "#b7e26b", 1.5);
      const label = { oil: "+2 lantern flares", thread: "+4 glow thread", compass: "+2 compass pings" };
      say(run, label[event.refillKind] || "Refill found", 2.2);
    } else if (event.kind === "hoot") {
      sound.owlHoot();
      say(run, "An owl warden has your scent — break its line of sight!", 2.2);
    }
  }
}

function handleCaught() {
  run.timesCaught++;
  run.penaltySeconds += 10;
  run.score = Math.max(0, run.score - SCORE.caughtPenalty);
  run.fireflyCombo = 0;
  run.player.hurtFlash = 1;
  sound.caught();
  particles.burst(run.player.x, run.player.y, 30, "#ff8a7a", 2.4);
  const spot = respawnPoint(run);
  run.player.x = spot.x;
  run.player.y = spot.y;
  run.player.lastTileX = Math.floor(spot.x);
  run.player.lastTileY = Math.floor(spot.y);
  run.player.stamina = Math.max(run.player.stamina, 0.5);
  controls.clearRoute();
  stunWardens(run, wardens, 3.5);
  renderer.updateCamera(run, true);
  say(run, spot.viaThread
    ? "Caught! Back to your thread mark · +10s · −" + SCORE.caughtPenalty
    : "Caught! Back to the garden gate · +10s · −" + SCORE.caughtPenalty, 3.4);
}

function checkExit() {
  const exit = run.maze.exit;
  if (Math.floor(run.player.x) === exit.x && Math.floor(run.player.y) === exit.y) {
    const result = finishRun(run);
    mode = "clear";
    sound.levelClear(result.stars);
    particles.ring(exit.x + 0.5, exit.y + 0.5, "#ffcf5c");
    particles.burst(exit.x + 0.5, exit.y + 0.5, 60, "#ffe97a", 3);
    const hasNext = run.levelIndex < LEVELS.length - 1;
    hud.showLevelClear(run, hasNext,
      () => startLevel(hasNext ? run.levelIndex + 1 : 0),
      () => startLevel(run.levelIndex),
      showMenu);
  }
}

function updatePlaying(dt) {
  run.elapsed += dt;
  gateBumpCooldown = Math.max(0, gateBumpCooldown - dt);
  run.player.hurtFlash = Math.max(0, run.player.hurtFlash - dt * 1.6);
  run.comboTimer = Math.max(0, run.comboTimer - dt);
  if (run.comboTimer === 0) run.fireflyCombo = 0;

  const events = [];
  const onThorns = controls.update(run, dt, events);
  revealAround(run, run.player.x, run.player.y, lightRadius(run) + 0.35);
  const standingOnThorns = collectAtPlayer(run, events) || onThorns;
  if (standingOnThorns && run.player.moving) {
    thornTick += dt;
    if (thornTick >= 0.85) {
      thornTick = 0;
      run.penaltySeconds += SCORE.thornSecond;
      run.thornSeconds += SCORE.thornSecond;
      sound.thorn();
      particles.burst(run.player.x, run.player.y + 0.3, 8, "#c94f5e", 1.2);
      say(run, "Thorns! +1s — thread a way around next time", 1.6);
    }
  } else {
    thornTick = Math.max(0, thornTick - dt);
  }

  const caught = updateWardens(run, wardens, dt, events);
  handleEvents(events);
  if (caught) handleCaught();
  else checkExit();
}

// A hidden tab pauses the run: the clock only counts fair time.
document.addEventListener("visibilitychange", () => {
  sound.resumeIfParked();
  if (document.hidden && mode === "playing" && !shotPlan) pauseGame();
});

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  visualTime += dt;
  if (run) {
    if (mode === "playing" && !shotPlan) updatePlaying(dt);
    particles.update(dt, visualTime);
    renderer.updateCamera(run, Boolean(shotPlan));
    renderer.draw(run, wardens, particles, visualTime,
      controls.clickRoute.slice(controls.clickIndex));
    minimap.draw(run, wardens, visualTime);
    hud.update(run, visualTime);
  }
  requestAnimationFrame(frame);
}

if (shotPlan) {
  startLevel(shotPlan.levelIndex, shotPlan.seed);
  stageShot(shotPlan.name, run, wardens);
  renderer.updateCamera(run, true);
  if (shotPlan.name === "clear") {
    mode = "clear";
    hud.showLevelClear(run, true,
      () => startLevel(run.levelIndex + 1),
      () => startLevel(run.levelIndex),
      showMenu);
  }
} else {
  showMenu();
}
requestAnimationFrame(frame);
