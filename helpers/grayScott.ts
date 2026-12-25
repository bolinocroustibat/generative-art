// Gray-Scott reaction-diffusion on a grid that wraps around. Chemical U feeds V, V decays;
// feed and kill rates are per cell, so a picture can blend several patterns.

export type GrayScottPreset = { f: number; k: number }

export const GRAY_SCOTT_PRESETS: GrayScottPreset[] = [
	{ f: 0.0367, k: 0.0649 }, // dividing spots
	{ f: 0.0545, k: 0.062 }, // coral
	{ f: 0.029, k: 0.057 }, // worms and mazes
	{ f: 0.037, k: 0.06 }, // fingerprints
	{ f: 0.039, k: 0.058 }, // holes
	{ f: 0.026, k: 0.051 }, // waves breaking into spots
]

export class GrayScott {
	readonly width: number
	readonly height: number
	u: Float32Array
	v: Float32Array
	readonly feed: Float32Array
	readonly kill: Float32Array
	private nu: Float32Array
	private nv: Float32Array

	constructor(width: number, height: number) {
		const n = width * height
		this.width = width
		this.height = height
		this.u = new Float32Array(n).fill(1)
		this.v = new Float32Array(n)
		this.nu = new Float32Array(n)
		this.nv = new Float32Array(n)
		this.feed = new Float32Array(n)
		this.kill = new Float32Array(n)
	}

	// One explicit step, with diffusion rates du and dv and a 9-point Laplacian
	step(du = 1, dv = 0.5): void {
		const { u, v, nu, nv, feed, kill } = this
		const w = this.width
		const h = this.height
		for (let j = 0; j < h; j++) {
			const jm = ((j - 1 + h) % h) * w
			const j0 = j * w
			const jp = ((j + 1) % h) * w
			for (let i = 0; i < w; i++) {
				const im = (i - 1 + w) % w
				const ip = (i + 1) % w
				const k = j0 + i
				const uu = u[k]
				const vv = v[k]
				const lu =
					0.2 * (u[j0 + im] + u[j0 + ip] + u[jm + i] + u[jp + i]) +
					0.05 * (u[jm + im] + u[jm + ip] + u[jp + im] + u[jp + ip]) -
					uu
				const lv =
					0.2 * (v[j0 + im] + v[j0 + ip] + v[jm + i] + v[jp + i]) +
					0.05 * (v[jm + im] + v[jm + ip] + v[jp + im] + v[jp + ip]) -
					vv
				const r = uu * vv * vv
				nu[k] = uu + du * lu - r + feed[k] * (1 - uu)
				nv[k] = vv + dv * lv + r - (feed[k] + kill[k]) * vv
			}
		}
		this.u = nu
		this.nu = u
		this.v = nv
		this.nv = v
	}
}
