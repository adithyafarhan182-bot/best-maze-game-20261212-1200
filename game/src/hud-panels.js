// Sidebar HUD and overlay cards: the timed, counted run at a
// glance, tool buttons, and the start / pause / level-clear cards.

import { LEVELS, formatClock, formatPar, levelTitle } from "./level-design.js";
import { exploredShare, runClock } from "./game-state.js";

export class HudPanels {
  constructor(hooks) {
    this.hooks = hooks;
    this.el = {};
    for (const id of [
      "level-label", "timer-value", "par-label", "steps-value", "score-value",
      "fireflies-value", "keys-value", "thread-count", "compass-count",
      "flare-count", "stamina-fill", "map-percent", "toast", "overlay",
      "tool-thread", "tool-compass", "tool-flare",
    ]) {
      this.el[id] = document.getElementById(id);
    }
    this.el["tool-thread"].addEventListener("click", () => hooks.onTool("thread"));
    this.el["tool-compass"].addEventListener("click", () => hooks.onTool("compass"));
    this.el["tool-flare"].addEventListener("click", () => hooks.onTool("flare"));
    this.toastUntil = 0;
  }

  update(run, time) {
    this.el["level-label"].textContent = levelTitle(run.levelIndex);
    this.el["timer-value"].textContent = formatClock(runClock(run));
    const overPar = runClock(run) > run.level.parSeconds;
    this.el["timer-value"].style.color = overPar ? "#ffb59a" : "#fff7e0";
    this.el["par-label"].textContent = overPar
      ? "par " + formatPar(run.level.parSeconds) + " passed · finish for the base score"
      : "par " + formatPar(run.level.parSeconds) + " · beat it for bonus";
    this.el["steps-value"].textContent = String(run.steps);
    this.el["score-value"].textContent = run.score.toLocaleString("en-US");
    this.el["fireflies-value"].textContent =
      run.firefliesFound + " / " + run.maze.fireflies.length;
    this.el["keys-value"].textContent = String(run.keysHeld);
    this.el["thread-count"].textContent = String(run.tools.thread);
    this.el["compass-count"].textContent = String(run.tools.compass);
    this.el["flare-count"].textContent = String(run.tools.flare);
    this.el["tool-thread"].classList.toggle("empty", run.tools.thread <= 0);
    this.el["tool-compass"].classList.toggle("empty", run.tools.compass <= 0);
    this.el["tool-flare"].classList.toggle("empty", run.tools.flare <= 0);
    this.el["tool-compass"].classList.toggle("active", run.elapsed < run.compassUntil);
    this.el["tool-flare"].classList.toggle("active", run.elapsed < run.flareUntil);
    this.el["stamina-fill"].style.width = Math.round(run.player.stamina * 100) + "%";
    this.el["map-percent"].textContent =
      Math.round(exploredShare(run) * 100) + "% explored";

    if (run.message && run.elapsed < run.messageUntil) {
      this.el.toast.textContent = run.message;
      this.el.toast.classList.add("show");
    } else {
      this.el.toast.classList.remove("show");
    }
    void time;
  }

  hideOverlay() {
    this.el.overlay.classList.remove("show");
    this.el.overlay.innerHTML = "";
  }

  showStart(onPickLevel) {
    const cards = LEVELS.map((level, index) =>
      '<button class="level-pick" data-level="' + index + '"><b>' + (index + 1) + "</b>"
      + level.name + "<br>" + level.cols + "×" + level.rows
      + (level.sentries ? " · " + level.sentries + " owls" : "")
      + (level.gates ? " · " + level.gates + " gates" : "")
      + "</button>").join("");
    this.el.overlay.innerHTML =
      '<div class="overlay-card">'
      + "<h2>Firefly Hollow</h2>"
      + "<h3>The Lantern Keeper's Labyrinth</h3>"
      + "<p>Eight hedge gardens stand between you and the dawn. "
      + "Your lantern teaches the map as you walk; the <b>golden gate</b> is always marked, "
      + "but the way to it is not.</p>"
      + "<p>Dead ends hide fireflies and brass keys. Vine gates need those keys. "
      + "Owl wardens patrol the corridors — sprint and they will hear you. "
      + "Lay <b>glow thread</b> to mark your way back, ping the <b>compass</b> to sketch "
      + "the gate's neighbourhood, and spend a <b>flare</b> when the dark closes in.</p>"
      + '<div class="level-grid">' + cards + "</div>"
      + '<button class="big-button" id="start-first">Begin at Level 1</button>'
      + "<p>WASD / arrows or click to walk · Shift sprint · T thread · C compass · F flare</p>"
      + "</div>";
    this.el.overlay.classList.add("show");
    this.el.overlay.querySelectorAll(".level-pick").forEach((button) => {
      button.addEventListener("click", () => onPickLevel(Number(button.dataset.level)));
    });
    this.el.overlay.querySelector("#start-first")
      .addEventListener("click", () => onPickLevel(0));
  }

  showPause(onResume, onRestart, onMenu) {
    this.el.overlay.innerHTML =
      '<div class="overlay-card"><h2>Paused</h2>'
      + "<h3>The fireflies wait with you.</h3>"
      + '<button class="big-button" id="pause-resume">Keep walking</button>'
      + '<button class="big-button secondary" id="pause-restart">Restart garden</button>'
      + '<button class="big-button secondary" id="pause-menu">All gardens</button>'
      + "</div>";
    this.el.overlay.classList.add("show");
    this.el.overlay.querySelector("#pause-resume").addEventListener("click", onResume);
    this.el.overlay.querySelector("#pause-restart").addEventListener("click", onRestart);
    this.el.overlay.querySelector("#pause-menu").addEventListener("click", onMenu);
  }

  showLevelClear(run, hasNext, onNext, onReplay, onMenu) {
    const result = run.result;
    const stars = [1, 2, 3].map((n) =>
      n <= result.stars ? "★" : '<span class="dim">★</span>').join("");
    const rows = [
      ["Time", formatClock(result.clock) + "  (par " + formatPar(run.level.parSeconds) + ")"],
      ["Steps taken", String(run.steps)],
      ["Fireflies", run.firefliesFound + " / " + run.maze.fireflies.length
        + (result.allFireflies ? "  · all of them!" : "")],
      ["Map explored", Math.round(exploredShare(run) * 100) + "%"],
      ["Run score", result.baseScore.toLocaleString("en-US")],
      ["Golden gate", "+" + result.finishBase],
      ["Par bonus", "+" + result.parBonus.toLocaleString("en-US")],
      ["Map bonus", "+" + result.mapBonus],
    ];
    if (result.fireflyBonus) rows.push(["Every firefly", "+" + result.fireflyBonus]);
    const table = rows.map(([label, value]) =>
      "<tr><td>" + label + "</td><td>" + value + "</td></tr>").join("")
      + '<tr class="total"><td>Total</td><td>' + result.total.toLocaleString("en-US") + "</td></tr>";
    this.el.overlay.innerHTML =
      '<div class="overlay-card"><h2>Level Clear!</h2>'
      + "<h3>" + run.level.name + " · the dawn is one garden closer</h3>"
      + '<div class="stars">' + stars + "</div>"
      + '<table class="score-table">' + table + "</table>"
      + (hasNext
        ? '<button class="big-button" id="clear-next">Next garden →</button>'
        : '<button class="big-button" id="clear-next">Dawn reached — play again</button>')
      + '<button class="big-button secondary" id="clear-replay">Replay</button>'
      + '<button class="big-button secondary" id="clear-menu">All gardens</button>'
      + "</div>";
    this.el.overlay.classList.add("show");
    this.el.overlay.querySelector("#clear-next").addEventListener("click", onNext);
    this.el.overlay.querySelector("#clear-replay").addEventListener("click", onReplay);
    this.el.overlay.querySelector("#clear-menu").addEventListener("click", onMenu);
  }
}
