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
| `ledViewingRule(pitchMm)` | `minimumM` closest acceptable, 1 m per mm; `acuityM` pixel blend, pitch × 3438 (mm) | LED Wall Calculator |
| `acuityMaxPitchMm(distanceM)` | distance in mm ÷ 3438, the same acuity rule solved for pitch | Field Kit viewing |

## Rules

- Functions are pure and do no display rounding. Each surface formats its own
  result.
- Throwline keeps its own optical engine (lens data, shift, tolerance).
  `js/av-formulas.test.mjs` asserts its throw bands agree with the core on six
  fixed cases.
- LED viewing uses one model with two thresholds (Dave, 2026-12-22). The
  closest acceptable distance is the trade rule of 1 m per mm of pitch: nearer
  than this, individual pixels may be obvious. The pixel blend distance is
  where one pixel spans one arcminute, pitch × 3438 (Planar's Visual Acuity
  Distance for 20/20 vision): from there back a 20/20 eye no longer separates
  pixels. The LED Wall Calculator shows both (labels "Inside closest
  acceptable", "Pixels may be visible", "Pixels blend"); the Field Kit pitch
  picker solves the same acuity rule for pitch, so the two tools agree for any
  seat. The calculator used to round this to 3 m per mm, from Planar's 10x
  shorthand (10 ft per mm, 3.048 m), which read 12.7% nearer than the exact
  figure; the exact figure replaced it. Research:
  [Planar](https://www.planar.com/media/439462/understanding-viewing-distance.pdf),
  [4Wall](https://europe.4wall.com/help/help-led-wall-viewing-distance-n-102),
  [Daktronics](https://www.daktronics.com/en-us/support/kb/000030569).
- `scripts/fixtures/av-formula-baseline.json` pins what the two calculators
  display for sixteen fixed inputs. It was recorded before the formulas moved
  and `npm run test:av-formulas-browser` compares against it. Re-record it
  (`node scripts/probe_av_formula_baseline.mjs --write`) only when a displayed
  result is meant to change.

Checks: `npm run test:av-formulas` and `npm run test:av-formulas-browser`.
