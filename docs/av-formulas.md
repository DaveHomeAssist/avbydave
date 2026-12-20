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
| `ledViewingRule(pitchMm)` | 1 m per mm closest acceptable, 3 m per mm pixel blend (10x rule) | LED Wall Calculator |
| `acuityMaxPitchMm(distanceM)`, `pixelBlendDistanceM(pitchMm)` | distance in mm ÷ 3438, and its inverse | Field Kit viewing |
| `closestAcceptableMaxPitchMm(distanceM)` | 1 mm of pitch per m | Field Kit guidance when no pitch blends |

## Rules

- Functions are pure and do no display rounding. Each surface formats its own
  result.
- Throwline keeps its own optical engine (lens data, shift, tolerance).
  `js/av-formulas.test.mjs` asserts its throw bands agree with the core on six
  fixed cases.
- LED viewing distance has its own section below.
- `scripts/fixtures/av-formula-baseline.json` pins what the two calculators
  display for sixteen fixed inputs. It was recorded before the formulas moved
  and `npm run test:av-formulas-browser` compares against it. Re-record it
  (`node scripts/probe_av_formula_baseline.mjs --write`) only when a displayed
  result is meant to change.

## LED viewing distance: two questions, shared terms

Both tools use the same two terms (2026-12-20). No number changed when the
terms were introduced.

| Term | Meaning | Formula | Where |
| --- | --- | --- | --- |
| Closest acceptable distance | Nearer than this, individual pixels may be obvious. A trade floor, not a vision calculation | 1 m per mm of pitch (`ledViewingRule().minimumM`) | LED Wall Calculator; Field Kit quotes it when no pitch blends |
| Pixel blend distance | At or beyond this, a 20/20 eye (1 arcminute) no longer separates pixels | Exact: pitch × 3438 (`pixelBlendDistanceM`, inverse `acuityMaxPitchMm`). Shorthand: the 10x rule (10 ft per mm, 3.048 m), rounded to 3 m per mm (`ledViewingRule().optimalM`) | Field Kit uses the exact figure; LED Wall Calculator shows the 10x rule |

- The calculator's status labels are "Inside closest acceptable", "Pixels may
  be visible" and "Pixels blend". Field Kit's result leads with "Pixel blend
  limit".
- The calculator's 3 m per mm reads 12.7% nearer than the exact 3.438. A pitch
  between distance ÷ 3.438 and distance ÷ 3 is "Pixels blend" in the calculator
  and left out by Field Kit (P2.6 at 8 m). `js/av-formulas.test.mjs` pins that
  gap. Moving the calculator to 3.438 is an open product decision; do not
  change it without one.
- Field Kit's shortlist is a hard filter on the blend limit. The 1 m per mm
  floor it quotes is guidance and never widens the shortlist.
- Limits stated in both tools: planning estimates; fine text needs more margin
  than video; neither figure covers camera moiré.

Sources: [Planar, Understanding Viewing Distance](https://www.planar.com/media/439462/understanding-viewing-distance.pdf)
(visual acuity distance, 10x rule, chart) and
[4Wall, LED wall viewing distance](https://europe.4wall.com/help/help-led-wall-viewing-distance-n-102)
(1 m per mm minimum comfortable distance).

Checks: `npm run test:av-formulas` and `npm run test:av-formulas-browser`.
