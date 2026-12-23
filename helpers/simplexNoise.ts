// Simplex noise with the same output as toxiclibs' SimplexNoise.noise (Stefan Gustavson's
// reference implementation, fixed permutation table). Values are in [-1, 1].
// It does not depend on p.randomSeed or p.noiseSeed: sketches offset the inputs instead.

const GRAD3 = [
	[1, 1, 0],
	[-1, 1, 0],
	[1, -1, 0],
	[-1, -1, 0],
	[1, 0, 1],
	[-1, 0, 1],
	[1, 0, -1],
	[-1, 0, -1],
	[0, 1, 1],
	[0, -1, 1],
	[0, 1, -1],
	[0, -1, -1],
]

const GRAD4 = [
	[0, 1, 1, 1],
	[0, 1, 1, -1],
	[0, 1, -1, 1],
	[0, 1, -1, -1],
	[0, -1, 1, 1],
	[0, -1, 1, -1],
	[0, -1, -1, 1],
	[0, -1, -1, -1],
	[1, 0, 1, 1],
	[1, 0, 1, -1],
	[1, 0, -1, 1],
	[1, 0, -1, -1],
	[-1, 0, 1, 1],
	[-1, 0, 1, -1],
	[-1, 0, -1, 1],
	[-1, 0, -1, -1],
	[1, 1, 0, 1],
	[1, 1, 0, -1],
	[1, -1, 0, 1],
	[1, -1, 0, -1],
	[-1, 1, 0, 1],
	[-1, 1, 0, -1],
	[-1, -1, 0, 1],
	[-1, -1, 0, -1],
	[1, 1, 1, 0],
	[1, 1, -1, 0],
	[1, -1, 1, 0],
	[1, -1, -1, 0],
	[-1, 1, 1, 0],
	[-1, 1, -1, 0],
	[-1, -1, 1, 0],
	[-1, -1, -1, 0],
]

// biome-ignore format: reference permutation table
const P = [151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180]

const PERM = Array.from({ length: 512 }, (_, i) => P[i & 255])

// biome-ignore format: lookup table for the 4D simplex traversal order
const SIMPLEX = [
	[0,1,2,3],[0,1,3,2],[0,0,0,0],[0,2,3,1],[0,0,0,0],[0,0,0,0],[0,0,0,0],[1,2,3,0],
	[0,2,1,3],[0,0,0,0],[0,3,1,2],[0,3,2,1],[0,0,0,0],[0,0,0,0],[0,0,0,0],[1,3,2,0],
	[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
	[1,2,0,3],[0,0,0,0],[1,3,0,2],[0,0,0,0],[0,0,0,0],[0,0,0,0],[2,3,0,1],[2,3,1,0],
	[1,0,2,3],[1,0,3,2],[0,0,0,0],[0,0,0,0],[0,0,0,0],[2,0,3,1],[0,0,0,0],[2,1,3,0],
	[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
	[2,0,1,3],[0,0,0,0],[0,0,0,0],[0,0,0,0],[3,0,1,2],[3,0,2,1],[0,0,0,0],[3,1,2,0],
	[2,1,0,3],[0,0,0,0],[0,0,0,0],[0,0,0,0],[3,1,0,2],[0,0,0,0],[3,2,0,1],[3,2,1,0],
]

const F2 = 0.5 * (Math.sqrt(3) - 1)
const G2 = (3 - Math.sqrt(3)) / 6
const F3 = 1 / 3
const G3 = 1 / 6
const F4 = (Math.sqrt(5) - 1) / 4
const G4 = (5 - Math.sqrt(5)) / 20

const dot2 = (g: number[], x: number, y: number) => g[0] * x + g[1] * y
const dot3 = (g: number[], x: number, y: number, z: number) =>
	g[0] * x + g[1] * y + g[2] * z
const dot4 = (g: number[], x: number, y: number, z: number, w: number) =>
	g[0] * x + g[1] * y + g[2] * z + g[3] * w

const noise2 = (xin: number, yin: number): number => {
	const s = (xin + yin) * F2
	const i = Math.floor(xin + s)
	const j = Math.floor(yin + s)
	const t = (i + j) * G2
	const x0 = xin - (i - t)
	const y0 = yin - (j - t)
	const [i1, j1] = x0 > y0 ? [1, 0] : [0, 1]
	const x1 = x0 - i1 + G2
	const y1 = y0 - j1 + G2
	const x2 = x0 - 1 + 2 * G2
	const y2 = y0 - 1 + 2 * G2
	const ii = i & 255
	const jj = j & 255
	const corners: [number, number, number][] = [
		[x0, y0, PERM[ii + PERM[jj]] % 12],
		[x1, y1, PERM[ii + i1 + PERM[jj + j1]] % 12],
		[x2, y2, PERM[ii + 1 + PERM[jj + 1]] % 12],
	]
	let n = 0
	for (const [x, y, g] of corners) {
		let t0 = 0.5 - x * x - y * y
		if (t0 > 0) {
			t0 *= t0
			n += t0 * t0 * dot2(GRAD3[g], x, y)
		}
	}
	return 70 * n
}

const noise3 = (xin: number, yin: number, zin: number): number => {
	const s = (xin + yin + zin) * F3
	const i = Math.floor(xin + s)
	const j = Math.floor(yin + s)
	const k = Math.floor(zin + s)
	const t = (i + j + k) * G3
	const x0 = xin - (i - t)
	const y0 = yin - (j - t)
	const z0 = zin - (k - t)
	let order: number[]
	if (x0 >= y0) {
		if (y0 >= z0) order = [1, 0, 0, 1, 1, 0]
		else if (x0 >= z0) order = [1, 0, 0, 1, 0, 1]
		else order = [0, 0, 1, 1, 0, 1]
	} else if (y0 < z0) order = [0, 0, 1, 0, 1, 1]
	else if (x0 < z0) order = [0, 1, 0, 0, 1, 1]
	else order = [0, 1, 0, 1, 1, 0]
	const [i1, j1, k1, i2, j2, k2] = order
	const ii = i & 255
	const jj = j & 255
	const kk = k & 255
	const corners: [number, number, number, number][] = [
		[x0, y0, z0, PERM[ii + PERM[jj + PERM[kk]]] % 12],
		[
			x0 - i1 + G3,
			y0 - j1 + G3,
			z0 - k1 + G3,
			PERM[ii + i1 + PERM[jj + j1 + PERM[kk + k1]]] % 12,
		],
		[
			x0 - i2 + 2 * G3,
			y0 - j2 + 2 * G3,
			z0 - k2 + 2 * G3,
			PERM[ii + i2 + PERM[jj + j2 + PERM[kk + k2]]] % 12,
		],
		[
			x0 - 1 + 3 * G3,
			y0 - 1 + 3 * G3,
			z0 - 1 + 3 * G3,
			PERM[ii + 1 + PERM[jj + 1 + PERM[kk + 1]]] % 12,
		],
	]
	let n = 0
	for (const [x, y, z, g] of corners) {
		let t0 = 0.6 - x * x - y * y - z * z
		if (t0 > 0) {
			t0 *= t0
			n += t0 * t0 * dot3(GRAD3[g], x, y, z)
		}
	}
	return 32 * n
}

const noise4 = (x: number, y: number, z: number, w: number): number => {
	const s = (x + y + z + w) * F4
	const i = Math.floor(x + s)
	const j = Math.floor(y + s)
	const k = Math.floor(z + s)
	const l = Math.floor(w + s)
	const t = (i + j + k + l) * G4
	const x0 = x - (i - t)
	const y0 = y - (j - t)
	const z0 = z - (k - t)
	const w0 = w - (l - t)
	const c =
		(x0 > y0 ? 32 : 0) +
		(x0 > z0 ? 16 : 0) +
		(y0 > z0 ? 8 : 0) +
		(x0 > w0 ? 4 : 0) +
		(y0 > w0 ? 2 : 0) +
		(z0 > w0 ? 1 : 0)
	const sc = SIMPLEX[c]
	const offsets = [3, 2, 1].map((threshold) =>
		sc.map((value) => (value >= threshold ? 1 : 0)),
	)
	const ii = i & 255
	const jj = j & 255
	const kk = k & 255
	const ll = l & 255
	const hash = (a: number, b: number, c2: number, d: number) =>
		PERM[ii + a + PERM[jj + b + PERM[kk + c2 + PERM[ll + d]]]] % 32
	const corners: [number, number, number, number, number][] = [
		[x0, y0, z0, w0, hash(0, 0, 0, 0)],
	]
	offsets.forEach(([a, b, c2, d], index) => {
		const g = (index + 1) * G4
		corners.push([
			x0 - a + g,
			y0 - b + g,
			z0 - c2 + g,
			w0 - d + g,
			hash(a, b, c2, d),
		])
	})
	const g4 = 4 * G4
	corners.push([
		x0 - 1 + g4,
		y0 - 1 + g4,
		z0 - 1 + g4,
		w0 - 1 + g4,
		hash(1, 1, 1, 1),
	])
	let n = 0
	for (const [cx, cy, cz, cw, g] of corners) {
		let t0 = 0.6 - cx * cx - cy * cy - cz * cz - cw * cw
		if (t0 > 0) {
			t0 *= t0
			n += t0 * t0 * dot4(GRAD4[g], cx, cy, cz, cw)
		}
	}
	return 27 * n
}

export function simplexNoise(x: number, y: number): number
export function simplexNoise(x: number, y: number, z: number): number
export function simplexNoise(x: number, y: number, z: number, w: number): number
export function simplexNoise(
	x: number,
	y: number,
	z?: number,
	w?: number,
): number {
	if (z === undefined) return noise2(x, y)
	if (w === undefined) return noise3(x, y, z)
	return noise4(x, y, z, w)
}
