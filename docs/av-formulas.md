# Shared formula core

`js/av-formulas-core.js` holds one implementation of each planning formula
that more than one tool uses (reconciliation B4, 2026-12-20). It is a classic
script, so AV Calculator, the LED Wall Calculator and the console's native
calculator panels load it directly; `js/av-formulas.mjs` re-exports it for
module pages and console packs. This is the same two-file pattern as
`js/av-length-core.js` and `js/av-length.mjs`.

| Function | Formula | Used by |
| --- | --- | --- |
| `loadAmps(watts, volts, pf)` | watts ÷ (volts × power factor) | AV Calculator power, Field Kit power distribution |
| `throwDistance`, `throwRatio`, `imageWidth` | distance = width × ratio | AV Calculator projection; Throwline is checked against it |
| `ledWallLayout(input)` | Whole-cabinet wall: rotation, target size or raster rounded up | LED Wall Calculator, Video's LED wall import |
| `ledViewingRule(pitchMm)` | 1 m per mm minimum, 3 m per mm comfortable | LED Wall Calculator |
| `acuityMaxPitchMm(distanceM)` | distance in mm ÷ 3438 | Field Kit viewing |

## Rules

- Functions are pure and do no display rounding. Each surface formats its own
  result.
- Throwline keeps its own optical engine (lens data, shift, tolerance).
  `js/av-formulas.test.mjs` asserts its throw bands agree with the core on six
  fixed cases.
- The two LED viewing rules answer different questions and give different
  numbers. They are both in the core, named apart, and are not merged. Which
  rule each tool shows is a product choice, not a formula bug.
- `scripts/fixtures/av-formula-baseline.json` pins what the two calculators
  display for sixteen fixed inputs. It was recorded before the formulas moved
  and `npm run test:av-formulas-browser` compares against it. Re-record it
  (`node scripts/probe_av_formula_baseline.mjs --write`) only when a displayed
  result is meant to change.

Checks: `npm run test:av-formulas` and `npm run test:av-formulas-browser`.
