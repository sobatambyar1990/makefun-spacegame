# The Vela Drift — Starfall Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sobatambyar1990/makefun-spacegame/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sobatambyar1990/makefun-spacegame/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An entry for [make.fun's "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) ($175 in USDC).

## The game

Pilot the survey ship **Kestrel** (with ship AI **ORIN**) across the Vela Drift.
Chart five sites, collect exactly **60 Lumina**, then dock at home station
**Port Vela** — before the fuel or the hull runs out.

- **Sites:** Port Vela (home, free refuel on dock), Emberis the lava planet
  (+14), Lunara the tide-locked moon (+10), the derelict Hollow Choir (+16),
  Glimmer Reef (+12) and Sable Frost (+8, plus 22 fuel cells).
- **The clocks:** thrust burns fuel; the Shatter Belt's asteroids cost 12 hull
  a hit; Vela Prime throws a solar flare every 26 seconds that burns 8 hull a
  second inside its zone.
- **Scanning** takes 1.6 seconds in range and writes the find into the ship's
  log; drifting out of range aborts it.
- **Controls:** WASD / arrows to thrust, click a site for autopilot, E to scan
  or dock, P to pause, Enter / Space for the next ORIN line, M to mute,
  R to restart.
- **Lose** by running dry (adrift) or by losing the hull (wrecked).

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/` is plain static files.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library.

## Files

- `game/index.html` — the 1280×800 stage: canvas, HUD, ship's log panel
- `game/src/config.js` — sites, tuning, ORIN's lines, seeded RNG
- `game/src/audio.js` — WebAudio synth sounds, no audio files
- `game/src/logbook.js` — the ship's log, newest first
- `game/src/world.js` — physics, asteroids, flares, scanning, docking, autopilot
- `game/src/render.js` — all art painted in canvas 2D
- `game/src/input.js` — keyboard, mouse, hover, click-to-autopilot
- `game/src/main.js` — boot, frame loop, HUD sync, dialogue, presets
- `screenshots/` — four real renders of this game's own code

## License

MIT. See [LICENSE](LICENSE).
