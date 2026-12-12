// The hollow map: blank night at first, filling in corridor by
// corridor as the lantern explores. The golden gate is always
// marked; keys, fireflies and owls appear once you have seen them.

import { TILE } from "./maze-generator.js";
import { exploredShare } from "./game-state.js";
import { tileKey } from "./pathfinding.js";

export class MinimapRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  }

  draw(run, wardens, time) {
    const { ctx, canvas } = this;
    const maze = run.maze;
    ctx.fillStyle = "#08130d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cell = Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
    const offsetX = (canvas.width - cell * maze.cols) / 2;
    const offsetY = (canvas.height - cell * maze.rows) / 2;
    const px = (x) => offsetX + x * cell;
    const py = (y) => offsetY + y * cell;

    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const key = tileKey(x, y);
        const explored = run.explored.has(key);
        const compass = run.compassReveal.has(key);
        if (!explored && !compass) {
          ctx.fillStyle = "#0a1710";
          ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
          continue;
        }
        const isWall = maze.tiles[y * maze.cols + x] === TILE.WALL;
        if (isWall) {
          ctx.fillStyle = compass && !explored ? "#1d3a3a" : "#27563c";
        } else {
          ctx.fillStyle = compass && !explored ? "#3d6e6a" : "#c9b98a";
        }
        ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
      }
    }

    // Thread trail across the map.
    if (run.threadMarks.length > 1) {
      ctx.strokeStyle = "rgba(127, 231, 220, 0.9)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      run.threadMarks.forEach((mark, index) => {
        const x = px(mark.x + 0.5);
        const y = py(mark.y + 0.5);
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const mark of run.threadMarks) {
      ctx.fillStyle = "#7fe7dc";
      ctx.beginPath();
      ctx.arc(px(mark.x + 0.5), py(mark.y + 0.5), Math.max(2.2, cell * 0.24), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const thorn of maze.thorns) {
      if (!run.explored.has(tileKey(thorn.x, thorn.y))) continue;
      ctx.fillStyle = "#c94f5e";
      ctx.fillRect(px(thorn.x + 0.3), py(thorn.y + 0.3), cell * 0.4, cell * 0.4);
    }
    for (const firefly of maze.fireflies) {
      if (firefly.taken || !run.explored.has(tileKey(firefly.x, firefly.y))) continue;
      ctx.fillStyle = "#ffe97a";
      ctx.beginPath();
      ctx.arc(px(firefly.x + 0.5), py(firefly.y + 0.5), Math.max(2, cell * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const gate of maze.gates) {
      if (!run.explored.has(tileKey(gate.x, gate.y))) continue;
      ctx.fillStyle = gate.open ? "#8a6a3a" : "#6e4a2a";
      ctx.fillRect(px(gate.x + 0.12), py(gate.y + 0.12), cell * 0.76, cell * 0.76);
      if (!gate.open) {
        ctx.fillStyle = "#ffcf5c";
        ctx.beginPath();
        ctx.arc(px(gate.x + 0.5), py(gate.y + 0.5), Math.max(2, cell * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const key of maze.keys) {
      if (key.taken) continue;
      const known = run.explored.has(tileKey(key.x, key.y)) || run.compassReveal.has(tileKey(key.x, key.y));
      if (!known) continue;
      const pulse = 1 + Math.sin(time * 5) * 0.25;
      ctx.fillStyle = "#ffb63c";
      ctx.strokeStyle = "#5c3d08";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px(key.x + 0.5), py(key.y + 0.5), Math.max(3, cell * 0.3) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Start marker.
    ctx.fillStyle = "#7fe7dc";
    ctx.fillRect(px(maze.start.x + 0.22), py(maze.start.y + 0.22), cell * 0.56, cell * 0.56);

    // The golden gate: always marked, pulsing, worth finding.
    const exitX = px(maze.exit.x + 0.5);
    const exitY = py(maze.exit.y + 0.5);
    const pulse = 1 + Math.sin(time * 4.2) * 0.18;
    const halo = ctx.createRadialGradient(exitX, exitY, 0, exitX, exitY, cell * 1.7 * pulse);
    halo.addColorStop(0, "rgba(255, 207, 92, 0.8)");
    halo.addColorStop(1, "rgba(255, 207, 92, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(exitX, exitY, cell * 1.7 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffcf5c";
    ctx.strokeStyle = "#8a5a10";
    ctx.lineWidth = 1.6;
    const gateSize = Math.max(7, cell * 0.92);
    ctx.fillRect(exitX - gateSize / 2, exitY - gateSize / 2, gateSize, gateSize);
    ctx.strokeRect(exitX - gateSize / 2, exitY - gateSize / 2, gateSize, gateSize);

    for (const warden of wardens) {
      const known = run.explored.has(tileKey(Math.floor(warden.x), Math.floor(warden.y)))
        || warden.state === "chase";
      if (!known) continue;
      ctx.fillStyle = warden.state === "chase" ? "#ff5a45" : "#c96a5e";
      ctx.beginPath();
      ctx.arc(px(warden.x), py(warden.y), Math.max(3, cell * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }

    // The keeper, ringed in lantern light.
    const keeperX = px(run.player.x);
    const keeperY = py(run.player.y);
    ctx.strokeStyle = "rgba(255, 243, 196, 0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(keeperX, keeperY, Math.max(5, cell * 0.52), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(keeperX, keeperY, Math.max(3.2, cell * 0.32), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(46, 74, 56, 0.9)";
    ctx.lineWidth = 2;
    ctx.strokeRect(offsetX, offsetY, cell * maze.cols, cell * maze.rows);
    if (run.elapsed < run.compassUntil) {
      ctx.strokeStyle = "rgba(127, 231, 220," + (0.45 + 0.35 * Math.sin(time * 6)).toFixed(3) + ")";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(offsetX + 1.5, offsetY + 1.5, cell * maze.cols - 3, cell * maze.rows - 3);
    }
    return exploredShare(run);
  }
}
