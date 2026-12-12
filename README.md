# Firefly Hollow — The Lantern Keeper's Labyrinth

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/adithyafarhan182-bot/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/adithyafarhan182-bot/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze game built for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
New to make.fun? Join with this referral: https://make.fun/r/mgwpv082

## The game

Eight hedge gardens stand between the lantern keeper and the dawn. Each garden is a
procedurally grown labyrinth — bigger, darker, and better guarded than the last:

- **A map that fills as you go.** Your lantern teaches the hollow map corridor by
  corridor. The golden exit gate is always marked on it; the way there is not.
- **A timed, counted run.** Every garden shows a live clock against par, a step
  counter, and a score. Beat par, explore more of the map, and gather every
  firefly for bonus points and a three-star clear.
- **Tools that change the route.** Lay glow thread to mark your way back (owls send
  you to your newest mark), ping the compass to sketch the gate's neighbourhood
  onto the map for a small score cost, and spend a lantern flare to light — and
  learn — a whole clearing at once.
- **Wrong turns cost.** Dead ends hide fireflies and the brass keys that open
  locked vine gates, but thorn beds burn seconds and slow you down, and owl
  wardens patrol the corridors, hoot when they spot your lantern, and chase by
  the shortest route. Sprinting is fast, but owls hear it.
- **Feel and polish.** Smooth eight-way walking with hedge collision, click-to-walk
  routing, particles, a flickering lantern, and fully procedural WebAudio —
  chimes, hoots, gate creaks, and a quiet night pad. No audio or image files.

## Controls

- **WASD / arrow keys** walk, **Shift** sprint (stamina-limited, owls hear it)
- **Click** a corridor to walk there along open paths
- **T** glow thread · **C** compass ping · **F** lantern flare
- **P** pause · **R** restart garden · **M** mute

## Run it

The game is static files under `game/` with no build step and no network requests.
Serve that folder with any static HTTP server and open it in desktop Chrome, e.g.:

```sh
npx serve game
```

`main.ts` is the make.fun hand-in program: it copies `game/` and `screenshots/`
to the output directory (`MAKEFUN_OUTPUT_DIR`, or `/output` in the grader) and
writes `dossier.json` with the kit's `buildDossier` from `vendor/makefun-game.ts`.

## Layout

- `game/index.html` + `game/styles.css` — stage, sidebar HUD, overlay cards
- `game/src/maze-generator.js` — procedural labyrinths, gates, keys, scatter
- `game/src/level-design.js` — the eight gardens and why each is harder
- `game/src/game-state.js` — run clock, score, tools, map learning
- `game/src/player-controls.js` — keyboard/mouse, collision, sprint stamina
- `game/src/sentry-wardens.js` — owl patrol, hearing, sight, chase
- `game/src/maze-renderer.js` — lantern-lit stage rendering
- `game/src/minimap-renderer.js` — the filling hollow map
- `game/src/hud-panels.js` — timed/counted HUD and overlay cards
- `game/src/sound-engine.js`, `game/src/particles.js` — procedural audio and sparks
- `screenshots/` — real renders of the game, cover first

Every garden is grown from a seed, so a run can be replayed exactly; the
screenshots in `screenshots/` are real renders of the game posed mid-run with
the `?shot=cover|chase|clear|deep` staging hook in
`game/src/screenshot-staging.js`.

## License

MIT — see `LICENSE`.
