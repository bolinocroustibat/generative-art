# Original pieces

Status: done

## Context

Every algorithm so far is a port. This plan adds six original pieces, in folders prefixed
`nu_`: three that cross ideas from existing algorithms, and three built on techniques the
repository did not use yet. All are static images drawn from a seed.

## Approach

- `nu_cactiflow`: cactus2d's shaded succulents, bent along the streamlines of a noise field.
  cactus2d's arc-length spline moves to `helpers/spline.ts`.
- `nu_packweb`: packed discs (`helpers/packedTree.ts`) as the vertices of a Delaunay mesh
  (`helpers/delaunay.ts`), with their spanning tree drawn on top.
- `nu_sandtopo`: sand points (`helpers/sandsea.ts`) walking the isolines of a noise height
  field, settling into a topographic map.
- `nu_turing`: Gray-Scott reaction-diffusion.
- `nu_growth`: differential growth of closed loops, stroked as they grow.
- `nu_truchet`: multi-scale Truchet tiles on a quadtree.

Each has its palette in `data/palettes/nu_<name>.ts`. The README says that `nu_` folders are
original pieces.

## Verification

- `bun run check`.
- `bun scripts/smoke.ts` on the six pieces and cactus2d; look at the thumbnails.
- cactus2d renders the same PNG before and after the spline move, with a seeded `Math.random`.
- Regenerate the gallery with `uv run --project tools tools/gallery/main.py`.
