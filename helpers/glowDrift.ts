import type p5 from "p5"

// Shared by the moving versions of soft glow pieces (cells, circir, diez, humo): each glow drifts
// on a small circle of its own, and radial gradient rings are filled on a 2D canvas.

// A small circular orbit: its radius, the angle where it starts and its direction (1 or -1)
export type Orbit = { radius: number; offset: number; turn: number }

/**
 * An orbit with a radius between min and max and a random start and direction. Call it after
 * the still's random calls, so the picture at time 0 stays the same.
 */
export const randomOrbit = (p: p5, min: number, max: number): Orbit => ({
	radius: p.random(min, max),
	offset: p.random(Math.PI * 2),
	turn: p.random() < 0.5 ? -1 : 1,
})

/**
 * Offset of a glow on its orbit at the given loop phase: (0, 0) at phase 0, one turn per loop,
 * farthest (twice the radius) half a loop later.
 */
export const orbitOffset = (orbit: Orbit, phase: number): [number, number] => {
	const a = orbit.offset + phase * orbit.turn
	return [
		orbit.radius * (Math.cos(a) - Math.cos(orbit.offset)),
		orbit.radius * (Math.sin(a) - Math.sin(orbit.offset)),
	]
}

/**
 * Fills the ring between radii r1 and r2 around (x, y) with a radial gradient from color c1 at
 * r1 to color c2 at r2 (CSS colors). Either radius may be the larger one; a zero inner radius
 * fills a disc.
 */
export const fillGradientRing = (
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	r1: number,
	r2: number,
	c1: string,
	c2: string,
): void => {
	const inner = Math.min(r1, r2)
	const outer = Math.max(r1, r2)
	if (outer <= inner) return
	const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
	gradient.addColorStop(0, r1 <= r2 ? c1 : c2)
	gradient.addColorStop(1, r1 <= r2 ? c2 : c1)
	ctx.fillStyle = gradient
	ctx.beginPath()
	ctx.arc(x, y, outer, 0, Math.PI * 2)
	if (inner > 0) {
		ctx.moveTo(x + inner, y)
		ctx.arc(x, y, inner, 0, Math.PI * 2, true)
	}
	ctx.fill()
}
