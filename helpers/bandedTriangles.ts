import type { Rgba, SpinMesh } from "./spinMesh.ts"

// The banded triangles of tritt and tteett, as spin-mesh triangles for their moving versions: a
// triangle framed by two bands that fade from its color to a darker shade inward, with a soft
// shadow outside, copied on a 3 x 3 tiling so it wraps around the canvas edges. Each copy turns
// about its own center.

export type BandedTriangle = {
	x: number
	y: number
	a: number
	s: number
	col: [number, number, number]
}

/** How a triangle turns: whole turns per loop, then a swing in radians and its phase offset */
export type BandedSpin = { turns: number; swing: number; offset: number }

// A quad whose first two corners take colorA and last two colorB. Its first and last edges are
// parallel, so two vertex-colored triangles give the same linear fade as a gradient across them.
const quad = (
	mesh: SpinMesh,
	pts: [number, number][],
	colorA: Rgba,
	colorB: Rgba,
): void => {
	const [p0, p1, p2, p3] = pts
	mesh.triangle(
		p0[0],
		p0[1],
		colorA,
		p1[0],
		p1[1],
		colorA,
		p2[0],
		p2[1],
		colorB,
	)
	mesh.triangle(
		p0[0],
		p0[1],
		colorA,
		p2[0],
		p2[1],
		colorB,
		p3[0],
		p3[1],
		colorB,
	)
}

const addCopy = (
	mesh: SpinMesh,
	t: BandedTriangle,
	x: number,
	y: number,
	shadowAlpha: number,
): void => {
	const da = (Math.PI * 2) / 3
	const r1 = t.s * 0.5
	const r2 = t.s * 0.35
	const r3 = t.s * 0.2
	const col: Rgba = [t.col[0], t.col[1], t.col[2], 255]
	const dark: Rgba = [t.col[0] * 0.8, t.col[1] * 0.8, t.col[2] * 0.8, 255]
	const shadow: Rgba = [0, 0, 0, shadowAlpha]
	const clear: Rgba = [0, 0, 0, 0]
	const at = (ang: number, r: number): [number, number] => [
		x + Math.cos(ang) * r,
		y + Math.sin(ang) * r,
	]
	for (let i = 0; i < 3; i++) {
		const a1 = t.a + da * i
		const a2 = a1 + da
		quad(
			mesh,
			[at(a2, r1), at(a1, r1), at(a1, r1 * 2), at(a2, r1 * 2)],
			shadow,
			clear,
		)
		quad(mesh, [at(a2, r1), at(a1, r1), at(a1, r2), at(a2, r2)], col, dark)
		quad(mesh, [at(a2, r2), at(a1, r2), at(a1, r3), at(a2, r3)], col, dark)
	}
}

/**
 * Adds a banded triangle with every copy of it that reaches a width x height canvas, each copy
 * turning about its own center. shadowAlpha is the shadow's alpha at the triangle's edge (0 to 255).
 */
export const addBandedTriangle = (
	mesh: SpinMesh,
	t: BandedTriangle,
	width: number,
	height: number,
	shadowAlpha: number,
	spin: BandedSpin,
): void => {
	for (let yy = -1; yy <= 1; yy++) {
		for (let xx = -1; xx <= 1; xx++) {
			const ox = t.x + xx * width
			const oy = t.y + yy * height
			if (ox + t.s < 0 || ox - t.s > width) continue
			if (oy + t.s < 0 || oy - t.s > height) continue
			mesh.group(ox, oy, spin.turns, spin.swing, spin.offset)
			addCopy(mesh, t, ox, oy, shadowAlpha)
		}
	}
}

/**
 * A triangle's motion, from three random calls: a small one turns a third of a turn per loop (its
 * bands look the same after it), a larger one swings at its own phase, less the larger it is.
 */
export const bandedSpin = (
	random: (min: number, max: number) => number,
	s: number,
	width: number,
	height: number,
): BandedSpin => {
	const dir = random(0, 1) < 0.5 ? -1 : 1
	const amp = random(0.2, 0.4)
	const offset = random(0, Math.PI * 2)
	if (s < 0.15 * Math.min(width, height))
		return { turns: dir / 3, swing: 0, offset }
	const damp = Math.min(1, (0.5 * Math.max(width, height)) / s)
	return { turns: 0, swing: dir * amp * damp, offset }
}
