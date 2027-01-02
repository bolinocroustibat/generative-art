import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of arc: the same twelve rings of lit boxes over a grid. Each ring swings about
// its own axis, at its own pace and direction, so the rings slide past each other while the
// lights stay put. Big rings swing by a smaller angle. Each ring is built once as one geometry.
// At time 0 it is the still's picture; it loops.

type Ring = {
	cc: number
	size: number
	ic: number
	dc: number
	ampAngX: number
	iteAngX: number
	ampAngY: number
	iteAngY: number
	iteScl: number
	w: number
	h: number
	d: number
	sca: number
	des: number
}

// How far, in pixels, a ring's boxes move at most
const RING_TRAVEL = 60

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let back: p5.Color
	let fov = 1
	let tilt: [number, number, number] = [0, 0, 0]
	let c = 0
	let sc = 0
	let rings: Ring[] = []
	let geometries: p5.Geometry[] = []
	let swings: { amp: number; offset: number }[] = []
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// The still's random calls, in the same order; each ring becomes one geometry
	const build = (): void => {
		ready = false
		// The background is picked before seeding the generator
		back = getRandomColor(p, colors)

		p.randomSeed(seed)
		p.noiseSeed(seed)
		const span = p.min(p.width, p.height)
		const unit = p.height / 960
		fov = p.PI / p.random(1.4, 1.9)
		tilt = [p.random(-0.1, 0.1), p.random(-0.1, 0.1), p.random(-0.1, 0.1)]
		c = p.floor(p.random(18, 45))
		sc = p.random(4)

		rings = []
		for (let j = 0; j < 12; j++) {
			const cc = p.floor(p.random(38, 90) * 4)
			const size = span * 0.3 * p.random(2)
			const ic = p.random(1)
			const dc = (1 / cc) * p.floor(prandom(1, p.random(4, 30)))
			const ampAngX = p.random(1.2)
			const iteAngX = p.floor(p.random(1, 4))
			const ampAngY = p.random(1.8)
			const iteAngY = p.floor(p.random(1, 5))
			const iteScl = p.floor(p.random(1, 5))
			const w = p.random(30, 60) * 0.6 * unit
			const h = p.random(2, 5) * 0.125 * unit
			const d = p.random(20, 60) * 0.6 * unit
			const sca = p.random(1, 40)
			const des = p.random(-400, 200) * unit
			rings.push({
				cc,
				size,
				ic,
				dc,
				ampAngX,
				iteAngX,
				ampAngY,
				iteAngY,
				iteScl,
				w,
				h,
				d,
				sca,
				des,
			})
		}

		// Motion only, after all of the still's random calls
		swings = rings.map((ring) => {
			const dir = p.random(1) < 0.5 ? -1 : 1
			const travel = RING_TRAVEL * p.random(0.5, 1)
			return {
				amp: dir * Math.min(0.35, travel / Math.max(ring.size, 1)),
				offset: p.random(p.TWO_PI),
			}
		})

		for (const geometry of geometries) p.freeGeometry(geometry)
		geometries = rings.map((ring) => p.buildGeometry(() => drawRing(ring)))
		ready = true
	}

	const drawRing = (ring: Ring): void => {
		const { cc, size, ic, dc, w, h, d, sca } = ring
		const da = p.TAU / cc
		p.noStroke()
		for (let i = 0; i < cc; i++) {
			const val = p.map(i, 0, cc, 0, 1)
			p.fill(getColor(ic + dc * i))
			p.push()
			p.translate(p.cos(da * i) * size, p.sin(da * i) * size, ring.des)
			p.rotateZ(da * i)
			p.rotateX(ring.ampAngX * p.cos(val * ring.iteAngX * p.TAU))
			p.rotateY(ring.ampAngY * p.cos(val * ring.iteAngY * p.TAU))
			const ss = sca * p.cos(val * ring.iteScl * p.TAU) * 0.2 + 0.8
			p.box(w * ss, h * ss, d * ss)
			p.pop()
		}
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		p.background(back)
		p.push()
		p.noLights()

		// Camera at the default distance: eye at (height / 2) / tan(PI / 6) on the z axis
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		p.ambientLight(120, 120, 60)
		p.directionalLight(2, 60, 128, 0, -1, 1)
		p.directionalLight(200, 60, 128, 0, 1, 0)
		p.directionalLight(40, 60, 40, 1, 1, 0)
		p.specularColor(0, 0, 0)

		const unit = p.height / 960
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)

		p.translate(0, 0, 500 * unit)
		p.rotateX(tilt[0])
		p.rotateY(tilt[1])
		p.rotateZ(tilt[2])

		const sw = (p.width * sc) / c
		const sh = (p.height * sc) / c
		p.stroke(0)
		p.strokeWeight(1)
		for (let i = 0; i < c; i++) {
			p.line(
				-p.width * sc * 0.5,
				i * sh - p.height * sc * 0.5,
				p.width * sc * 0.5,
				i * sh - p.height * sc * 0.5,
			)
			p.line(
				i * sw - p.width * sc * 0.5,
				-p.height * sc * 0.5,
				i * sw - p.width * sc * 0.5,
				p.height * sc * 0.5,
			)
		}

		p.noStroke()
		for (let j = 0; j < geometries.length; j++) {
			const { amp, offset } = swings[j]
			p.push()
			p.rotateZ(amp * (Math.sin(phase + offset) - Math.sin(offset)))
			p.model(geometries[j])
			p.pop()
		}
		p.pop()
	}

	// random(low, high) that returns low when high is not above it
	const prandom = (low: number, high: number): number => {
		return low >= high ? low : p.random(low, high)
	}

	// Position in [0, 1) mapped across the whole palette, interpolated between neighbors
	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % 1
		const n = colors.length
		const ind1 = Math.floor(v * n)
		const ind2 = (Math.floor(v * n) + 1) % n
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * n) % 1,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "arc/arc_motion",
	})
}

new p5(sketch)
