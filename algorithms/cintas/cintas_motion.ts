import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = {
	x: number
	y: number
}

type Ribbon = {
	points: Point[]
	color: p5.Color
	thickness: number
	// Which way the lights run along the ribbon
	direction: number
	// The ribbon, built once: drawing 2000 points a frame in immediate mode is too slow
	mesh?: p5.Geometry
}

// A light every LIGHT_GAP points, LIGHT_LENGTH points long, moving one gap per loop
const LIGHT_GAP = 260
const LIGHT_LENGTH = 140

// Moving version of cintas: the same ribbons, tumbling, with lights running along them that fade
// in and out. At time 0 the picture is the still's; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let ribbons: Ribbon[] = []
	let tiltX = 0
	let tiltY = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		build()
	}

	const build = (): void => {
		ready = false
		for (const ribbon of ribbons) {
			if (ribbon.mesh) p.freeGeometry(ribbon.mesh)
		}
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(1)

		tiltX = p.random(-1.2, 1.2)
		tiltY = p.random(-1.2, 1.2)
		const unit = p.min(p.width, p.height) / 960
		const vel = 5 * unit
		const thickness = 100 * unit
		const det = (p.random(0.001, 0.02) * p.random(1)) / unit
		const next: Ribbon[] = []

		for (let i = 0; i < 10; i++) {
			const ang = p.random(p.TWO_PI)
			const des = p.random(100)
			const points: Point[] = []
			let x = 0
			let y = 0
			for (let j = 0; j < 1000; j++) {
				const a = p.noise(des + x * det, des + y * det) * p.TWO_PI - ang
				points.push({ x, y })
				x += p.cos(a) * vel
				y += p.sin(a) * vel
			}
			points.reverse()

			x = 0
			y = 0
			for (let j = 0; j < 1000; j++) {
				const a = p.noise(des + x * det, des + y * det) * p.TWO_PI - ang
				points.push({ x, y })
				x -= p.cos(a) * vel
				y -= p.sin(a) * vel
			}

			next.push({
				points,
				color: rcol(),
				thickness,
				direction: i % 2 === 0 ? 1 : -1,
			})
		}

		for (const ribbon of next) {
			ribbon.mesh = p.buildGeometry(() => {
				strip(ribbon.points, 0, ribbon.points.length, 0, ribbon.thickness)
			})
		}
		ribbons = next
		ready = true
	}

	const strip = (
		points: Point[],
		from: number,
		to: number,
		z0: number,
		z1: number,
	): void => {
		p.beginShape(p.TRIANGLE_STRIP)
		for (let i = from; i < to; i++) {
			const pt = points[i]
			if (!pt) continue
			p.vertex(pt.x, pt.y, z0)
			p.vertex(pt.x, pt.y, z1)
		}
		p.endShape()
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	p.draw = (): void => {
		if (!ready) return
		const loop = loopPhase(p)
		p.background("#181818")
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			-p.max(p.width, p.height) * 4,
			p.max(p.width, p.height) * 8,
		)
		// Both swings are zero at time 0
		p.rotateX(tiltX + Math.sin(loop) * 0.28)
		p.rotateY(tiltY + (Math.cos(loop) - 1) * 0.4)
		p.noStroke()
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.CULL_FACE)

		const shift = Math.floor((loop / p.TWO_PI) * LIGHT_GAP)
		// 0 at the start and end of the loop, so the lights are not there at time 0
		const glow = (1 - Math.cos(loop)) / 2
		for (const ribbon of ribbons) {
			if (!ribbon.mesh) continue
			const count = ribbon.points.length
			p.fill(ribbon.color)
			p.model(ribbon.mesh)
			if (glow < 0.01) continue

			p.fill(p.lerpColor(ribbon.color, p.color(255), 0.55 * glow))
			// The lights cover their ribbon exactly: pulled toward the camera, they win the depth
			// test over it without poking through the ribbons in front
			gl.enable(gl.POLYGON_OFFSET_FILL)
			gl.polygonOffset(-1, -4)
			const offset =
				(((shift * ribbon.direction) % LIGHT_GAP) + LIGHT_GAP) % LIGHT_GAP
			for (let start = offset - LIGHT_GAP; start < count; start += LIGHT_GAP) {
				const from = Math.max(0, start)
				const to = Math.min(count, start + LIGHT_LENGTH)
				if (to - from > 1) strip(ribbon.points, from, to, 0, ribbon.thickness)
			}
			gl.disable(gl.POLYGON_OFFSET_FILL)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "cintas/cintas_motion",
	})
}

new p5(sketch)
