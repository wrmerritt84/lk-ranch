# LK Ranch (Lucy Kitty Ranch)

A cozy idle ranch game Lucy designed, for the family's Android phones (Pixel 8, 9 and 10).
Kitties run the ranch: they gather eggs, milk cows, ask the pig for bacon, knit,
farm and bake. Guard dogs chase off coyotes in a small tower-defense board.

## Files

- `www/`: the game (plain HTML/CSS/JS, no build step)
  - `data.js`: every number: animals, buildings, prices, recipes, goals. Tune balance here.
  - `game.js`: state, the tick, player actions, save/load, offline catch-up (4 h cap).
  - `defense.js`: coyote raids and the Guard board.
  - `ui.js`: screens, taps, sounds, kitty face drawings, main loop.
- `tools/icons.mjs`: draws the launcher icon (orange kitty) for every Android size.
- `build-apk.sh`: syncs `www/` into the Android project and builds `LK Ranch.apk`.
- `signing/`: the permanent signing key. **Keep it.** A build signed with another
  key will not install over the old one, so Lucy would lose her ranch.

## Build

```bash
./build-apk.sh
```

Needs JDK 21 and the Homebrew Android SDK (same toolchain as Heroes of Emberyn).
Try it in a browser: serve `www/` (e.g. `python3 -m http.server` inside it).

## How the game flows (Lucy's design)

Start: 1 kitty (Mittens), 1 chicken, 1 goat, a little coop, 50 coins.
Each goat makes milk for 2 kitties, so more goats = more kitties to adopt.
Order the goals lead through: eggs → farm stand kitty → bigger coop → goats →
Dog House → Pig Pen (bacon feeds dogs) → Cow Barn (upgrades unlock butter, cheese,
ice cream in the Creamery) → Bunny Hutch (visitors pay to pet) → Sheep + Knitting
Nook (hats, gloves, pants, coats) → Horse Barn + Fields (horses plow, a kitty plants
wheat/carrots/corn/strawberries) → Bakery (bread, cookies, cake, cupcakes).

Coyotes start coming once the coop has 5 chickens, every 2.5 to 4.5 minutes.
Coyotes never get hurt; they run home when scared. One that reaches the coop takes a
chicken (never the last one). Dogs fed bacon bark twice as hard.

The farm stand kitty sells automatically but keeps 3 batches of whatever the
kitchens and dogs need.
