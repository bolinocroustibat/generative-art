import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const BORDE_EXTERNO = 20
const BORDE_INTERNO = 3
const CANTIDAD_H = 20
const TAMANO_MATRIZ = 30
const PASADAS_DIVISION = 2
const CELL = TAMANO_MATRIZ + BORDE_INTERNO
// Processing sketch was 565 x 697: 16 x 20 cells of 30 px, 3 px apart, inside a 20 px border
const BASE_H = BORDE_EXTERNO * 2 + CANTIDAD_H * CELL - BORDE_INTERNO

type Zona = { x: number; y: number; w: number; h: number; eliminar: boolean }

// A grid of cells split twice into a few large zones, each filled with stripes of two
// palette colors across its shorter side. The grid takes as many columns as the canvas
// width holds.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Processing's random(low, high) returns low, without drawing, when low >= high
	const prand = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const rect1 = (
		x: number,
		y: number,
		w: number,
		h: number,
		cant: number,
		c1: string,
		c2: string,
	): void => {
		p.noStroke()
		if (w > h) {
			const tam = h / cant
			for (let i = 0; i < cant; i++) {
				p.fill(i % 2 === 0 ? c1 : c2)
				p.rect(x, y + tam * i, w, tam)
			}
		} else {
			const tam = w / cant
			for (let i = 0; i < cant; i++) {
				p.fill(i % 2 === 0 ? c1 : c2)
				p.rect(x + tam * i, y, tam, h)
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / BASE_H
		const width = p.width / unit
		const cantidadW = p.max(
			1,
			p.floor((width - BORDE_EXTERNO * 2 + BORDE_INTERNO) / CELL),
		)
		// Center the grid horizontally
		const ox = (width - (cantidadW * CELL - BORDE_INTERNO)) / 2
		const oy = BORDE_EXTERNO
		p.background(rcol())
		p.push()
		p.scale(unit)

		const zonas: Zona[] = [
			{ x: 0, y: 0, w: cantidadW, h: CANTIDAD_H, eliminar: false },
		]
		p.stroke(0)
		p.strokeWeight(1)
		p.fill(255)
		for (let j = 0; j < CANTIDAD_H; j++) {
			for (let i = 0; i < cantidadW; i++) {
				p.rect(ox + CELL * i, oy + CELL * j, TAMANO_MATRIZ, TAMANO_MATRIZ)
			}
		}

		const dividir = (z: Zona): boolean => {
			if (z.w < 2 && z.h < 2) return false
			let horizontal = false
			let vertical = false
			if (z.w < 2) horizontal = true
			if (z.h < 2) vertical = true
			if (!vertical && !horizontal) {
				if (p.random(1) < 0.5) horizontal = true
				else vertical = true
			}
			if (horizontal) {
				const c = p.floor(p.random(1, z.h))
				zonas.push({ x: z.x, y: z.y, w: z.w, h: c, eliminar: false })
				zonas.push({ x: z.x, y: z.y + c, w: z.w, h: z.h - c, eliminar: false })
			} else {
				const c = p.floor(p.random(1, z.w))
				zonas.push({ x: z.x, y: z.y, w: c, h: z.h, eliminar: false })
				zonas.push({ x: z.x + c, y: z.y, w: z.w - c, h: z.h, eliminar: false })
			}
			z.eliminar = true
			return true
		}

		// Kept as in the original: removing while iterating skips the next zone
		for (let j = 0; j < PASADAS_DIVISION; j++) {
			for (let i = 0; i < zonas.length; i++) {
				const aux = zonas[i]
				if (p.random(1) < 1 - (1 / PASADAS_DIVISION) * i) {
					dividir(aux)
					if (aux.eliminar) zonas.splice(i, 1)
				}
			}
		}

		p.noStroke()
		for (const aux of zonas) {
			const xx = ox + CELL * aux.x
			const yy = oy + CELL * aux.y
			const ww = CELL * aux.w - BORDE_INTERNO
			const hh = CELL * aux.h - BORDE_INTERNO
			p.fill(rcol())
			p.rect(xx, yy, ww, hh)
			const cant = p.floor(prand(p.floor(aux.h / 2), p.floor(aux.h / 6)))
			rect1(xx, yy, ww, hh, cant, rcol(), rcol())
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "zonas",
	})
}

new p5(sketch)
