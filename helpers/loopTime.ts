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

/**
 * Eased progress, from 0 to 1, of a step that starts at `start` and lasts `length`, with `time`,
 * `start` and `length` as shares of the loop (phase / 2π).
 */
export const loopStep = (
	time: number,
	start: number,
	length: number,
): number => {
	const u = Math.min(1, Math.max(0, (time - start) / length))
	return u * u * (3 - 2 * u)
}

/**
 * Flip that goes out and comes back within the loop: the returned scale goes from 1 to −1 (the
 * shape mirrored) during the step that starts at `start`, then back to 1 half a loop later.
 * `start` must lie between 0 and 0.5 − `length` so the scale is 1 at time 0.
 */
export const loopFlip = (time: number, start: number, length: number): number =>
	Math.cos(
		Math.PI *
			(loopStep(time, start, length) - loopStep(time, start + 0.5, length)),
	)
