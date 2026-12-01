# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Riel666/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Riel666/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Nova Drift — a neon arena shooter. Fly the kite-ship Kestrel through waves of the
swarm: Drifters chase, Spinners orbit and fire plasma orbs, Splitters break into two
Drifters when killed, and from wave 5 the Warden telegraphs a charge and rams. Three
ships; every death names its cause on the game-over screen.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or run the entry program, which copies `game/` and `screenshots/` and writes the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## What it is

- **A complete arcade game**: score at the top, ships counted in the top-left corner,
  the wave number top-right, and a game-over screen showing the final score, the wave
  reached and the best score.
- **One rule, learned in ten seconds**: fly, aim, shoot — don't get touched. The depth
  is in the chaining: kills inside a 2.5 s window raise a combo multiplier up to x8,
  grazing a plasma orb pays +25, a kill scored mid-dash pays +50, and clearing a wave
  pays 250 per wave.
- **Four hulls, four behaviours**: Drifters chase, Spinners hold an orbit and shoot,
  Splitters multiply when killed, the Warden telegraphs before it charges. Waves grow
  in count and speed, and a pulsing red ring always marks the nearest threat.
- **Feel**: instant restart, same-frame controls, a dash with i-frames on a short
  cooldown, and a clear reason for every death. Power-ups drop from kills: Shield
  (blocks one hit), Rapid fire and Spread shot.
- **Look**: original neon vector art drawn in code, high-contrast hulls on a deep
  starfield, synthesized WebAudio sound — no files, no network, no library.

## Controls

WASD / arrows move · Mouse aims · Click or Space (hold) fires · Shift dashes ·
P pauses · M mutes · Enter / R restarts from game over.

## Verification

`node main.ts` with `MAKEFUN_OUTPUT_DIR` set copies `game/` and `screenshots/` and writes `dossier.json` (1,005,041 bytes), byte-identical across two runs. Screenshots are real renders of the game in headless Chromium at 1280x800: `1-cover.png` (219,271 bytes), `2-play.png` (213,781 bytes), `3-end.png` (116,945 bytes), `4-title.png` (159,965 bytes) — each under the 256 KiB cap.

Headless play-test with the real rules: the game loads with no console errors and no network requests (only the game's own files from localhost). Node smoke tests of the pure logic (movement, firing and scoring, combo chaining and expiry, graze bonus, dash and its cooldown, wave spawning and clearing, power-up drops and pickups, Spinner orbs, Splitter splitting, Warden telegraph and charge, shield blocking a hit, losing a ship and the game over) all pass (22 checks). A live browser play-test started with a real key, flew with real keys, fired with a real mouse press (score rose), dashed (cooldown engaged), lost a ship to a ram, reached game over with the final score, and restarted instantly with Enter.
