// Keyboard and mouse control of the lantern keeper: smooth
// eight-way walking with hedge collision, a stamina sprint the
// owls can hear, and click-to-walk routing along open corridors.

import { gateAt, isWalkable, isWallTile } from "./maze-generator.js";
import { routeBetween } from "./pathfinding.js";

export const WALK_SPEED = 3.35;
export const SPRINT_SPEED = 4.9;
const BODY_RADIUS = 0.31;

export class KeeperControls {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.keys = new Set();
    this.clickRoute = [];
    this.clickIndex = 0;
    this.bumpCooldown = 0;
    this.stepAccumulator = 0;

    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.hooks.onKeyPress(key);
      this.keys.add(key);
    });
    window.addEventListener("keyup", (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    // Losing focus must never leave a key stuck down.
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.clearRoute();
    });
    canvas.addEventListener("pointerdown", (event) => {
      const rect = canvas.getBoundingClientRect();
      const px = (event.clientX - rect.left) * (canvas.width / rect.width);
      const py = (event.clientY - rect.top) * (canvas.height / rect.height);
      this.hooks.onStageClick(px, py);
    });
  }

  clearRoute() {
    this.clickRoute = [];
    this.clickIndex = 0;
  }

  routeToTile(run, tileX, tileY) {
    const maze = run.maze;
    if (!isWalkable(maze, tileX, tileY)) return false;
    const route = routeBetween(maze.cols, maze.rows,
      { x: Math.floor(run.player.x), y: Math.floor(run.player.y) },
      { x: tileX, y: tileY },
      (x, y) => isWalkable(maze, x, y));
    if (!route || route.length < 2) return false;
    this.clickRoute = route.slice(1);
    this.clickIndex = 0;
    return true;
  }

  inputVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has("a") || this.keys.has("arrowleft")) x -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) x += 1;
    if (this.keys.has("w") || this.keys.has("arrowup")) y -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  wantsSprint() {
    return this.keys.has("shift");
  }

  // Moves the keeper; returns events (gate bumps, steps, thorns).
  update(run, dt, events) {
    const player = run.player;
    const maze = run.maze;
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);

    let vx = 0;
    let vy = 0;
    const input = this.inputVector();
    if (input.x !== 0 || input.y !== 0) {
      this.clearRoute();
      vx = input.x;
      vy = input.y;
    } else if (this.clickIndex < this.clickRoute.length) {
      const target = this.clickRoute[this.clickIndex];
      const dx = target.x + 0.5 - player.x;
      const dy = target.y + 0.5 - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.09) {
        this.clickIndex++;
      } else {
        vx = dx / dist;
        vy = dy / dist;
      }
    }

    player.moving = vx !== 0 || vy !== 0;
    const tileX = Math.floor(player.x);
    const tileY = Math.floor(player.y);
    const onThorns = maze.thorns.some((thorn) => thorn.x === tileX && thorn.y === tileY);
    player.sprinting = player.moving && this.wantsSprint() && player.stamina > 0.02 && !onThorns;
    if (player.sprinting) {
      player.stamina = Math.max(0, player.stamina - dt * 0.34);
    } else {
      player.stamina = Math.min(1, player.stamina + dt * (player.moving ? 0.13 : 0.24));
    }

    if (!player.moving) return onThorns;

    let speed = player.sprinting ? SPRINT_SPEED : WALK_SPEED;
    if (onThorns) speed *= 0.48;
    if (vx !== 0) player.facing = vx > 0 ? 1 : -1;
    player.walkCycle += dt * (player.sprinting ? 13 : 9);

    const blocked = (x, y) => {
      const corners = [
        [x - BODY_RADIUS, y - BODY_RADIUS],
        [x + BODY_RADIUS, y - BODY_RADIUS],
        [x - BODY_RADIUS, y + BODY_RADIUS],
        [x + BODY_RADIUS, y + BODY_RADIUS],
      ];
      for (const [cx, cy] of corners) {
        const tx = Math.floor(cx);
        const ty = Math.floor(cy);
        if (isWallTile(maze, tx, ty)) return { tx, ty, gate: null };
        const gate = gateAt(maze, tx, ty);
        if (gate && !gate.open) return { tx, ty, gate };
      }
      return null;
    };

    const tryX = player.x + vx * speed * dt;
    const hitX = blocked(tryX, player.y);
    if (!hitX) {
      player.x = tryX;
    } else if (hitX.gate) {
      events.push({ kind: "gate-bump", gate: hitX.gate });
    } else if (this.bumpCooldown <= 0 && Math.abs(vx) > 0.6) {
      events.push({ kind: "bump" });
      this.bumpCooldown = 0.45;
    }

    const tryY = player.y + vy * speed * dt;
    const hitY = blocked(player.x, tryY);
    if (!hitY) {
      player.y = tryY;
    } else if (hitY.gate) {
      events.push({ kind: "gate-bump", gate: hitY.gate });
    } else if (this.bumpCooldown <= 0 && Math.abs(vy) > 0.6) {
      events.push({ kind: "bump" });
      this.bumpCooldown = 0.45;
    }

    // Steps are counted tile by tile, the way the run is scored.
    const nowTileX = Math.floor(player.x);
    const nowTileY = Math.floor(player.y);
    if (nowTileX !== player.lastTileX || nowTileY !== player.lastTileY) {
      run.steps++;
      player.lastTileX = nowTileX;
      player.lastTileY = nowTileY;
    }
    this.stepAccumulator += speed * dt;
    if (this.stepAccumulator > 0.62) {
      this.stepAccumulator = 0;
      events.push({ kind: "step", sprinting: player.sprinting });
    }
    return onThorns;
  }
}
