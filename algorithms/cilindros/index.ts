import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 920 x 920; the canvas height is 920 units
const DESIGN_SIZE = 920
const RES_AROUND = 128
const RES_ALONG = 32

type Rgb = [number, number, number]

// Huge, far-away cylinders striped by morphing wave shapes, lit and in deep perspective
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let mesh: p5.Geometry | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const unit = p.height / DESIGN_SIZE
		const W = p.width / unit
		const fov = p.PI / 2.5
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10000)

		if (mesh) p.freeGeometry(mesh)
		const geometry = new p5.Geometry(1, 1)
		const vertexColors: number[] = []
		const faces: number[][] = []

		for (let i = 0; i < 20; i++) {
			const rd = p.random(3, 20)
			const x = W * p.random(-1, 1) * rd * p.random(0.4, 1.2)
			const y = DESIGN_SIZE * p.random(-1, 1) * rd * p.random(0.4, 1.2)
			const d = W * rd
			const s = p.random(360, 500) * 1.6
			const rx = p.random(p.TWO_PI)
			const ry = p.random(p.TWO_PI)
			const rz = p.random(p.TWO_PI)
			// The cylinder's own fill pick; every face overrides it
			p.random(rgbColors.length)
			// Each cylinder is placed by hand: translate, then rotate X, Y, Z
			const place = (v: [number, number, number]): p5.Vector => {
				const out = p.createVector(v[0], v[1], v[2])
				rotate(out, rx, ry, rz)
				return out.add(x, y, -d)
			}
			cilindro(s, s * 8, place, geometry, vertexColors, faces)
		}

		geometry.faces = faces
		// vertexColors is missing from the p5 typings
		Object.assign(geometry, { vertexColors })
		geometry.computeNormals()
		mesh = geometry

		p.push()
		p.scale(unit)
		p.translate(0, 0, -400)
		p.lights()
		p.noStroke()
		p.model(mesh)
		p.pop()
	}

	// Processing's rotateX, rotateY, rotateZ applied to a point, innermost (Z) first
	const rotate = (v: p5.Vector, rx: number, ry: number, rz: number): void => {
		let { x, y, z } = v
		let c = Math.cos(rz)
		let s = Math.sin(rz)
		;[x, y] = [x * c - y * s, x * s + y * c]
		c = Math.cos(ry)
		s = Math.sin(ry)
		;[x, z] = [x * c + z * s, -x * s + z * c]
		c = Math.cos(rx)
		s = Math.sin(rx)
		;[y, z] = [y * c - z * s, y * s + z * c]
		v.set(x, y, z)
	}

	const cilindro = (
		diameter: number,
		h: number,
		place: (v: [number, number, number]) => p5.Vector,
		geometry: p5.Geometry,
		vertexColors: number[],
		faces: number[][],
	): void => {
		const r = diameter * 0.5
		const da = p.TWO_PI / RES_AROUND
		const wave = p.random(10)
		const freq = p.random(10)
		const mw = p.random(-0.1, 0.1) * p.random(0.2) * p.random(0.2, 1)
		const mf = p.random(-0.1, 0.1) * p.random(1.2) * p.random(0.4)
		const n = rgbColors.length

		const pushPolygon = (
			points: [number, number, number][],
			tints: Rgb[],
		): void => {
			const start = geometry.vertices.length
			for (let k = 0; k < points.length; k++) {
				geometry.vertices.push(place(points[k]))
				vertexColors.push(...tints[k], 1)
			}
			for (let k = 1; k < points.length - 1; k++) {
				faces.push([start, start + k, start + k + 1])
			}
		}

		for (let j = 0; j < RES_ALONG; j++) {
			const d1 = p.map(j, 0, RES_ALONG, -h * 0.5, h * 0.5)
			const d2 = p.map(j + 1, 0, RES_ALONG, -h * 0.5, h * 0.5)
			const c1 = getColor(waveShape(wave + mw * j, freq + mf * j) * n + 4)
			const c2 = getColor(
				waveShape(wave + mw * (j + 1), freq + mf * (j + 1)) * n + 4,
			)
			for (let i = 0; i < RES_AROUND; i++) {
				const a1 = da * i
				const a2 = da * (i + 1)
				pushPolygon(
					[
						[p.cos(a1) * r, p.sin(a1) * r, d1],
						[p.cos(a2) * r, p.sin(a2) * r, d1],
						[p.cos(a2) * r, p.sin(a2) * r, d2],
						[p.cos(a1) * r, p.sin(a1) * r, d2],
					],
					[c1, c1, c2, c2],
				)
			}
		}
		// The caps
		const cap = (z: number, color: Rgb): void => {
			const points: [number, number, number][] = []
			for (let i = 0; i < RES_AROUND; i++) {
				points.push([p.cos(da * i) * r, p.sin(da * i) * r, z])
			}
			pushPolygon(
				points,
				points.map(() => color),
			)
		}
		cap(-h * 0.5, getColor(waveShape(wave + mw, freq + mw) * n + 4))
		cap(
			h * 0.5,
			getColor(waveShape(wave + mw * RES_ALONG, freq + mf * RES_ALONG) * n + 4),
		)
	}

	// Blends sine, square, triangle and saw waves; wave picks the pair and the mix
	const waveShape = (waveIn: number, freqIn: number): number => {
		const freq = freqIn < 0 ? 1 - Math.abs(freqIn) : freqIn
		const wave = Math.abs(waveIn)
		const form = Math.floor(wave % 4)
		const mix = wave % 1
		const sine = Math.sin(freq * p.TWO_PI) * 0.5 + 0.5
		const quad = Math.floor(((freq + 0.5) % 1) * 2)
		const tri = Math.abs(1 - ((freq + 0.75) % 1) * 2)
		const saw = (freq + 0.5) % 1
		if (form === 0) return p.lerp(sine, quad, mix)
		if (form === 1) return p.lerp(quad, tri, mix)
		if (form === 2) return p.lerp(tri, saw, mix)
		return p.lerp(saw, sine, mix)
	}

	// Palette color at a fractional position, blending neighbors (0-1 channels)
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cilindros",
	})
}

new p5(sketch)
