import { bayer, hash } from "./dither"

// The undergrowth along the dashboard: ferns, grass, broad leaves and a few
// wildflowers and mushrooms, drawn pixel by pixel and lit from the upper right.

// bright meadow greens, from deep shade to full sun; the ferns are a little cooler
const LEAF = [0x116b4e, 0x1a7a3e, 0x289447, 0x42b03e, 0x68ce3b, 0xa8ea55]
const FERN = [0x0f5148, 0x116b4e, 0x1c8350, 0x2f9c47, 0x4fbf4c, 0x94e349]
const BLOOMS = [
	{ petal: 0xf4f1e4, shade: 0xb9bccb, heart: 0xf0b83c }, // daisy
	{ petal: 0xf6cf55, shade: 0xc78a2c, heart: 0x8a4a1f }, // buttercup
	{ petal: 0x9db4f5, shade: 0x5f6fc4, heart: 0xf4e9a8 }, // aster
]

export const FOLIAGE_ROWS = 34

// Returns 0xAARRGGBB, `w` by FOLIAGE_ROWS, standing on the bottom row.
export function drawFoliage(w: number): Uint32Array {
	const px = new Uint32Array(w * FOLIAGE_ROWS)
	const floor = FOLIAGE_ROWS - 1
	const put = (x: number, y: number, c: number) => {
		x = Math.round(x)
		y = Math.round(y)
		if (x >= 0 && x < w && y >= 0 && y <= floor) px[y * w + x] = (0xff000000 | c) >>> 0
	}
	const tone = (ramp: number[], v: number, x: number, y: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * (ramp.length - 1) + bayer(Math.round(x), Math.round(y)) * 0.9)))]

	// grass: blades that lean outward and thin to a point
	const grass = (cx: number, tall: number, seed: number, dim = 0) => {
		const blades = 5 + Math.floor(hash(seed, 1) * 4)
		for (let b = 0; b < blades; b++) {
			const lean = (b / (blades - 1) - 0.5) * 2 + (hash(seed, b + 2) - 0.5) * 0.5
			const long = tall * (0.6 + 0.4 * hash(seed, b + 20)) * (1 - Math.abs(lean) * 0.25)
			for (let j = 0; j <= long; j++) {
				const t = j / long, x = cx + lean * (1.2 + t * t * tall * 0.36)
				put(x, floor - j, tone(LEAF, 0.16 + t * 0.55 + lean * 0.14 - dim, x, j))
				if (t < 0.45) put(x + 1, floor - j, tone(LEAF, 0.3 + t * 0.5 - dim, x + 1, j))
			}
		}
	}
	// sword fern: arching fronds, each with a row of leaflets on both sides
	const fern = (cx: number, size: number, seed: number) => {
		for (const f of [-3, 3, -2, 2, -1, 1, 0]) { // outer fronds first, the middle one in front
			const lean = (f || (hash(seed, 8) - 0.5) * 1.6) / 3 + (hash(seed, f + 9) - 0.5) * 0.2, long = size * (0.85 + hash(seed, f + 30) * 0.3)
			const steps = Math.ceil(long * 1.3)
			for (let i = 0; i <= steps; i++) {
				const t = i / steps
				const x = cx + lean * long * (0.25 * t + 0.75 * t * t) * 0.95
				const y = floor - long * (t - Math.abs(lean) * 0.62 * t * t * t)
				const v = 0.3 + t * 0.3 + lean * 0.16
				put(x, y, tone(FERN, v + 0.18, x, y))
				if (i % 2 || t < 0.12) continue
				const leaflet = Math.max(1, Math.round((1 - t) * size * 0.2 + 0.6))
				for (let k = 1; k <= leaflet; k++) { // leaflets stand across the frond, so steep ones spread sideways
					const flat = Math.abs(lean) * t
					put(x + k * (1 - flat * 0.6), y + k * (0.25 - flat * 0.9), tone(FERN, v + 0.14 - k * 0.03, x + k, y))
					put(x - k * (1 - flat * 0.6), y + k * (0.25 + flat * 0.9), tone(FERN, v - 0.14, x - k, y))
				}
			}
		}
	}
	// broad leaves on short stalks, with a pale midrib
	const broad = (cx: number, size: number, seed: number) => {
		for (const l of [-2, 2, -1, 1, 0]) {
			const angle = l * 0.52 + (hash(seed, l + 5) - 0.5) * 0.3, reach = size * (1 - Math.abs(l) * 0.1)
			const long = reach * 0.62, wide = reach * 0.24, sin = Math.sin(angle), cos = Math.cos(angle)
			for (let j = 0; j < reach * 0.45; j++) put(cx + sin * j, floor - cos * j, LEAF[1])
			for (let y = -long; y <= long; y++) for (let x = -long; x <= long; x++) {
				const along = (x * sin + y * cos) / (long * 0.55), across = (x * cos - y * sin) / wide
				const edge = across * across / Math.max(0.05, 1 - along * 0.35) + along * along
				if (edge > 1) continue
				const X = cx + sin * reach * 0.66 + x, Y = floor - cos * reach * 0.66 - y
				const rib = Math.abs(across) < 0.6 / wide
				put(X, Y, tone(LEAF, rib ? 0.78 : 0.34 + across * 0.2 + along * 0.14 + (l === 0 ? 0.1 : 0) - (edge > 0.8 ? 0.12 : 0), X, Y))
			}
		}
	}
	const flower = (cx: number, tall: number, seed: number) => {
		const bloom = BLOOMS[Math.floor(hash(seed, 3) * BLOOMS.length)]
		for (let s = 0; s < 3; s++) {
			const bend = (s - 1) * 0.3 + (hash(seed, s + 6) - 0.5) * 0.3, long = tall * (0.7 + 0.3 * hash(seed, s + 12))
			let x = cx, y = floor
			for (let j = 0; j < long; j++) { x = cx + (s - 1) * 2 + bend * j * (j / long); y = floor - j; put(x, y, tone(LEAF, 0.3 + j / long * 0.3, x, y)) }
			x = Math.round(x)
			for (const [dx, dy] of [[0, -2], [1, -2], [2, -1], [2, 0], [-1, -2], [1, 1]]) put(x + dx, y + dy, bloom.petal)
			for (const [dx, dy] of [[-2, 0], [-2, -1], [-1, 1], [0, 1]]) put(x + dx, y + dy, bloom.shade)
			for (const [dx, dy] of [[-1, 0], [1, 0], [1, -1], [-1, -1]]) put(x + dx, y + dy, bloom.petal)
			put(x, y, bloom.heart)
			put(x, y - 1, bloom.heart)
		}
	}
	const mushroom = (cx: number, tall: number) => {
		for (let j = 0; j < tall; j++) { put(cx, floor - j, 0xa99a86); put(cx + 1, floor - j, 0xe6d9bf) }
		const cap = ["..rrRR..", ".rrRwRR.", "rwrrRRRR"]
		cap.forEach((row, j) => [...row].forEach((c, i) => { if (c !== ".") put(cx - 3 + i, floor - tall - 2 + j, c === "w" ? 0xf6e7d2 : c === "R" ? 0xd9573f : 0x8f2f33) }))
	}

	// back to front, each layer at its own spacing so the row never repeats
	const scatter = (gap: number, seed: number, draw: (x: number, id: number) => void) => {
		for (let x = gap * hash(seed, 0), n = 0; x < w; x += gap * (0.6 + 0.8 * hash(seed, ++n))) draw(Math.round(x), seed * 1000 + n)
	}
	scatter(9, 1, (x, id) => grass(x, 9 + hash(id, 50) * 8, id, 0.2))
	scatter(46, 2, (x, id) => broad(x, 17 + hash(id, 51) * 6, id))
	scatter(38, 3, (x, id) => fern(x, 17 + hash(id, 52) * 7, id))
	scatter(58, 4, (x, id) => flower(x, 14 + hash(id, 53) * 7, id))
	scatter(17, 5, (x, id) => grass(x, 7 + hash(id, 54) * 6, id))
	scatter(120, 6, (x, id) => { mushroom(x, 4); if (hash(id, 55) > 0.4) mushroom(x + 7, 2) })
	scatter(5, 7, (x, id) => grass(x, 3 + hash(id, 56) * 3, id, 0.05)) // moss and short grass at their feet
	return px
}
