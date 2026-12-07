# Harbor Lights Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/dai-lizhi/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/dai-lizhi/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![Referral](https://make.fun/badge/referral/x88ww8ma)](https://make.fun/r/x88ww8ma)

A complete original 5-a-side soccer game for the make.fun bounty
**best-soccer-game-20261207-1600** ("Make the best soccer game"). Top-down 2D,
vanilla canvas, no libraries, no network — every file the page loads lives
under `game/`.

**Ember Rovers** (red) take on **Tidepool United** (blue) under the harbor
lights: two 90-second halves, a striped pitch with penalty boxes and netted
goals, goalkeepers who dive for saves, teammates who chase, pass and shoot,
and a match that ends with a full-time result, scorers and a restart.

## Play it

Open `game/index.html` in a desktop browser (or serve the folder: `node
serve` is not needed — any static server works, e.g. `python3 -m http.server`
inside `game/`). No network requests are made.

| Control | What it does |
| --- | --- |
| WASD / Arrow keys | Run (the gold-ringed player — the red outfielder nearest the ball) |
| Mouse (hold) | Steer toward the pointer |
| Click | Pass toward the click; a click near the opposing goal shoots |
| SPACE | Shoot at goal |
| SHIFT | Sprint |
| P | Pause / resume |
| R | Restart the match |
| M | Mute / unmute |

The scoreboard shows both teams, the score, the clock, the half, shots and
saves; the match log records kick-off, saves and goals. After a goal the
banner celebrates the scorer, then play restarts from kick-off. Half time
pauses the match; full time shows the winner, every scorer and the final
stats.

## Screenshots

Real renders of the game's own code, staged through `?shot=` with seed 7
(see `shots.json` for the exact URLs):

| Shot | Scene |
| --- | --- |
| `1-cover.jpg` | Title screen — Harbor Lights Soccer |
| `2-play.jpg` | Live play — Ember Rovers 1–0 up in the first half |
| `3-goal.jpg` | Goal moment — Ash scores, the GOAL! banner is up |
| `4-win.jpg` | Full time — Ember Rovers take the Harbor Lights Cup |

`?shot=title|play|goal|win` (with `&seed=N`) stages each scene by playing the
real match forward from a seeded start — no frame is edited or composited.

## How it is built

```
game/
  index.html        the page (canvas + status line)
  style.css         page chrome
  src/config.js     pitch geometry, teams, squads, match rules
  src/rng.js        seeded random (mulberry32) for repeatable scenes
  src/world.js      match state: ball physics, team AI, goals, clock
  src/render.js     everything the canvas shows
  src/input.js      keyboard + mouse
  src/sounds.js     synthesized WebAudio whistle, kicks and cheers
  src/shots.js      the staged ?shot= scenes
  src/main.js       boot, the fixed-step loop, screens
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json`
with `buildDossier` from `vendor/makefun-game.ts` (the kit's library, copied
unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Running it twice writes byte-identical `dossier.json` files.

## License

MIT — see `LICENSE`.
