import type p5 from "p5"
import { simplexNoise } from "./simplexNoise"

// The period of a looping animation, and the length of the MP4 that `v` records, so a recorded
// loop starts and ends on the same frame
export const LOOP_SECONDS = 8

/**
 * Where the sketch is in its loop, from 0 to 2π, read from p.millis() (pinned while recording).
 * A motion that depends only on this phase, through whole turns or sin/cos, loops seamlessly.
 */
export const loopPhase = (p: p5, seconds = LOOP_SECONDS): number =>
	(((p.millis() / 1000) % seconds) / seconds) * Math.PI * 2

/**
 * Simplex noise at (x, y) that comes back to its start when the phase makes a full turn:
 * the time coordinates follow a circle of the given radius. A larger radius moves faster.
 */
export const loopNoise = (
	x: number,
	y: number,
	phase: number,
	radius = 1,
): number =>
	simplexNoise(x, y, Math.cos(phase) * radius, Math.sin(phase) * radius)

/**
 * A turn that loops for a shape with no symmetry: level ±2 makes a full turn per loop (the sign
 * gives the direction), level ±1 swings back and forth by `swing` radians, level 0 stays put.
 */
export const loopSpin = (phase: number, level: number, swing = 0.5): number => {
	if (Math.abs(level) >= 2) return phase * Math.sign(level)
	return Math.sin(phase) * swing * level
}
