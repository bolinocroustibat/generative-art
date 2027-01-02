import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of tristin: the same cloud of translucent shards around the camera. The whole
// cloud swings slowly about the vertical axis and tips a little forward and back, as if the
// viewer looked around inside it. At time 0 it is the still's picture; it loops.

// Swing of the turn about the vertical axis, and of the tilt, in radians
const TURN = 0.2
const TILT = 0.08

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let des = 0
	let det = 0
	let amplitude = 8
	let angles: [number, number, number] = [0, 0, 0]
	let shards: p5.Geometry | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		if (shards) p.freeGeometry(shards)
		shards = null
		p.randomSeed(seed)

		// Drawn at 960 px high with the default perspective camera: the scene scales with the
		// canvas height
		const sc = p.height / 960
		const spread = p.max(p.width, p.height)

		angles = [p.random(p.TAU), p.random(p.TAU), p.random(p.TAU)]

		des = p.random(1000)
		det = (p.random(0.006, 0.008) * 0.5) / sc
		amplitude = 8 * sc

		const size = 80 * sc
		const r = (): number => p.random(-size, size)

		// The shards never change shape: built once, turned each frame
		shards = p.buildGeometry(() => {
			p.noStroke()
			for (let i = 0; i < 1800; i++) {
				const x = p.random(-spread, spread)
				const y = p.random(-spread, spread)
				const z = p.random(-spread, spread)
				const corners: [number, number, number][] = []
				for (let k = 0; k < 4; k++) corners.push([x + r(), y + r(), z + r()])
				p.beginShape()
				for (const [cx, cy, cz] of corners) {
					const [dx, dy, dz] = deform(cx, cy, cz)
					const col = getColor(p.random(colors.length))
					col.setAlpha(p.random(255))
					p.fill(col)
					p.vertex(dx, dy, dz)
				}
				p.endShape(p.CLOSE)
			}
		})
	}

	// The same noise gives both angles and the distance
	const deform = (
		x: number,
		y: number,
		z: number,
	): [number, number, number] => {
		const n = simplexNoise(des + x * det, des + y * det)
		const a1 = n * p.TAU
		const a2 = n * p.TAU
		const dd = n * amplitude
		return [
			x + Math.cos(a2) * Math.cos(a1) * dd,
			y + Math.cos(a2) * Math.sin(a1) * dd,
			z + Math.sin(a2) * dd,
		]
	}

	// Palette position in [0, 1), wrapping around
	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % 1
		const ind1 = p.floor(v * n)
		const ind2 = (ind1 + 1) % n
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * n) % 1,
		)
	}

	p.draw = (): void => {
		if (!shards) return
		const phase = loopPhase(p)
		p.background(0)
		p.push()
		p.rotateY(Math.sin(phase) * TURN)
		p.rotateX((1 - Math.cos(phase)) * TILT)
		p.rotateX(angles[0])
		p.rotateY(angles[1])
		p.rotateZ(angles[2])
		p.noStroke()
		p.model(shards)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tristin/tristin_motion",
	})
}

new p5(sketch)
