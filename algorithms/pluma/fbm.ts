// Value noise, fractal sums and ridged multifractal on a hashed sine lattice

const random2 = (x: number, y: number): number => {
	const d = x * 12.9898 + y * 78.233
	return Math.abs(Math.sin(d) * 43758.5453123) % 1
}

const noise2 = (x: number, y: number): number => {
	const ix = Math.floor(x)
	const iy = Math.floor(y)
	const fx = x % 1
	const fy = y % 1

	const a = random2(ix, iy)
	const b = random2(ix + 1, iy)
	const c = random2(ix, iy + 1)
	const d = random2(ix + 1, iy + 1)

	const ux = fx * fx * (3 - 2 * fx)
	const uy = fy * fy * (3 - 2 * fy)

	return a + (b - a) * ux + (c - a) * uy * (1 - ux) + (d - b) * ux * uy
}

export const fbm = (x: number, y: number): number => {
	let val = 0
	let amp = 0.5
	let px = x
	let py = y
	for (let i = 0; i < 4; i++) {
		val += amp * Math.abs(noise2(px, py))
		px *= 2
		py *= 2
		amp *= 0.5
	}
	return val
}

const ridge = (h: number, offset: number): number => {
	const v = offset - Math.abs(h)
	return v * v
}

export const ridgedMF = (x: number, y: number): number => {
	const lacunarity = 2
	const gain = 0.5
	const offset = 0.9
	let sum = 0
	let freq = 1
	let amp = 0.5
	let prev = 1
	for (let i = 0; i < 4; i++) {
		const n = ridge(fbm(x * freq, y * freq), offset)
		sum += n * amp
		sum += n * amp * prev
		prev = n
		freq *= lacunarity
		amp *= gain
	}
	return sum
}
