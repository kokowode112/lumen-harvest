# lumen-harvest

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kokowode112/lumen-harvest/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kokowode112/lumen-harvest/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Lumen Harvest is a neon arcade wave shooter. You fly the salvage skiff *Lumen* through a drifting shard-field: blast drift-mites, seekers and spinners, catch the star shards they drop, and chain shards into a combo multiplier — one hit breaks the chain. Every fifth wave the Warden arrives. All art is drawn in code and all sounds are synthesised with WebAudio; the game runs offline from its own files.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or open `game/index.html` via any static server — the game is plain static files with no build step and no network requests.

## Controls

- Move: WASD or arrow keys
- Aim: mouse
- Fire: hold mouse button or Space
- `P` or `Esc` pause, `M` mute, `Enter` / click to start and restart

## The game

- **Score** sits at the top of the screen; **lives** in the top-left corner; the **wave** number in the top-right; game over shows the final score, the wave reached and the best score.
- **Shards**: every foe drops star shards worth 10 points each, times the combo multiplier (up to x5). The combo climbs as you collect shards and resets when you take a hit.
- **Power-ups**: Triple Shot, Rapid Coil, Aegis Shield and a rare +1 Life drop from fallen foes.
- **Waves** escalate: mites drift down in swarms, seekers home in on you, spinners hold their distance and shoot back, and the Warden — a big ringed hex that fires radial bursts — visits every fifth wave.
- **Best score** is kept in the browser between runs.

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards
