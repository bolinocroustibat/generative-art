import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 540; the canvas height is 540 units
const DESIGN_HEIGHT = 540
const LAYERS = 4
const RINGS = 200
const SEGMENTS = 360
// A new seed every 120 frames, as in the original
const SEED_FRAMES = 120

type Ring = {
	x: number
	y: number
	angle: number
	speed: number
	geometry: p5.Geometry
}

type Layer = { rx: number; ry: number; rz: number; rings: Ring[] }

// Four tori of thin, broken white hoops, each hoop spinning on its own axis
const sketch = (p: p5) => {
	let seed: number
	let fov = p.PI / 1.5
	let layers: Layer[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		p.frameRate(30)
		seed = 4
		generate()
	}

	// The random sequence is the same every frame, so each hoop's dashes are built once
	const generate = (): void => {
		for (const layer of layers) {
			for (const ring of layer.rings) p.freeGeometry(ring.geometry)
		}
		p.randomSeed(seed)
		fov = p.PI / p.random(1.1, 2)
		layers = []
		for (let k = 0; k < LAYERS; k++) {
			const rx = p.random(p.TWO_PI)
			const ry = p.random(p.TWO_PI)
			const rz = p.random(p.TWO_PI)
			const r = DESIGN_HEIGHT * p.random(1, 2)
			const rr = r * p.random(0.8, 1)
			const da = p.TWO_PI / RINGS
			const rings: Ring[] = []
			for (let i = 0; i < RINGS; i++) {
				const angle = da * i
				const a = p.random(1, 4)
				const speed = p.random(-0.05, 0.05)
				rings.push({
					x: p.cos(angle) * r,
					y: p.sin(angle) * r,
					angle,
					speed,
					geometry: hoop(rr, a),
				})
			}
			layers.push({ rx, ry, rz, rings })
		}
	}

	// A band of width 2a around a circle, with most of its segments left out
	const hoop = (s: number, a: number): p5.Geometry => {
		const r = s * 0.5
		const da = p.TWO_PI / SEGMENTS
		const max = p.random(0.6, 1)
		const geometry = new p5.Geometry(1, 1)
		const faces: number[][] = []
		for (let i = 0; i < SEGMENTS; i++) {
			if (p.random(1) < max) continue
			const a1 = da * i
			const a2 = da * (i + 1)
			const base = geometry.vertices.length
			geometry.vertices.push(
				p.createVector(p.cos(a1) * r, p.sin(a1) * r, a),
				p.createVector(p.cos(a1) * r, p.sin(a1) * r, -a),
				p.createVector(p.cos(a2) * r, p.sin(a2) * r, -a),
				p.createVector(p.cos(a2) * r, p.sin(a2) * r, a),
			)
			faces.push([base, base + 1, base + 2], [base, base + 2, base + 3])
		}
		geometry.faces = faces
		return geometry
	}

	p.draw = (): void => {
		if (p.frameCount % SEED_FRAMES === 0) {
			seed = p.floor(p.random(999999))
			generate()
		}
		p.background(0)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)
		p.noStroke()
		p.fill(255)
		p.push()
		p.scale(p.height / DESIGN_HEIGHT)
		for (const layer of layers) {
			// The layer rotations add up, as in the original
			p.rotateX(layer.rx)
			p.rotateY(layer.ry)
			p.rotateZ(layer.rz)
			for (const ring of layer.rings) {
				if (ring.geometry.faces.length === 0) continue
				p.push()
				p.translate(ring.x, ring.y)
				p.rotateZ(ring.angle)
				p.rotateX(p.HALF_PI)
				p.rotateZ(p.frameCount * ring.speed)
				p.model(ring.geometry)
				p.pop()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "datatata/datatata_animation",
	})
}

new p5(sketch)
