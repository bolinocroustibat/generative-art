import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn with a canvas height of 920 units
const DESIGN_SIZE = 920
const RES_AROUND = 128
const RES_ALONG = 32
// Rings of colour computed past each end, for the stripes that slide in
const MARGIN = 24
const STRIP = RES_ALONG + 1 + 2 * MARGIN
// The largest slide, in rings: the offset swings within twice this
const MAX_SLIDE = 10

type Rgb = [number, number, number]

type Cylinder = {
	geometry: p5.Geometry
	// Row 0: the ring colours from ring -MARGIN on; row 1: the two caps
	strip: p5.Image
	slide: number
	phase: number
}

// Moving version of cilindros: the same huge, far-away cylinders, whose wave-shaped stripes slide
// back and forth along each cylinder's axis, each with its own reach and timing, under the same
// light. The caps keep their colour. At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let cylinders: Cylinder[] = []
	let material: p5.Shader | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		// Each cylinder's colours come from its strip; the slide moves where the rings read it
		material = p.baseMaterialShader().modify({
			uniforms: { "float slide": 0 },
			"Vertex getObjectInputs": `(Vertex inputs) {
				if (inputs.texCoord.y < 0.5) inputs.texCoord.x += slide;
				return inputs;
			}`,
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		for (const cylinder of cylinders) p.freeGeometry(cylinder.geometry)
		cylinders = []
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.height / DESIGN_SIZE
		const W = p.width / unit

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
			cylinders.push(cilindro(s, s * 8, place))
		}

		// Motion only, after every draw of the still
		for (const cylinder of cylinders) {
			cylinder.slide = p.random(3, MAX_SLIDE) * (p.random(1) < 0.5 ? -1 : 1)
			cylinder.phase = p.random(p.TWO_PI)
		}
	}

	// rotateX, rotateY, rotateZ applied to a point, innermost (Z) first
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
	): Cylinder => {
		const r = diameter * 0.5
		const da = p.TWO_PI / RES_AROUND
		const wave = p.random(10)
		const freq = p.random(10)
		const mw = p.random(-0.1, 0.1) * p.random(0.2) * p.random(0.2, 1)
		const mf = p.random(-0.1, 0.1) * p.random(1.2) * p.random(0.4)
		const n = rgbColors.length
		const ring = (j: number): Rgb =>
			getColor(waveShape(wave + mw * j, freq + mf * j) * n + 4)

		const geometry = new p5.Geometry(1, 1)
		const faces: number[][] = []
		// The texel centre of ring j in row 0, and of cap k in row 1
		const ringU = (j: number): number => (j + MARGIN + 0.5) / STRIP
		const pushPolygon = (
			points: [number, number, number][],
			uvs: [number, number][],
		): void => {
			const start = geometry.vertices.length
			for (let k = 0; k < points.length; k++) {
				geometry.vertices.push(place(points[k]))
				geometry.uvs.push(uvs[k][0], uvs[k][1])
			}
			for (let k = 1; k < points.length - 1; k++) {
				faces.push([start, start + k, start + k + 1])
			}
		}

		for (let j = 0; j < RES_ALONG; j++) {
			const d1 = p.map(j, 0, RES_ALONG, -h * 0.5, h * 0.5)
			const d2 = p.map(j + 1, 0, RES_ALONG, -h * 0.5, h * 0.5)
			const u1 = ringU(j)
			const u2 = ringU(j + 1)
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
					[
						[u1, 0.25],
						[u1, 0.25],
						[u2, 0.25],
						[u2, 0.25],
					],
				)
			}
		}
		// The caps
		const cap = (z: number, texel: number): void => {
			const points: [number, number, number][] = []
			for (let i = 0; i < RES_AROUND; i++) {
				points.push([p.cos(da * i) * r, p.sin(da * i) * r, z])
			}
			const uv: [number, number] = [(texel + 0.5) / STRIP, 0.75]
			pushPolygon(
				points,
				points.map(() => uv),
			)
		}
		cap(-h * 0.5, 0)
		cap(h * 0.5, 1)
		geometry.faces = faces
		geometry.computeNormals()

		// The colours: every ring the slide can reach, then the caps
		const strip = p.createImage(STRIP, 2)
		strip.loadPixels()
		const put = (texel: number, rgb: Rgb): void => {
			strip.pixels[texel * 4] = rgb[0] * 255
			strip.pixels[texel * 4 + 1] = rgb[1] * 255
			strip.pixels[texel * 4 + 2] = rgb[2] * 255
			strip.pixels[texel * 4 + 3] = 255
		}
		for (let k = 0; k < STRIP; k++) put(k, ring(k - MARGIN))
		for (let k = 0; k < STRIP; k++) put(STRIP + k, [0, 0, 0])
		put(STRIP, getColor(waveShape(wave + mw, freq + mw) * n + 4))
		put(STRIP + 1, ring(RES_ALONG))
		strip.updatePixels()

		return { geometry, strip, slide: 0, phase: 0 }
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

	p.draw = (): void => {
		if (!material || cylinders.length === 0) return

		const loop = loopPhase(p)
		const unit = p.height / DESIGN_SIZE
		const fov = p.PI / 2.5
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10000)

		p.background(0)
		p.push()
		p.scale(unit)
		p.translate(0, 0, -400)
		p.lights()
		p.noStroke()
		p.textureMode(p.NORMAL)
		p.shader(material)
		for (const cylinder of cylinders) {
			// A swing that is zero at time 0, in rings
			const rings =
				(Math.sin(loop + cylinder.phase) - Math.sin(cylinder.phase)) *
				cylinder.slide
			material.setUniform("slide", rings / STRIP)
			p.texture(cylinder.strip)
			p.model(cylinder.geometry)
		}
		p.resetShader()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "cilindros/cilindros_motion",
	})
}

new p5(sketch)
