import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

type Person = {
	size: number
	position: p5.Vector
	newPosition: p5.Vector
	pants: string
	shirt: string
	skin: string
	hh: number
	widthBody: number
	heightBody: number
	headWidth: number
	headHeight: number
	handsSize: number
	angle: number
	handsVel: number
}

// The original walks the people around in draw(), so the port animates too
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let persons: Person[] = []
	let backColor = "#000000"
	let gridCount = 0
	let gridSize = 0
	let time = 0
	// The original was 720 x 720
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const same = (a: string, b: string): boolean =>
		a.toLowerCase() === b.toLowerCase()

	// Draws a new color until it is allowed (gives up on small palettes)
	const pickColor = (forbidden: string[]): string => {
		let c = rcol()
		for (
			let tries = 0;
			tries < 100 && forbidden.some((f) => same(f, c));
			tries++
		) {
			c = rcol()
		}
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.width / 720

		backColor = pickColor(["#2b00be"])

		gridCount = p.floor(p.random(40, 60) * 0.5)
		gridSize = p.width / gridCount

		const countPersons = p.floor(gridCount * 1.6 * (p.height / p.width))

		persons = []
		for (let i = 0; i < countPersons; i++) {
			const person = createPerson()
			const add = persons.every(
				(other) => person.position.dist(other.position) >= 5 * unit,
			)
			if (add) persons.push(person)
		}

		// The original marks every person with a dot that draw() paints over
		for (let i = 0; i < persons.length; i++) rcol()
	}

	const createPerson = (): Person => {
		let x = p.random(-p.width * 0.1, p.width * 1.1)
		let y = p.random(-p.height * 0.1, p.height * 1.1)
		let size = gridSize * 0.8
		if (p.random(1) < 0.1) size *= p.random(0.5, 2.4)

		const hh = p.random(0.2, 1)
		const widthBody = size * p.random(1, 1.3)
		const heightBody = size * 5.2 * hh

		x -= x % gridSize
		y -= y % gridSize

		const pants = pickColor([backColor])
		const shirt = pickColor([backColor])
		const skin = pickColor([backColor, shirt])

		p.random(0.04, 0.1)
		p.random(1)
		const handsVel = p.random(-0.8, 0.8)

		return {
			size,
			position: p.createVector(x, y),
			newPosition: p.createVector(x, y),
			pants,
			shirt,
			skin,
			hh,
			widthBody,
			heightBody,
			headWidth: size * 0.12,
			headHeight: size * 0.12,
			handsSize: size * 0.06,
			angle: 0,
			handsVel,
		}
	}

	p.draw = (): void => {
		if (persons.length === 0) return
		time = p.millis() * 0.001
		p.background(backColor)

		p.strokeWeight(unit)
		p.stroke(255, 12)
		const rows = p.ceil(p.height / gridSize)
		for (let i = 0; i <= gridCount; i++) {
			p.line(i * gridSize, 0, i * gridSize, p.height)
		}
		for (let i = 0; i <= rows; i++) {
			p.line(p.width, i * gridSize, 0, i * gridSize)
		}

		persons.sort((a, b) => Math.trunc(a.position.y - b.position.y))

		for (const person of persons) {
			update(person)
			show(person)
		}
	}

	const update = (person: Person): void => {
		person.angle = time * person.handsVel * 10

		if (person.position.dist(person.newPosition) < unit && p.random(1) < 0.03) {
			const nx = p.random(-p.width * 0.1, p.width * 1.1)
			const ny = p.random(-p.height * 0.1, p.height * 1.1)
			person.newPosition = p.createVector(nx, ny)
		} else {
			const mov = person.newPosition.copy().sub(person.position)
			const mag = p.constrain(mov.mag(), 0, 0.3 * unit)
			mov.setMag(mag)
			person.position.add(mov)
		}
	}

	const curve = (a: Point, b: Point, c: Point, d: Point): void => {
		// Catmull-Rom from b to c, as Processing's curve()
		ctx.beginPath()
		ctx.moveTo(b.x, b.y)
		ctx.bezierCurveTo(
			b.x + (c.x - a.x) / 6,
			b.y + (c.y - a.y) / 6,
			c.x - (d.x - b.x) / 6,
			c.y - (d.y - b.y) / 6,
			c.x,
			c.y,
		)
		ctx.stroke()
	}

	const show = (person: Person): void => {
		const { size, hh, widthBody, heightBody, angle } = person

		const dy = p.cos(time * 10) * hh * 5 * unit

		const hip = { x: 0, y: -size * 3 * hh + dy }
		const body = { x: 0, y: hip.y - heightBody * 0.45 }
		const head = { x: 0, y: -size * 8.2 * hh + dy }

		const foot1 = { x: size * p.cos(angle) * 0.3, y: size * p.sin(angle) * 0.1 }
		const foot2 = {
			x: size * p.cos(angle + p.PI) * 0.3,
			y: size * p.sin(angle + p.PI) * 0.1,
		}
		const pelvis1 = { x: size * p.cos(angle) * 0.35, y: hip.y }
		const pelvis2 = { x: size * p.cos(angle + p.PI) * 0.35, y: hip.y }

		const shoulder1 = {
			x: widthBody * p.cos(angle) * 0.4,
			y: -size * (7.8 * hh + p.sin(angle) * 0.1) + dy,
		}
		const shoulder2 = {
			x: widthBody * p.cos(angle + p.PI) * 0.4,
			y: -size * (7.8 * hh + p.sin(angle + p.PI) * 0.1) + dy,
		}
		const hand1 = {
			x: size * 2.2 * p.cos(angle),
			y: -size * (7.8 * hh + p.sin(angle)) + dy,
		}
		const hand2 = {
			x: size * 2.2 * p.cos(angle + p.PI),
			y: -size * (7.8 * hh + p.sin(angle + p.PI)) + dy,
		}
		const handDis1 =
			size * 5.2 * hh - p.dist(hand1.x, hand1.y, shoulder1.x, shoulder1.y)

		p.push()
		p.translate(person.position.x, person.position.y)

		p.noStroke()
		p.fill(0, 8)
		p.ellipse(0, 0, size, size * 0.3)
		p.ellipse(0, 0, size * 1.8, size * 0.3 * 1.8)

		p.strokeWeight(1.2 * unit)
		p.stroke(person.pants)
		p.line(foot1.x, foot1.y, pelvis1.x, pelvis1.y)
		p.line(foot2.x, foot2.y, pelvis2.x, pelvis2.y)
		p.noStroke()
		p.fill(person.pants)

		const ampWidth = 0.9 + p.cos(angle * 2) * 0.1
		p.ellipse(hip.x, hip.y, size * 0.8 * ampWidth, size * 0.8)

		p.fill(person.shirt)
		p.rectMode(p.CENTER)
		p.rect(
			body.x,
			body.y,
			widthBody * ampWidth,
			heightBody,
			size * 0.4,
			size * 0.4,
			size * 0.9,
			size * 0.9,
		)

		p.fill(person.skin)
		p.ellipse(head.x, head.y, person.headWidth, person.headHeight)

		p.strokeWeight(unit)
		p.noFill()
		p.stroke(person.shirt)
		// The original uses handDis1 for the last control point of both arms
		curve({ x: hand1.x, y: hand1.y + handDis1 }, hand1, shoulder1, {
			x: shoulder1.x,
			y: shoulder1.y + handDis1,
		})
		const handDis2 =
			size * 5.2 * hh - p.dist(hand2.x, hand2.y, shoulder2.x, shoulder2.y)
		curve({ x: hand2.x, y: hand2.y + handDis2 }, hand2, shoulder2, {
			x: shoulder2.x,
			y: shoulder2.y + handDis1,
		})
		p.noStroke()
		p.fill(person.skin)
		p.ellipse(hand1.x, hand1.y, person.handsSize, person.handsSize)
		p.ellipse(hand2.x, hand2.y, person.handsSize, person.handsSize)

		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "persons06",
	})
}

new p5(sketch)
