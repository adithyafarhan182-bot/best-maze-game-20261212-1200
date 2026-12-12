// Lightweight canvas particles: pickup bursts, gate sparkles,
// drifting ambient motes, and the keeper's lantern trail.

export class ParticleField {
  constructor() {
    this.sparks = [];
    this.motes = [];
  }

  burst(x, y, count, color, speed) {
    if (this.sparks.length > 420) this.sparks.splice(0, this.sparks.length - 420);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (0.4 + Math.random() * 0.9) * (speed || 1.6);
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 0.5,
        life: 0,
        span: 0.45 + Math.random() * 0.55,
        size: 0.035 + Math.random() * 0.055,
        color,
      });
    }
  }

  ring(x, y, color) {
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      this.sparks.push({
        x: x + Math.cos(angle) * 0.25,
        y: y + Math.sin(angle) * 0.25,
        vx: Math.cos(angle) * 2.1,
        vy: Math.sin(angle) * 2.1,
        life: 0,
        span: 0.7,
        size: 0.05,
        color,
      });
    }
  }

  seedMotes(cols, rows, count) {
    this.motes = [];
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: Math.random() * cols,
        y: Math.random() * rows,
        phase: Math.random() * Math.PI * 2,
        drift: 0.08 + Math.random() * 0.16,
      });
    }
  }

  update(dt, time) {
    for (const spark of this.sparks) {
      spark.life += dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vx *= 0.92;
      spark.vy = spark.vy * 0.92 - 0.35 * dt;
    }
    this.sparks = this.sparks.filter((spark) => spark.life < spark.span);
    for (const mote of this.motes) {
      mote.x += Math.sin(time * 0.4 + mote.phase) * mote.drift * dt;
      mote.y += Math.cos(time * 0.31 + mote.phase * 1.7) * mote.drift * dt;
    }
  }

  drawSparks(ctx, project, tileSize) {
    for (const spark of this.sparks) {
      const fade = 1 - spark.life / spark.span;
      const point = project(spark.x, spark.y);
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      ctx.arc(point.x, point.y, Math.max(1, spark.size * tileSize), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawMotes(ctx, project, tileSize, time, lightAt) {
    for (const mote of this.motes) {
      const glow = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.3 + mote.phase));
      const lit = lightAt(mote.x, mote.y);
      if (lit <= 0.03) continue;
      const point = project(mote.x, mote.y);
      ctx.globalAlpha = 0.75 * glow * lit;
      ctx.fillStyle = "#ffe9a3";
      ctx.beginPath();
      ctx.arc(point.x, point.y, Math.max(1.2, 0.045 * tileSize), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
