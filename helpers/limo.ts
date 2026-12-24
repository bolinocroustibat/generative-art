// Value noise in double precision, with a cosine-table fade and many octaves.
// Used by the limo sketches, whose tiny noise steps need more precision than p5's noise().

const YWRAPB = 4
const YWRAP = 1 << YWRAPB
const ZWRAPB = 8
const ZWRAP = 1 << ZWRAPB
const SIZE = 4095
const SINCOS_PRECISION = 0.5
const SINCOS_LENGTH = Math.floor(360 / SINCOS_PRECISION)
const HALF_LENGTH = SINCOS_LENGTH >> 1

const cosTable: number[] = []
for (let i = 0; i < SINCOS_LENGTH; i++) {
	cosTable.push(Math.fround(Math.cos((i * Math.PI * SINCOS_PRECISION) / 180)))
}

const fade = (t: number): number =>
	0.5 * (1 - cosTable[Math.floor(t * HALF_LENGTH) % SINCOS_LENGTH])

export class DoubleNoise {
	octaves = 4
	falloff = 0.5
	table: Float64Array

	// random returns values in [0, 1)
	constructor(random: () => number) {
		this.table = new Float64Array(SIZE + 1)
		for (let i = 0; i <= SIZE; i++) this.table[i] = random()
	}

	noise(xIn: number, yIn = 0, zIn = 0): number {
		const t = this.table
		const x = Math.abs(xIn)
		const y = Math.abs(yIn)
		const z = Math.abs(zIn)
		let xi = Math.floor(x)
		let yi = Math.floor(y)
		let zi = Math.floor(z)
		let xf = x - xi
		let yf = y - yi
		let zf = z - zi
		let r = 0
		let ampl = 0.5
		for (let i = 0; i < this.octaves; i++) {
			let of = xi + (yi << YWRAPB) + (zi << ZWRAPB)
			const rxf = fade(xf)
			const ryf = fade(yf)
			let n1 = t[of & SIZE]
			n1 += rxf * (t[(of + 1) & SIZE] - n1)
			// Fade weights of 0 (flat y or z, as in 1D and 2D calls) skip their lookups
			if (ryf !== 0) {
				let n2 = t[(of + YWRAP) & SIZE]
				n2 += rxf * (t[(of + YWRAP + 1) & SIZE] - n2)
				n1 += ryf * (n2 - n1)
			}
			const rzf = fade(zf)
			if (rzf !== 0) {
				of += ZWRAP
				let n2 = t[of & SIZE]
				n2 += rxf * (t[(of + 1) & SIZE] - n2)
				let n3 = t[(of + YWRAP) & SIZE]
				n3 += rxf * (t[(of + YWRAP + 1) & SIZE] - n3)
				n2 += ryf * (n3 - n2)
				n1 += rzf * (n2 - n1)
			}
			r += n1 * ampl
			ampl *= this.falloff
			xi <<= 1
			xf *= 2
			yi <<= 1
			yf *= 2
			zi <<= 1
			zf *= 2
			if (xf >= 1) {
				xi++
				xf--
			}
			if (yf >= 1) {
				yi++
				yf--
			}
			if (zf >= 1) {
				zi++
				zf--
			}
		}
		return r
	}
}
