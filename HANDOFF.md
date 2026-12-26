# tetra: handoff (25 December 2026)

An original competitive falling-piece puzzle game for the browser, with an underwater theme. Non-commercial hobby project.

## Start here

- **Repository.** The public repo is https://github.com/jperez25/tetra, branch `main`. Push only when asked.
- **Last check:** 140 tests pass and `npm run build` succeeds.
- **Waiting on feedback:** a playtest of everything listed under [Not checked live](#not-checked-live).
- **Next roadmap step:** private online rooms (step 5), not started. Recent requests have been menus, themes, bot levels and versus rules.

Working agreement: build one step at a time, test it, explain how to run it, then wait for feedback.

## Where it stands

| Step | Status |
|---|---|
| 1. Core rules with tests | Done |
| 2. Playable single-player | Done (see Modes) |
| 3. Computer opponent | Done (levels 1-10) |
| 4. Graphics and sound | Done; sound and motion not yet checked by ear and eye |
| 5. Private online rooms | **Next, not started** |
| 6. Accounts, ratings, ranks, unlocks | Not started |
| 7. Matchmaking, anti-cheat, deployment | Not started |

## Run it

```sh
npm install
npm run dev     # http://localhost:5173
npm test
npm run build   # type check, then production build into dist/
```

## Layout

- `core/src`: pure rules, no DOM or Node APIs (the type check enforces this)
  - `rules.ts`: tuning numbers and per-mode switches; `ranks.ts`: movement speeds per rank
  - `game.ts`: `createGame`, `step` (one input), `advance` (time in ms), `receiveJunk`, and the `Variant` hooks
  - `modes/`: one `Variant` per mode (`classic.ts` holds Retro)
  - `bot.ts`: computer opponent; `replay.ts`: rebuilds a game from seed and input log
- `client/src`
  - `App.tsx`: home and Configs; `PlayMenu.tsx`: the mode tiles and start pop-up; `GameView.tsx`: game screen
  - `config/`: the Movement speed, Themes and Sound tabs; `settings.ts`, `sounds.ts`: saved settings
  - `modes/`: per mode, the tile text, HUD readouts and result
  - `themes/`: piece and grid art (Pebbles and Bombs are in `sprites.ts`; `retro.ts` also holds the pixel font)
  - `session.ts`: runs a game (and the bot) against the clock; `repeater.ts`: held-key repeat
  - `render.ts`, `fx.ts`, `scenes.ts`, `sound.ts`: canvas drawing, animation, background, audio

## Menus

- **Home:** green Play and yellow Configs buttons, over the Shark scene.
- **Play:** browser-style tabs.
  - Single player: a tile opens a pop-up with Start and Cancel. Sprint and Cheese pick a distance there; Vs Computer picks a level on a slider.
  - Multiplayer: Battle 2P, Arena, Battle 6P, Rally 8P and Sprint 5P only show "Coming soon".
  - The layout followed a screenshot of another site's mode list. The art and names here are our own; keep it that way.
- **Configs:** Back at top left; tabs for Key bindings, Movement speed, Themes and Sound. The panel keeps a fixed height.

## Modes

| Mode | Rules | Tile |
|---|---|---|
| Marathon | 20 levels of 10 rows, then endurance at level 20 speed | Checkered |
| Sprint | 40, 100 or 200 rows; constant gravity | Red |
| Ultra | Most points in 2 minutes | Green |
| Retro 1989 | No pocket, hard drop, ghost, kicks or pearls; 1 next piece; random pieces; 1989 console speeds and scoring | Olive |
| Survival | 200 rows to win; a junk row queues every 12 s, down to 4 s at level 20 | Maroon |
| Cheese | Start 5 or 10 rows high, clear 20 or 40; refills only after a lock that clears nothing | Yellow with holes |
| Vs Computer | Bot levels 1-10; sudden death after 2 minutes | Teal |

Marathon, Sprint and Cheese colours and Marathon's 20 levels were specified by the owner.

## Bots and versus

Levels are in `BOT_LEVELS` (`core/src/bot.ts`), and each keeps what the one below it knows. The last level picked is saved.

| Level | Pieces per second | Mistakes | Adds |
|---|---|---|---|
| 1 | 0.4 | 30% | Flat stacking only |
| 2 | 0.55 | 22% | |
| 3 | 0.7 | 16% | Pocket |
| 4 | 0.9 | 11% | |
| 5 | 1.1 | 7% | Looks at the next piece |
| 6 | 1.35 | 5% | Builds for four rows while no junk is coming |
| 7 | 1.6 | 3% | Goes after pearls |
| 8 | 1.9 | 1.5% | Counters junk; T-spins |
| 9 | 2.3 | 0.5% | Chains |
| 10 | 2.8 | 0% | Plans three pieces ahead |

- **Tuning** came from bot-against-bot matches, not from people. With the junk warning in, and matches cut off at 4 minutes, the higher level won more than the lower for every pair up to 9 vs 8. 10 vs 9 was stopped before finishing (it was 11-1 before the warning). The match script was temporary and is not in the repo.
- **Sudden death:** in Vs Computer, after 2 minutes a solid row rises every 5 s on both sides (`VERSUS_RULES`). It rises when a piece lands. Solid rows never clear, and Surge leaves them.
- **Junk warning:** each attack waits `junkDelayMs` (2.5 s) before it can land. The thermometer beside the board is all red, with a thin gap between attacks. It shows in Vs Computer, and in other modes while junk is waiting.

## Themes and settings

- Configs has three collapsible lists (only Pieces starts open, and opening one closes the others). **Pieces:** Pebbles, Bombs, Crystal liquid, Solid blocks, Snakes, Mountain, Void, Retro. **Grid:** Reef, Bunker, Jungle, Mountain, Friendly, Void, Retro. **Clearing animations:** Bubbles, Bombs, Mountain, Void, Retro. The preview stays empty until something is picked.
- The clearing animation (and its sound) is separate from the pieces. Old settings with Bomb pieces migrate to the Bombs animation.
- **Friendly** is a whole-screen layout with a score bar, so its canvas is taller. It follows a screenshot of another game; no logo or branding was copied.
- The **Mountain** grid also swaps the in-game background for a mountain scene.
- **Void** is deliberately bare: flat blocks, a grey grid on black (black window in game) and no clearing animation, banner or perfect-clear celebration. Sounds, the lock flash and junk rising are unchanged.
- **Retro** is a whole-screen 8-bit layout with original pixel art and lettering, styled after a screenshot of a console game. The Retro 1989 mode always uses it (`theme` on its `ModeDef`); other modes can pick it in Configs and keep their own rules.
- **Snakes** stay joined using each cell's `body` (set in `merge`). The background stays the ocean scene with the Jungle grid.
- **Movement speed:** rank presets set left/right DAS and ARR only (the sliders use those names). Soft drop and held-rotate repeat (off by default) are separate.
- **Sound:** a master switch and 11 individual sounds. "Reduced effects" is listed there too.

## Rules as built

The board is **10 wide x 20 tall** (changed from the original 9 x 16 on request). These are the defaults; modes override some of them. These choices filled gaps in the brief, so change them if playtesting says so.

- **Chain:** consecutive pieces that each clear at least one row.
- **Junk:** 1/2/3/4 rows send 0/1/2/4, plus a chain bonus. Each attack is warned of for 2.5 s, then lands on a placement that clears nothing; your attacks cancel it first, warned of or not.
- **Perfect clear** (no blocks left after a clear or Surge): +3000 score and +6 junk.
- **T-spins:** three-corner rule. 1/2/3 rows score 800/1200/1600 and send 2/4/6. A Mini (a front corner empty, and not the long kick) scores 100 with no row or 200 with one, and sends 0/1. A full T-spin with no row scores 100. Off in Retro.
- **Back-to-back:** a four row clear or T-spin following another sends 2 more, with no extra points. A smaller clear breaks the run; a Mini keeps it but gets no bonus.
- **Pearls:** 2 of every 7 pieces carry one. Surge fires automatically at 5.
- **Controls:** SRS wall kicks, 500 ms lock delay, at most 15 delay resets.
- **Gravity:** 800 ms per row, 60 ms faster every 10 rows cleared, floor 80 ms.
- **Spawn:** pieces drop straight into view when there is room. Cells above the board are hidden.

## Not checked live

Browser checks were headless, with throwaway scripts that are not in the repo, and there are no automated UI tests. Nobody has checked these by eye and ear:

- Bomb explosions, the perfect clear celebration and all sounds, including the individual switches
- Snakes being cleared and split
- The start pop-ups and the level slider
- The Retro theme in play, including its row wipe
- The junk thermometer filling, and sudden death rising (only still frames were drawn)
- How hard each bot level feels to a person, levels 1-3 especially
- The speed sliders and held-rotate repeat
- Marathon's speed curve, Survival's junk pace and Retro's speed

## Open questions

- Should Surge have its own button instead of firing automatically?
- In versus, should gravity follow match time instead of each player's own rows?
- Are the high bot levels too aggressive? Should incoming junk be capped per placement?
- Are 2.5 s of warning and a solid row every 5 s the right pace?
- Should Retro's colours change with the level?
- Do Shell speed (220/80 ms) and the lock delay feel right?
- Ranks are meant to unlock movement speeds, but the sliders let anyone pick any speed. Decide before ranked play.
- Possible settings to add: volume (suggested first), ghost on/off, screen shake strength, separate start delays for soft drop and rotate repeat, a 180° rotate.

## Known gaps and risks

- The bot runs on the main thread. Its worst frame was about 20 ms at levels 5-9 and 40 ms at level 10 (dev Mac, Node). Move it to a Web Worker if it stutters.
- All movement speeds are selectable. In a game, the background scene follows the last rank preset picked.
- There is no music.
- The repo has no license file.
- The name "tetra" and the 10 x 20 board both sit close to Tetris, and the code is already public. The Tetris Company has acted against look-alikes, and *Tetris v. Xio* (2012) cited the board dimensions. Review before deploying. Reverting to 9 x 16 means changing `rules.ts`, the mode tables and the tests.

## Starting step 5

Planned stack: Node.js and Colyseus in `/server`, sharing `/core`.

- The server owns the seed and results, and validates inputs. The client must still respond instantly.
- Both players get the same seed, so the same piece order. Junk holes use a separate random stream.
- `Session` currently takes a local `Bot` as the opponent. It needs an interface that a remote player can also fill.
- `replay()` checks ordering and unknown actions, but does not limit input rate or validate junk amounts. A server must not trust junk entries from a client.
- A `Variant` contains functions, so send a mode id over the network and build the variant on the server.
- The multiplayer tiles assume 2, 5, 6 and 8 player matches and a real-time arena; the game currently handles one opponent.
