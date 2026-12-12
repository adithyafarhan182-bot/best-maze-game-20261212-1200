// The main stage: a lantern-lit camera over the hedge labyrinth.
// Explored corridors stay dimly readable, unexplored hedge is
// night, and the golden gate throws a pillar of light.

import { TILE, gateAt } from "./maze-generator.js";
import { compassBearing, lightRadius } from "./game-state.js";
import { tileHash } from "./seeded-random.js";
import { tileKey } from "./pathfinding.js";

export const TILE_SIZE = 52;

export class MazeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cameraX = 0;
    this.cameraY = 0;
  }

  // World tiles -> canvas pixels, for input and particles.
  project(run, x, y) {
    return {
      x: (x - this.cameraX) * TILE_SIZE,
      y: (y - this.cameraY) * TILE_SIZE,
    };
  }

  tileAtPixel(run, px, py) {
    return {
      x: Math.floor(px / TILE_SIZE + this.cameraX),
      y: Math.floor(py / TILE_SIZE + this.cameraY),
    };
  }

  updateCamera(run, snap) {
    const viewW = this.canvas.width / TILE_SIZE;
    const viewH = this.canvas.height / TILE_SIZE;
    const targetX = clamp(run.player.x - viewW / 2, 0, Math.max(0, run.maze.cols - viewW));
    const targetY = clamp(run.player.y - viewH / 2, 0, Math.max(0, run.maze.rows - viewH));
    if (snap) {
      this.cameraX = targetX;
      this.cameraY = targetY;
    } else {
      this.cameraX += (targetX - this.cameraX) * 0.12;
      this.cameraY += (targetY - this.cameraY) * 0.12;
    }
  }

  lightAt(run, x, y) {
    const dist = Math.hypot(x - run.player.x, y - run.player.y);
    const radius = lightRadius(run);
    return clamp(1.12 - dist / (radius + 1.15), 0, 1);
  }

  draw(run, wardens, particles, time, clickRoute) {
    const { ctx, canvas } = this;
    const maze = run.maze;
    const palette = run.level.palette;
    ctx.fillStyle = palette.sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const x0 = Math.max(0, Math.floor(this.cameraX) - 1);
    const y0 = Math.max(0, Math.floor(this.cameraY) - 1);
    const x1 = Math.min(maze.cols - 1, Math.ceil(this.cameraX + canvas.width / TILE_SIZE) + 1);
    const y1 = Math.min(maze.rows - 1, Math.ceil(this.cameraY + canvas.height / TILE_SIZE) + 1);

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        this.drawTile(run, x, y, time);
      }
    }
    this.drawThreadTrail(run);
    if (clickRoute && clickRoute.length) this.drawClickRoute(run, clickRoute);
    this.drawPickups(run, time);
    this.drawExitGate(run, time);
    for (const gate of maze.gates) this.drawVineGate(run, gate, time);
    for (const warden of wardens) this.drawWarden(run, warden, time);
    this.drawKeeper(run, time);
    particles.drawMotes(ctx, (x, y) => this.project(run, x, y), TILE_SIZE, time,
      (x, y) => this.lightAt(run, x, y));
    particles.drawSparks(ctx, (x, y) => this.project(run, x, y), TILE_SIZE);
    this.drawLanternGlow(run, time);
    if (run.elapsed < run.compassUntil) this.drawCompassArrow(run, time);
    this.drawVignette(run);
  }

  shadeFor(run, x, y) {
    const light = this.lightAt(run, x + 0.5, y + 0.5);
    const explored = run.explored.has(tileKey(x, y));
    const compass = run.compassReveal.has(tileKey(x, y));
    let brightness = light;
    if (explored) brightness = Math.max(brightness, 0.52);
    if (compass) brightness = Math.max(brightness, 0.42);
    return { light, explored, compass, brightness };
  }

  drawTile(run, x, y, time) {
    const { ctx } = this;
    const maze = run.maze;
    const palette = run.level.palette;
    const point = this.project(run, x, y);
    const size = TILE_SIZE;
    const shade = this.shadeFor(run, x, y);
    const isWall = maze.tiles[y * maze.cols + x] === TILE.WALL;
    const variation = tileHash(x, y, run.levelIndex + 3);

    if (!shade.explored && !shade.compass && shade.light < 0.05) {
      // Unexplored hedge is night, but its silhouette still reads:
      // the maze is always visible, the map is what fills in.
      ctx.fillStyle = isWall ? "#16301f" : "#12241a";
      ctx.fillRect(point.x, point.y, size + 1, size + 1);
      if (isWall) {
        ctx.fillStyle = "rgba(66, 124, 86, 0.5)";
        roundRect(ctx, point.x + 3, point.y + 1, size - 6, size - 5, 12);
        ctx.fill();
        ctx.fillStyle = "rgba(140, 200, 150, 0.13)";
        ctx.beginPath();
        ctx.arc(point.x + size * (0.3 + variation * 0.4), point.y + size * 0.36, size * 0.17, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (isWall) {
      ctx.fillStyle = palette.hedgeDark;
      ctx.fillRect(point.x, point.y, size + 1, size + 1);
      const inset = 2 + variation * 2;
      ctx.fillStyle = palette.hedge;
      roundRect(ctx, point.x + inset, point.y + inset - 2, size - inset * 2, size - inset * 2 + 2, 11);
      ctx.fill();
      // Leafy crown: overlapping puffs, lighter toward the lantern.
      for (let i = 0; i < 4; i++) {
        const hx = tileHash(x * 4 + i, y, 11);
        const hy = tileHash(x, y * 4 + i, 17);
        ctx.fillStyle = i % 2 ? "rgba(255,255,220,0.10)" : "rgba(0,0,0,0.16)";
        ctx.beginPath();
        ctx.arc(point.x + size * (0.22 + hx * 0.56), point.y + size * (0.2 + hy * 0.5),
          size * (0.16 + hx * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
      if (variation > 0.86) {
        ctx.fillStyle = "#ffd9e8";
        ctx.beginPath();
        ctx.arc(point.x + size * 0.68, point.y + size * 0.3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = (x + y) % 2 ? palette.floor : palette.floorAlt;
      ctx.fillRect(point.x, point.y, size + 1, size + 1);
      ctx.strokeStyle = "rgba(0,0,0,0.28)";
      ctx.lineWidth = 1;
      ctx.strokeRect(point.x + 0.5, point.y + 0.5, size - 1, size - 1);
      if (variation > 0.55) {
        ctx.fillStyle = "rgba(140, 190, 120, 0.20)";
        ctx.beginPath();
        ctx.ellipse(point.x + size * (0.25 + variation * 0.5), point.y + size * 0.72,
          size * 0.17, size * 0.08, variation, 0, Math.PI * 2);
        ctx.fill();
      }
      const thorn = maze.thorns.some((item) => item.x === x && item.y === y);
      if (thorn) this.drawThorns(point, size, variation);
      if (x === maze.start.x && y === maze.start.y) {
        ctx.fillStyle = "rgba(127, 231, 220, 0.9)";
        ctx.font = "700 11px Trebuchet MS, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("START", point.x + size / 2, point.y + size - 5);
      }
    }

    if (shade.compass && !shade.explored) {
      ctx.strokeStyle = "rgba(127, 231, 220, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(point.x + 2, point.y + 2, size - 4, size - 4);
    }
    const darkness = 1 - shade.brightness;
    if (darkness > 0.02) {
      ctx.fillStyle = "rgba(3, 9, 15," + (darkness * 0.82).toFixed(3) + ")";
      ctx.fillRect(point.x, point.y, size + 1, size + 1);
    }
  }

  drawThorns(point, size, variation) {
    const { ctx } = this;
    ctx.strokeStyle = "#7a2e35";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const bx = point.x + size * (0.18 + i * 0.16);
      const sway = (tileHash(i, Math.floor(variation * 90), 5) - 0.5) * 8;
      ctx.beginPath();
      ctx.moveTo(bx, point.y + size - 4);
      ctx.quadraticCurveTo(bx + sway, point.y + size * 0.55, bx + sway * 1.6, point.y + size * 0.2);
      ctx.stroke();
      ctx.fillStyle = "#c94f5e";
      ctx.beginPath();
      ctx.arc(bx + sway * 1.6, point.y + size * 0.2, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawThreadTrail(run) {
    if (!run.threadMarks.length) return;
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = "rgba(127, 231, 220, 0.85)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    run.threadMarks.forEach((mark, index) => {
      const point = this.project(run, mark.x + 0.5, mark.y + 0.5);
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    for (const mark of run.threadMarks) {
      const point = this.project(run, mark.x + 0.5, mark.y + 0.5);
      ctx.fillStyle = "#0d2b2e";
      ctx.strokeStyle = "#7fe7dc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#d9fffa";
      ctx.font = "800 12px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(mark.order), point.x, point.y + 0.5);
    }
    ctx.restore();
  }

  drawClickRoute(run, route) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = "rgba(255, 243, 196, 0.75)";
    for (const cell of route) {
      const point = this.project(run, cell.x + 0.5, cell.y + 0.5);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawPickups(run, time) {
    const { ctx } = this;
    const maze = run.maze;
    for (const firefly of maze.fireflies) {
      if (firefly.taken) continue;
      const bobY = Math.sin(time * 2.4 + firefly.phase) * 0.09;
      const point = this.project(run, firefly.x + 0.5, firefly.y + 0.5 + bobY);
      const light = Math.max(this.lightAt(run, firefly.x + 0.5, firefly.y + 0.5),
        run.explored.has(tileKey(firefly.x, firefly.y)) ? 0.55 : 0);
      if (light <= 0.04) continue;
      const pulse = 0.75 + 0.25 * Math.sin(time * 5 + firefly.phase);
      const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, 20 * pulse);
      glow.addColorStop(0, "rgba(255, 233, 150," + (0.85 * light).toFixed(3) + ")");
      glow.addColorStop(1, "rgba(255, 233, 150, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 20 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff3b0";
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(point.x - 7, point.y - 5);
      ctx.quadraticCurveTo(point.x, point.y - 11, point.x + 7, point.y - 5);
      ctx.stroke();
    }
    for (const key of maze.keys) {
      if (key.taken) continue;
      const point = this.project(run, key.x + 0.5, key.y + 0.5 + Math.sin(time * 3) * 0.05);
      const known = run.explored.has(tileKey(key.x, key.y)) || run.compassReveal.has(tileKey(key.x, key.y));
      if (!known && this.lightAt(run, key.x + 0.5, key.y + 0.5) < 0.1) continue;
      drawBrassKey(ctx, point.x, point.y, 1, time);
    }
    for (const refill of maze.refills) {
      if (refill.taken) continue;
      const point = this.project(run, refill.x + 0.5, refill.y + 0.5);
      if (this.lightAt(run, refill.x + 0.5, refill.y + 0.5) < 0.08
        && !run.explored.has(tileKey(refill.x, refill.y))) continue;
      drawRefillBadge(ctx, point.x, point.y, refill.kind);
    }
  }

  drawExitGate(run, time) {
    const { ctx } = this;
    const exit = run.maze.exit;
    const point = this.project(run, exit.x + 0.5, exit.y + 0.5);
    const size = TILE_SIZE;
    // Pillar of dawn light, visible over the hedges from afar.
    const pillar = ctx.createLinearGradient(point.x, point.y - size * 3.4, point.x, point.y + size * 0.5);
    pillar.addColorStop(0, "rgba(255, 207, 92, 0)");
    pillar.addColorStop(1, "rgba(255, 207, 92, 0.34)");
    ctx.fillStyle = pillar;
    ctx.fillRect(point.x - size * 0.34, point.y - size * 3.4, size * 0.68, size * 3.9);

    const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, size * 1.25);
    glow.addColorStop(0, "rgba(255, 220, 130, 0.75)");
    glow.addColorStop(1, "rgba(255, 220, 130, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(point.x, point.y, size * 1.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.fillStyle = "#3a2a05";
    roundRect(ctx, -size * 0.36, -size * 0.46, size * 0.72, size * 0.92, 16);
    ctx.fill();
    const doorGlow = ctx.createLinearGradient(0, -size * 0.46, 0, size * 0.46);
    doorGlow.addColorStop(0, "#ffe9a3");
    doorGlow.addColorStop(1, "#f2a93c");
    ctx.fillStyle = doorGlow;
    roundRect(ctx, -size * 0.27, -size * 0.38, size * 0.54, size * 0.8, 13);
    ctx.fill();
    ctx.strokeStyle = "#8a5a10";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.38);
    ctx.lineTo(0, size * 0.42);
    ctx.stroke();
    ctx.fillStyle = "#5c3d08";
    ctx.beginPath();
    ctx.arc(-size * 0.09, 0, 3, 0, Math.PI * 2);
    ctx.arc(size * 0.09, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    // Sun crest and EXIT banner, readable when shrunk.
    ctx.fillStyle = "#ffcf5c";
    ctx.strokeStyle = "#8a5a10";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -size * 0.52, size * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#3a2a05";
    ctx.font = "900 13px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("EXIT", 0, size * 0.62);
    ctx.restore();
  }

  drawVineGate(run, gate, time) {
    const { ctx } = this;
    const point = this.project(run, gate.x + 0.5, gate.y + 0.5);
    const size = TILE_SIZE;
    const light = Math.max(this.lightAt(run, gate.x + 0.5, gate.y + 0.5),
      run.explored.has(tileKey(gate.x, gate.y)) ? 0.5 : 0);
    if (light <= 0.04) return;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.65 * light;
    ctx.translate(point.x, point.y);
    if (gate.open) {
      ctx.strokeStyle = "rgba(90, 60, 30, 0.8)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-size * 0.42, size * 0.42);
      ctx.lineTo(-size * 0.42, -size * 0.3);
      ctx.moveTo(size * 0.42, size * 0.42);
      ctx.lineTo(size * 0.42, -size * 0.3);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.fillStyle = "#4a3220";
    roundRect(ctx, -size * 0.44, -size * 0.44, size * 0.88, size * 0.88, 7);
    ctx.fill();
    ctx.strokeStyle = "#6e4a2a";
    ctx.lineWidth = 5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * size * 0.26, -size * 0.4);
      ctx.lineTo(i * size * 0.26, size * 0.4);
      ctx.stroke();
    }
    ctx.strokeStyle = "#3f7a4a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-size * 0.44, size * 0.3);
    ctx.bezierCurveTo(-size * 0.1, -size * 0.35, size * 0.15, size * 0.35, size * 0.44, -size * 0.28);
    ctx.stroke();
    // Brass padlock.
    ctx.fillStyle = "#ffcf5c";
    roundRect(ctx, -9, -2, 18, 16, 4);
    ctx.fill();
    ctx.strokeStyle = "#c98f1d";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(0, -3, 7, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#5c3d08";
    ctx.beginPath();
    ctx.arc(0, 6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawWarden(run, warden, time) {
    const { ctx } = this;
    const point = this.project(run, warden.x, warden.y);
    const light = Math.max(this.lightAt(run, warden.x, warden.y),
      warden.state === "chase" ? 0.75 : 0);
    if (light <= 0.05) {
      // Two red eyes in the dark are warning enough.
      ctx.fillStyle = "rgba(255, 110, 90, 0.8)";
      ctx.beginPath();
      ctx.arc(point.x - 6, point.y - 4, 2.4, 0, Math.PI * 2);
      ctx.arc(point.x + 6, point.y - 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const flap = Math.sin(warden.flapPhase) * 0.5;
    ctx.save();
    ctx.translate(point.x, point.y + Math.sin(time * 3 + warden.id) * 2);
    ctx.scale(warden.facing, 1);
    ctx.globalAlpha = 0.45 + 0.55 * light;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(0, 17, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wings.
    ctx.fillStyle = "#5a4a7a";
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.5 + flap * 0.55));
      ctx.beginPath();
      ctx.ellipse(side * 17, -2, 15, 7, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Body and belly.
    ctx.fillStyle = "#6e5a94";
    ctx.beginPath();
    ctx.ellipse(0, 0, 14.5, 16.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#cbb8e8";
    ctx.beginPath();
    ctx.ellipse(0, 6, 9, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ear tufts and stern brows.
    ctx.fillStyle = "#4c3a6e";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 6, -13);
      ctx.lineTo(side * 13, -21);
      ctx.lineTo(side * 13.5, -9);
      ctx.closePath();
      ctx.fill();
    }
    // Eyes: amber on patrol, red on the hunt.
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#fff6e0";
      ctx.beginPath();
      ctx.arc(side * 6, -5, 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = warden.state === "chase" ? "#e23b2e" : "#e8a13c";
      ctx.beginPath();
      ctx.arc(side * 6 + 1.5, -5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1c1428";
      ctx.beginPath();
      ctx.arc(side * 6 + 1.5, -5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#382a52";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-11, -12);
    ctx.lineTo(-2, -9.5);
    ctx.moveTo(11, -12);
    ctx.lineTo(2, -9.5);
    ctx.stroke();
    // Beak and talons.
    ctx.fillStyle = "#f2a93c";
    ctx.beginPath();
    ctx.moveTo(-3.4, 0);
    ctx.lineTo(3.4, 0);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f2a93c";
    ctx.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 6, 15);
      ctx.lineTo(side * 6, 19);
      ctx.stroke();
    }
    if (warden.state === "chase") {
      ctx.fillStyle = "#ff8a7a";
      ctx.font = "900 17px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", 0, -27);
    }
    ctx.restore();
  }

  drawKeeper(run, time) {
    const { ctx } = this;
    const player = run.player;
    const point = this.project(run, player.x, player.y);
    const bob = player.moving ? Math.abs(Math.sin(player.walkCycle)) * 3.2 : Math.sin(time * 2.2) * 1.1;
    ctx.save();
    ctx.translate(point.x, point.y - bob);
    ctx.scale(1.22, 1.22);
    if (player.hurtFlash > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(0, 17 + bob, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(player.facing, 1);
    // Cloak.
    ctx.fillStyle = "#b8573f";
    ctx.beginPath();
    ctx.moveTo(-11, 16);
    ctx.quadraticCurveTo(-13, -6, -5, -12);
    ctx.lineTo(7, -12);
    ctx.quadraticCurveTo(13, -4, 11, 16);
    ctx.quadraticCurveTo(0, 11, -11, 16);
    ctx.fill();
    ctx.fillStyle = "#d97757";
    ctx.beginPath();
    ctx.ellipse(1, 3, 7.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Scarf and face.
    ctx.fillStyle = "#ffd9a0";
    ctx.beginPath();
    ctx.arc(1, -13, 8.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2e7d74";
    roundRect(ctx, -7, -7.5, 16, 5.5, 2.6);
    ctx.fill();
    ctx.fillStyle = "#263238";
    ctx.beginPath();
    ctx.arc(5.4, -13.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a5a3c";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(4.6, -10.6, 3, 0.25, 1.25);
    ctx.stroke();
    // Pointed keeper hat with a firefly pin.
    ctx.fillStyle = "#2e5a4a";
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.quadraticCurveTo(0, -24, 4, -36);
    ctx.quadraticCurveTo(8, -24, 12, -18);
    ctx.quadraticCurveTo(0, -14.5, -11, -18);
    ctx.fill();
    ctx.fillStyle = "#ffcf5c";
    ctx.beginPath();
    ctx.arc(6.5, -25, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // The lantern, held ahead.
    const swing = player.moving ? Math.sin(player.walkCycle) * 2.4 : Math.sin(time * 2) * 1.2;
    ctx.strokeStyle = "#5c3d08";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(16 + swing, 3);
    ctx.stroke();
    const lanternX = 17 + swing;
    const lanternY = 9;
    const glow = ctx.createRadialGradient(lanternX, lanternY, 0, lanternX, lanternY, 30);
    glow.addColorStop(0, "rgba(255, 220, 130, 0.9)");
    glow.addColorStop(1, "rgba(255, 220, 130, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3a2a05";
    roundRect(ctx, lanternX - 6, lanternY - 8, 12, 16, 3);
    ctx.fill();
    ctx.fillStyle = "#ffe9a3";
    roundRect(ctx, lanternX - 3.6, lanternY - 5, 7.2, 10, 2);
    ctx.fill();
    ctx.restore();
  }

  drawLanternGlow(run, time) {
    const { ctx } = this;
    const point = this.project(run, run.player.x, run.player.y);
    const radius = lightRadius(run) * TILE_SIZE;
    const flicker = 1 + Math.sin(time * 9.3) * 0.012 + Math.sin(time * 23.7) * 0.008;
    const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius * flicker);
    glow.addColorStop(0, "rgba(255, 214, 120, 0.20)");
    glow.addColorStop(0.55, "rgba(255, 190, 90, 0.07)");
    glow.addColorStop(1, "rgba(255, 190, 90, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(point.x - radius, point.y - radius, radius * 2, radius * 2);
    if (run.elapsed < run.flareUntil) {
      ctx.strokeStyle = "rgba(255, 220, 130, 0.5)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  drawCompassArrow(run, time) {
    const { ctx } = this;
    const point = this.project(run, run.player.x, run.player.y);
    const bearing = compassBearing(run);
    const orbit = 58 + Math.sin(time * 4) * 4;
    const ax = point.x + Math.cos(bearing) * orbit;
    const ay = point.y + Math.sin(bearing) * orbit;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(bearing);
    ctx.fillStyle = "#7fe7dc";
    ctx.strokeStyle = "#0d2b2e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#d9fffa";
    ctx.font = "800 13px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GATE", ax, ay - 18);
  }

  drawVignette(run) {
    const { ctx, canvas } = this;
    const point = this.project(run, run.player.x, run.player.y);
    const gradient = ctx.createRadialGradient(
      point.x, point.y, canvas.height * 0.34,
      point.x, point.y, canvas.height * 0.86);
    gradient.addColorStop(0, "rgba(2, 6, 10, 0)");
    gradient.addColorStop(1, "rgba(2, 6, 10, 0.52)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (run.player.hurtFlash > 0) {
      ctx.fillStyle = "rgba(226, 59, 46," + Math.min(0.3, run.player.hurtFlash * 0.3).toFixed(3) + ")";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
}

export function drawBrassKey(ctx, x, y, scale, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 2.2) * 0.22 - 0.5);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
  glow.addColorStop(0, "rgba(255, 207, 92, 0.65)");
  glow.addColorStop(1, "rgba(255, 207, 92, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffcf5c";
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.arc(-7, 0, 6.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(15, 0);
  ctx.moveTo(10, 0);
  ctx.lineTo(10, 6.5);
  ctx.moveTo(15, 0);
  ctx.lineTo(15, 8);
  ctx.stroke();
  ctx.restore();
}

export function drawRefillBadge(ctx, x, y, kind) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(13, 32, 24, 0.92)";
  ctx.strokeStyle = kind === "oil" ? "#ffcf5c" : kind === "thread" ? "#7fe7dc" : "#a8c8ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (kind === "oil") {
    ctx.fillStyle = "#ffcf5c";
    roundRect(ctx, -4.5, -3, 9, 11, 3);
    ctx.fill();
    ctx.fillRect(-2, -8, 4, 5);
  } else if (kind === "thread") {
    ctx.strokeStyle = "#7fe7dc";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0.4, Math.PI * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5, 5);
    ctx.quadraticCurveTo(11, 8, 8, 12);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#a8c8ff";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(3.4, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-3.4, 0);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
