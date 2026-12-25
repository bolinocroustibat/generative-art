# More original pieces

Status: done

## Context

Twelve `nu_` pieces exist. This plan adds ten more, mostly crossing ideas from existing
algorithms with the shared helpers. All are static images drawn from a seed.

## Approach

- `nu_rivers`: erosion's downhill drops carve a noise relief; the flow they leave becomes
  rivers drawn over a banded, hill-shaded map (`helpers/heightField.ts` style bands).
- `nu_circuitpack`: pcb's board, traces and chips laid out on packed discs
  (`helpers/packedTree.ts`), their spanning tree routed as 45 degree traces.
- `nu_ridges`: the layered mountain landscapes (`helpers/montaScape.ts` trees and birds) on
  noise ridgelines fading into mist.
- `nu_spiralquads`: espirales' turning polygons, as pursuit spirals inside the split cards of
  pelos.
- `nu_sandturing`: sandsea's grains (`helpers/sandsea.ts`) walking the contours of a
  Gray-Scott field (`helpers/grayScott.ts`).
- `nu_brushmondrian`: a Mondrian grid painted with brush2020's dabs (`helpers/brush2020.ts`).
- `nu_dlacity`: nu_dla's aggregate raised into towers with `helpers/boxRenderer.ts`, as
  nu_turingcity does with Gray-Scott.
- `nu_trimap`: mosaic2019's triangulated mosaic over a relief: Delaunay triangles, finer where
  the slope is steep, colored by height band and lit by their normal.
- `nu_pelospack`: pelos' noise-combed hairs on packed discs, each a furry ball with its whorl.
- `nu_halftone`: tramas' rotated dot screens, one ink per screen, dot size following a shared
  picture, printed with multiply like a risograph.

Each has its palette in `data/palettes/nu_<name>.ts`.

## Verification

- `bun run check`.
- `bun scripts/smoke.ts` on the ten pieces; look at the thumbnails.
- Regenerate the gallery with `uv run --project tools tools/gallery/main.py`.
