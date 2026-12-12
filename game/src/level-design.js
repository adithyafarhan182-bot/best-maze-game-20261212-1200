// The eight gardens of Firefly Hollow. Each one is harder for a
// stated reason: a bigger hedge, a shorter lantern reach, more
// owl wardens, more locked vine gates, denser thorns.

export const LEVELS = [
  {
    name: "Firefly Gate",
    cols: 15, rows: 11, parSeconds: 45,
    sentries: 0, gates: 0, fireflies: 6, thorns: 2,
    lanternRadius: 3.6, braid: 0.10, sentrySpeed: 1.55,
    thread: 6, compass: 3, flare: 2,
    palette: { hedge: "#2c6e46", hedgeDark: "#1d4d30", floor: "#3a4a3a", floorAlt: "#33422f", sky: "#0d2018" },
    lesson: "Follow the glow. The golden gate is always marked on your map.",
  },
  {
    name: "Mothlight Rows",
    cols: 17, rows: 13, parSeconds: 60,
    sentries: 1, gates: 0, fireflies: 8, thorns: 4,
    lanternRadius: 3.4, braid: 0.12, sentrySpeed: 1.65,
    thread: 6, compass: 3, flare: 2,
    palette: { hedge: "#2a6a52", hedgeDark: "#1a4836", floor: "#3c4a3c", floorAlt: "#34402f", sky: "#0c1f1a" },
    lesson: "An owl warden patrols here. Sprinting is fast, but owls hear it.",
  },
  {
    name: "Owlwatch Hedges",
    cols: 21, rows: 15, parSeconds: 85,
    sentries: 2, gates: 1, fireflies: 12, thorns: 6,
    lanternRadius: 3.25, braid: 0.14, sentrySpeed: 1.78,
    thread: 7, compass: 3, flare: 2,
    palette: { hedge: "#256348", hedgeDark: "#173f2d", floor: "#39463a", floorAlt: "#313d2e", sky: "#0b1d16" },
    lesson: "A vine gate bars the way. Its brass key hides in a dead end.",
  },
  {
    name: "The Sunken Arcade",
    cols: 23, rows: 15, parSeconds: 100,
    sentries: 2, gates: 1, fireflies: 13, thorns: 9,
    lanternRadius: 3.05, braid: 0.16, sentrySpeed: 1.9,
    thread: 7, compass: 4, flare: 3,
    palette: { hedge: "#1f5f56", hedgeDark: "#143f39", floor: "#36443f", floorAlt: "#2e3a33", sky: "#0a1c1c" },
    lesson: "Thorn beds slow you and burn seconds. Thread marks your way back.",
  },
  {
    name: "Duskberry Maze",
    cols: 25, rows: 17, parSeconds: 120,
    sentries: 3, gates: 2, fireflies: 16, thorns: 11,
    lanternRadius: 2.9, braid: 0.18, sentrySpeed: 2.0,
    thread: 8, compass: 4, flare: 3,
    palette: { hedge: "#3d5a63", hedgeDark: "#273e45", floor: "#3d4148", floorAlt: "#343842", sky: "#141a2b" },
    lesson: "Two gates, two keys. A compass ping reveals the gate's neighbourhood.",
  },
  {
    name: "The Keeper's Regret",
    cols: 27, rows: 19, parSeconds: 145,
    sentries: 3, gates: 2, fireflies: 18, thorns: 14,
    lanternRadius: 2.75, braid: 0.2, sentrySpeed: 2.12,
    thread: 8, compass: 4, flare: 3,
    palette: { hedge: "#4a5a3f", hedgeDark: "#303d28", floor: "#43402f", floorAlt: "#3a3728", sky: "#1a1c10" },
    lesson: "The lantern reaches less far now. Spend flares where the map runs out.",
  },
  {
    name: "Nightjar Court",
    cols: 29, rows: 19, parSeconds: 165,
    sentries: 4, gates: 2, fireflies: 20, thorns: 16,
    lanternRadius: 2.6, braid: 0.22, sentrySpeed: 2.22,
    thread: 9, compass: 5, flare: 4,
    palette: { hedge: "#2e4a6e", hedgeDark: "#1d3049", floor: "#333d4d", floorAlt: "#2b3442", sky: "#0c1424" },
    lesson: "Four wardens, and loops everywhere. A wrong turn costs real time.",
  },
  {
    name: "Heart of the Hollow",
    cols: 31, rows: 21, parSeconds: 195,
    sentries: 5, gates: 3, fireflies: 24, thorns: 20,
    lanternRadius: 2.45, braid: 0.24, sentrySpeed: 2.34,
    thread: 10, compass: 5, flare: 4,
    palette: { hedge: "#5a3d63", hedgeDark: "#3b2842", floor: "#403847", floorAlt: "#372f3d", sky: "#170f22" },
    lesson: "Three gates between you and the dawn. Every tool earns its keep.",
  },
];

export function levelByIndex(index) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
}

export function levelTitle(index) {
  return "Level " + (index + 1) + " · " + levelByIndex(index).name;
}

export const TOTAL_PAR_SECONDS = LEVELS.reduce((sum, level) => sum + level.parSeconds, 0);

export function formatClock(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = Math.floor(safe % 60);
  const tenth = Math.floor((safe * 10) % 10);
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0") + "." + tenth;
}

export function formatPar(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return minutes + ":" + String(seconds).padStart(2, "0");
}
