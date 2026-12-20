# Device links

One identity per physical device across the catalogs (reconciliation B1 and C5, 2026-12-20).

Three catalogs describe equipment, each under its own ids:

| Catalog | File | Id |
|---|---|---|
| Gear Reference sheets | `data/gear/index.json` | `gearId`, such as `birddog-p240` |
| Equipment Lab models | `equipment-lab/runtime/catalog.json` | `labId`, such as `F03` |
| Throwline projectors | `ProjectorThrow/data/throwline-pilot-catalog.v1.json` | `throwlineId`, such as `PRJ-001` |

`data/gear/device-links.json` joins them: one row per device that appears in more
than one catalog, with all three fields and an empty string where the device is not
in that catalog. The catalogs themselves are not changed, so the fmp-suite gear
sheet sync and the pinned Equipment Lab runtime are not disturbed.

## Where the links show

- Gear Reference: a sheet with a `labId` shows **3D model** in its header, opening
  `equipment-lab/?equipment=<labId>`.
- Equipment Lab: an entry with a `gearId` shows **Field sheet** on its inspector
  panel and in Reference, opening `gear-reference.html?gear=<gearId>`.
- Learn: an article lists **3D models** for each `related_models` id in its front
  matter and for the model of every `related_gear` sheet.

## Rules

- `npm run verify:av` fails when an id is not in its catalog, a row joins fewer than
  two catalogs, or an id appears twice.
- `npm run verify:kb` fails when an article names an unknown model.
- `npm run test:device-links-browser` opens every pair in both directions.

## Not linked yet

No device is in both Throwline's verified projector catalog and another catalog, so
no row carries a `throwlineId` today. The Barco UDM-4K22, Panasonic PT-DW830 and
PT-RZ970 models in Equipment Lab get one when Throwline's catalog adds them.
