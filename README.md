# makefun-maze-game

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Sompong1933/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Sompong1933/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**MOTHLIGHT MAZE** is a complete, original maze game set in five moonlit hedge gardens. You are the lantern keeper, out after dark with a moth for company. Each garden hides a **brass key** in a dead end and a glowing **moon gate** — the marked way out — locked until the key is in your hand. Your lantern reveals the stone paths around you, the gloom remembers where you have been, and the **garden map fills in as you explore**, so every wrong turn is written down where you can learn from it. Every run is **timed and step-counted** against a par time, with a star rating for speed, firefly jars gathered, and a clean escape.

The gardens grow harder for a reason: bigger mazes (15×11 up to 27×19), braided loops that make route choice matter, thorn beds that slow you while the clock runs, and gloom wisps that sting — five seconds lost and back to your last lit checkpoint lantern. Tools change the route: sprint on a stamina bar, chalk marks for dead ends (shown on the map), click-to-walk pathfinding, and a moth that flutters toward your cursor and widens the light. All art is drawn in canvas code and all sound is synthesised with WebAudio — no libraries, no network requests, no build step.

## Controls

- **Walk** — WASD or arrow keys · **Sprint** — Shift (drains stamina)
- **Click a path** — walk there (pathfinding thread shows the route)
- **Space** — drop / pick up a chalk mark · **P** pause · **M** mute · **R** restart garden
- **Enter / click** — start, next garden, play again

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game is static files under `game/` and plays offline.

---

<sub>Entered on [make.fun](https://make.fun/?ref=qinoy-cow&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
