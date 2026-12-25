# tetra: handoff (24 December 2026)

An original competitive falling-piece puzzle game for the browser, with an underwater theme. Non-commercial hobby project.

## Where it stands

| Step | Status |
|---|---|
| 1. Core rules with tests | Done |
| 2. Playable single-player | Done (Marathon, Sprint 40/100/200, Cheese) |
| 3. Computer opponent | Done (Easy, Medium, Hard) |
| 4. Graphics and sound | Done; sound and motion not yet checked by ear and eye |
| 5. Private online rooms | **Next, not started** |
| 6. Accounts, ratings, ranks, unlocks | Not started |
| 7. Matchmaking, anti-cheat, deployment | Not started |

Last check: 97 tests pass and `npm run build` succeeds. The code is in the public repo https://github.com/jperez25/tetra.

Working agreement: build one step at a time, test it, explain how to run it, then wait for feedback.

## Run it

```sh
npm install
npm run dev     # http://localhost:5173
npm test
npm run build   # type check, then production build into dist/
```

## Layout

- `core/src`: pure rules, no DOM or Node APIs (the type check enforces this)
  - `rules.ts` holds the tuning numbers; `ranks.ts` the movement speeds per rank
  - `game.ts`: `createGame`, `step` (one input), `advance` (time in ms), `receiveJunk`
  - `bot.ts`: computer opponent; `replay.ts`: rebuilds a game from seed and input log
- `client/src`
  - `session.ts`: runs a game (and the bot) against the clock; `repeater.ts`: held-key repeat
  - `render.ts`, `fx.ts`, `sprites.ts`, `scenes.ts`, `sound.ts`: canvas drawing, animation, audio
  - `App.tsx`, `GameView.tsx`, `settings.ts`: menus, game screen, saved settings

## Modes and themes

- Each mode is a `Variant` (hooks in `core/src/game.ts`) in `core/src/modes`, plus its HUD, result and styling in `client/src/modes`.
- Marathon: 20 levels of 10 rows, then endurance at level 20 speed. Sprint: constant gravity. Cheese: 5 or 10 rows high, 20 or 40 to clear; refills only after a lock that clears nothing.
- Themes (Configs): pieces Pebbles, Bombs, Crystal liquid or Solid blocks, grid Reef or Bunker. T-spins use the three-corner rule and change effects only, not score or junk.
- Perfect clear (no blocks left after a clear or Surge): +3000 score and +6 junk (`rules.ts`). Its effect and jingle have not been checked live.
- Endless and the 20-row sprint were replaced. Explosion motion and sound have not been checked live.

## Rules as built

The board is **10 wide x 20 tall** (changed from the original 9 x 16 on request). These choices filled gaps in the brief; change them if playtesting says so.

- **Chain:** consecutive pieces that each clear at least one row.
- **Junk:** 1/2/3/4 rows send 0/1/2/4, plus a chain bonus. It waits until a placement clears nothing; your attacks cancel it first.
- **Pearls:** 2 of every 7 pieces carry one. Surge fires automatically at 5.
- **Controls:** SRS wall kicks, 500 ms lock delay, at most 15 delay resets.
- **Gravity:** 800 ms per row, 60 ms faster every 10 rows cleared, floor 80 ms.
- **Spawn:** pieces drop straight into view when there is room. Cells above the board are hidden.

## Open questions

- Should Surge have its own button instead of firing automatically?
- In versus, should gravity follow match time instead of each player's own rows?
- Is Hard too aggressive? Should incoming junk be capped per placement?
- Do Shell speed (220/80 ms), the lock delay and the sprint length feel right?

## Known gaps and risks

- Hard planning mostly takes under 14 ms, with spikes near 29 ms (measured on the dev Mac in Node). Move the bot to a Web Worker if it stutters.
- All movement speeds are selectable. In a game, the background scene follows the selected speed until ranks exist; the menus (Home, Play, Configs) always use the Shark scene.
- There is no music.
- Browser checks were headless, using throwaway scripts that are not in the repo. There are no automated UI tests.
- Publishing: the name "tetra" and the 10 x 20 board both sit close to Tetris. The Tetris Company has acted against look-alikes, and *Tetris v. Xio* (2012) cited the board dimensions. Review before deploying. Reverting to 9 x 16 means changing `rules.ts` and the tests.

## Starting step 5

Planned stack: Node.js and Colyseus in `/server`, sharing `/core`.

- The server owns the seed and results, and validates inputs. The client must still respond instantly.
- Both players get the same seed, so the same piece order. Junk holes use a separate random stream.
- `Session` currently takes a local `Bot` as the opponent. It needs an interface that a remote player can also fill.
- `replay()` checks ordering and unknown actions, but does not limit input rate or validate junk amounts. A server must not trust junk entries from a client.
