import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600 at 25 frames per second
const BASE_W = 800
const BASE_H = 600
const GRID = 20
const CELL = 50
// The original zoomed in over 90 seconds, then quit; the port holds the last zoom
const ZOOM_FRAMES = 25 * 90

// Pillar colors are fixed in the original: yellow at the bottom, red at the top
const C1: [number, number, number] = [0xff, 0xcb, 0x3b]
const C2: [number, number, number] = [0xfa, 0x28, 0x44]

type Pilar = { x: number; y: number; z: number; h: number }
type Job = { at: number; i: number; j: number }

// A 20 x 20 field of square pillars of random heights, shaded from yellow to red and lit
// from the sides, seen by a camera that cuts to a new angle every few seconds while slowly
// zooming in. Every few seconds, pillars are rebuilt one by one at new heights.
// Drag to turn the camera and click to rebuild fifty pillars, as in the original.
const sketch = (p: p5) => {
	let seed: number
	let pilares: Pilar[][] = []
	let jobs: Job[] = []
	let unit = 1
	let frame = 0
	const cam = { rotx: -0.8046021, roty: 4.3054013, vely: 0, time: 0 }

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		p.frameRate(25)
		seed = p.floor(p.random(999999))
		generate()
	}

	const pilar = (i: number, j: number): Pilar => {
		const tam = p.floor(p.random(1, 8)) * CELL
		return { x: (i - 10) * CELL, y: -tam / 2, z: (j - 10) * CELL, h: tam }
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		pilares = []
		for (let i = 0; i < GRID; i++) {
			pilares.push([])
			for (let j = 0; j < GRID; j++) pilares[i].push(pilar(i, j))
		}
		jobs = []
		frame = 0
		cam.time = 0
	}

	// The original ran these in threads with delays between pillars; here they are scheduled
	const remplazar = (): void => {
		let at = p.millis()
		for (let k = 0; k < 50; k++) {
			at += p.random(50, 100)
			jobs.push({ at, i: p.floor(p.random(GRID)), j: p.floor(p.random(GRID)) })
		}
	}

	const reconstruir = (): void => {
		const byRows = p.random(1) < 0.5
		let at = p.millis()
		for (let a = 0; a < GRID; a++) {
			for (let b = 0; b < GRID; b++) {
				at += 10
				jobs.push(byRows ? { at, i: b, j: a } : { at, i: a, j: b })
			}
		}
	}

	const runJobs = (): void => {
		const now = p.millis()
		while (jobs.length > 0 && jobs[0].at <= now) {
			const job = jobs.shift()
			if (job) pilares[job.i][job.j] = pilar(job.i, job.j)
		}
	}

	const randomCam = (): void => {
		cam.roty = p.random(p.TWO_PI)
		cam.rotx = p.random(p.PI * 1.7, p.TWO_PI)
		cam.vely = p.random(-0.005, 0.005)
		cam.time = p.floor(p.random(18, 100))
	}

	const mix = (t: number): [number, number, number] => [
		C1[0] + (C2[0] - C1[0]) * t,
		C1[1] + (C2[1] - C1[1]) * t,
		C1[2] + (C2[2] - C1[2]) * t,
	]

	// One quad with a flat normal and a color for its top and bottom edges
	const face = (
		n: [number, number, number],
		corners: [number, number, number][],
		colors: [number, number, number][],
	): void => {
		p.normal(n[0], n[1], n[2])
		for (let k = 0; k < 4; k++) {
			const c = colors[k]
			p.fill(c[0], c[1], c[2])
			p.vertex(corners[k][0], corners[k][1], corners[k][2])
		}
	}

	const drawPilar = (pl: Pilar): void => {
		const w = CELL / 2
		const h = pl.h / 2
		const d = CELL / 2
		const x = pl.x
		const y = pl.y
		const z = pl.z
		// Side textures shade from C2 at the top to C1 at the bottom
		const top = mix(1)
		const bottom = mix(0)
		const side: [number, number, number][] = [top, top, bottom, bottom]
		face(
			[0, 0, 1],
			[
				[x - w, y - h, z + d],
				[x + w, y - h, z + d],
				[x + w, y + h, z + d],
				[x - w, y + h, z + d],
			],
			side,
		)
		face(
			[0, 0, -1],
			[
				[x + w, y - h, z - d],
				[x - w, y - h, z - d],
				[x - w, y + h, z - d],
				[x + w, y + h, z - d],
			],
			side,
		)
		face(
			[0, 1, 0],
			[
				[x - w, y + h, z + d],
				[x + w, y + h, z + d],
				[x + w, y + h, z - d],
				[x - w, y + h, z - d],
			],
			[bottom, bottom, bottom, bottom],
		)
		face(
			[0, -1, 0],
			[
				[x - w, y - h, z - d],
				[x + w, y - h, z - d],
				[x + w, y - h, z + d],
				[x - w, y - h, z + d],
			],
			[top, top, top, top],
		)
		face(
			[1, 0, 0],
			[
				[x + w, y - h, z + d],
				[x + w, y - h, z - d],
				[x + w, y + h, z - d],
				[x + w, y + h, z + d],
			],
			side,
		)
		face(
			[-1, 0, 0],
			[
				[x - w, y - h, z - d],
				[x - w, y - h, z + d],
				[x - w, y + h, z + d],
				[x - w, y + h, z - d],
			],
			side,
		)
	}

	p.draw = (): void => {
		frame++
		p.background(0)
		if (frame % p.floor(p.random(80, 90)) === 0) {
			const r = p.random(100)
			if (r < 50) remplazar()
			else if (r < 70) reconstruir()
		}
		runJobs()

		// Processing's default camera: 60 degree field of view, eye at (height / 2) / tan(30 degrees)
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.scale(unit)

		cam.rotx += p.cos(((frame % 1000) / 1000) * p.TWO_PI) / -1000
		cam.roty += cam.vely
		cam.time--
		if (cam.time <= 0) randomCam()
		p.translate(0, 0, -100)
		p.rotateX(cam.rotx)
		p.rotateY(cam.roty)
		p.scale(p.map(p.min(frame, ZOOM_FRAMES), 0, ZOOM_FRAMES, 0.23, 0.65))

		p.ambientLight(40, 40, 40)
		p.directionalLight(240, 240, 240, -1, 0, 0)
		p.directionalLight(160, 160, 160, 1, 0, 0)
		p.directionalLight(200, 200, 200, 0, 1, 0)
		p.noStroke()
		p.beginShape(p.QUADS)
		for (const column of pilares) {
			for (const pl of column) drawPilar(pl)
		}
		p.endShape()
	}

	p.mousePressed = (): void => {
		remplazar()
	}

	p.mouseDragged = (): void => {
		const rate = 0.01
		cam.rotx += (p.pmouseY - p.mouseY) * rate
		cam.roty += (p.mouseX - p.pmouseX) * rate
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pilares",
	})
}

new p5(sketch)
