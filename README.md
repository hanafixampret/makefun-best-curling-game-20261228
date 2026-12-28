# Lantern Ice Curling Club

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/hanafixampret/makefun-best-curling-game-20261228/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/hanafixampret/makefun-best-curling-game-20261228/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

An original curling game built for the [make.fun](https://make.fun)
best curling game bounty: [https://make.fun/bounty/best-curling-game-20261228-2125](https://make.fun/bounty/best-curling-game-20261228-2125).
Six ends under the lanterns and the aurora — you skip **Ember** against
the **Frost** AI, eight stones a side each end, hammer to the team that
did not score.

## Play

Serve the `game/` folder with any static HTTP server and open
`index.html` in desktop Chrome. Fully offline, no build step, no
external assets; all art is canvas and all sound is WebAudio.

- **Aim & weight:** drag on the ice toward where the stone should
  stop — the dashed line bends with the curl and the ring shows the
  predicted rest. The weight meter reads GUARD / DRAW / HIT / TAKE-OUT.
- **Throw:** release the mouse (or fine-tune with arrow keys, `ENTER`
  to throw). `A` / `D` choose curl in or out.
- **Sweep:** hold mouse or `SPACE` while your stone slides — the brush
  trail polishes the ice, the line straightens, the stone carries.
- `P` pause · `R` restart · `M` mute.

## Features

- Believable stones: ice drag, rotation curl that grows as the stone
  slows, elastic take-outs, hit-and-rolls, freezes and guards
- Real end play: hog-line and back-line removals, counting stones
  ringed in gold, blank ends keep the hammer, end-by-end scoreboard
- A skip AI that reads the house and calls its shot — draw, corner
  draw, guard the counter, freeze, take-out — judging candidates by
  simulating them, with human error so it can be beaten
- Sweeping that visibly bends the line, brush trail, stone rumble and
  granite clack, lantern-lit rink under aurora ribbons
- Source split by job: `config.js`, `physics.js`, `ai.js`,
  `audio.js`, `render.js`, `main.js`

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

SPDX-License-Identifier: MIT
