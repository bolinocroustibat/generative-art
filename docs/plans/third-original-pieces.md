# Third batch of original pieces

Status: done

## Context

Twenty-two `nu_` pieces exist. This plan adds ten more, each pairing a technique the repository
did not use yet with an idea from an existing algorithm. All are static images drawn from a seed.

## Approach

- `nu_stainedglass`: a Voronoi diagram (the dual of `helpers/delaunay.ts`) as stained glass, with
  mosaic2019's dark leading.
- `nu_lgarden`: stochastic L-system plants in a landscape, after arboles.
- `nu_wfcpipes`: pipes laid by wave function collapse, shaded as tubes, after pcb and cables.
- `nu_metabands`: metaballs cut into height bands like paper layers, outlined by marching
  squares, after nu_sandtopo.
- `nu_hilbertquad`: Hilbert curves of varying order in nu_truchet's quadtree.
- `nu_flocksand`: the trails of a boids flock poured as sand (`helpers/sandsea.ts`).
- `nu_leafveins`: leaves packed as discs (`helpers/packedTree.ts`), veined by space colonization.
- `nu_apollorings`: an Apollonian gasket whose circles hold concentric rings, after
  circulosdentrocirculos.
- `nu_sandpilecity`: an abelian sandpile raised into a city (`helpers/boxRenderer.ts`), after
  nu_turingcity.
- `nu_moire`: moiré between screens of lines and rings printed in multiply, after tramas.

Each has its palette in `data/palettes/nu_<name>.ts`.

## Verification

- `bun run check`.
- `bun scripts/smoke.ts` on the ten pieces; look at the thumbnails.
- Regenerate the gallery with `uv run --project tools tools/gallery/main.py`.
