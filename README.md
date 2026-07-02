# Reels Prototype Engine

A small web prototype for testing slot game concepts. It has a core engine that
runs everything, with an easy to edit `configs.js` file for testing and creating
new games without touching the engine code.

## Running it

No build, no dependencies. Just open the `index.html` file in a browser or 
double click it to open it.

## What it does

- Reel grid sized by the active config. Three presets in the dropdown: a 3x3
  fruit game, a 5x3 video slot with a wild and scatter bonus, and a 4x4 that
  uses image art instead of emoji.
- Spin deducts a bet, scrolls the reels, stops them left to right, highlights
  winning cells, and pays out. The outcome is decided before the animation
  plays, same as real slots.
- Seeded RNG. Type anything into the Seed box and you get the exact same spin
  every time. Blank is random. Really useful for debugging and for showing
  someone a specific outcome.
- Reel strips generated from symbol weights, like a physical reel. Configs can
  also give explicit strips.
- Evaluation is pluggable. Configs pick which passes run: `paylines` (line
  matching with wilds) and `scatterBonus` (count a symbol anywhere, trigger a
  feature at a threshold). New styles like ways or clusters would be new
  functions in the engine's registry, existing games wouldn't change.
- Config editor panel. Edit the live config as JSON and hit Apply to reshape
  the game at runtime. In-memory only, save by pasting back into `configs.js`.
- Symbol art is swappable. A symbol renders its `label` (emoji) or an `image`
  (any url or data uri, so placeholder or AI generated art drops right in).
  The neon preset demos this with inline SVGs.
- Debug panel with the raw spin result (seed, stops, matrix), the evaluation
  output, the active config, and a "Run 10,000 spins" button that reports hit
  rate, feature rate, and RTP for the current config.

## Implemented vs stubbed

Implemented: everything above.

Stubbed or planned: the bonus game itself (the trigger fires and reports, but
nothing is behind it), persistence (credits reset on reload, edited configs
aren't saved), and win lines aren't drawn as actual lines, you infer them from
the highlighted cells.

Paytables are tuned by simulation, not real math. I ran the engine headlessly
over big spin batches and adjusted weights and pays until the presets sat
around 93-99% RTP with reasonable hit rates.

## AI usage

I used AI (Claude Code) to draft, implement the UI, configure, fix, and test
things throughout. I set the direction (pure engine, games as config data,
pluggable evaluators, seeded spins) and reviewed what it produced.

The biggest thing I caught and corrected: the first AI generated paytables
looked fine but simulated at 375-460% RTP, meaning the player always won. The
headless simulation exposed it and I retuned over a few passes. Same thing
happened again with the third preset, which is exactly why the sim button is in
the debug panel. My judgment mattered most on scoping (what to stub vs build)
and on not trusting generated numbers without checking them.

## Self-critique

Strongest: the engine/config separation is great, the config editor,
the image art swap, and the simulator all work because the same pure engine
drives all of them.

Weakest: presentation polish and the fact that the RTP tuning is eyeballed
from simulations rather than derived.

Left out for time: the actual bonus game, a ways-style evaluator, config
export/import, win line overlays, and potentially more customizable UI.

Next: a ways evaluator to prove the registry scales, win line overlays, config
export, per-config bets with a player-facing paytable, and automated testing
(the engine is pure and seed-deterministic, so unit tests and RTP regression
checks are cheap to add). Longer term I'd build research-driven tuning on top
of the simulator, like automatically sweeping weights and pays to hit a target
RTP and volatility instead of hand tuning, and using play data to learn which
mechanics actually keep players engaged.
