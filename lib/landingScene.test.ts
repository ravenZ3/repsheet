import { describe, expect, it } from "vitest"
import { aurora, drawMirror, drawNight, inside, ripple, WATER_ROWS, waterline } from "./nightScene"
import { drawTree, TREE_SIZE } from "./sakuraTree"
import { windAt } from "./wind"

describe("landing page scene", () => {
	it("keeps the wind blowing left, with both calm spells and gusts", () => {
		const winds = Array.from({ length: 6000 }, (_, i) => windAt(800, i / 10))
		expect(Math.max(...winds)).toBeLessThan(0.1)
		expect(Math.min(...winds)).toBeGreaterThan(-3)
		expect(winds.some((w) => w > -0.3)).toBe(true)
		expect(winds.some((w) => w < -0.95)).toBe(true) // strong enough to lift resting petals
	})

	it("draws the same tree every time, with room at the sides to sway", () => {
		const tree = drawTree()
		expect(drawTree()).toEqual(tree)
		for (let y = 0; y < TREE_SIZE; y++) {
			expect(tree[y * TREE_SIZE]).toBe(0)
			expect(tree[y * TREE_SIZE + TREE_SIZE - 1]).toBe(0)
		}
	})

	it("leaves the sky behind the heading empty", () => {
		const clear = { x: 200, y: 40, w: 200, h: 50 }
		const night = drawNight({ w: 600, h: 310, horizon: 230, clear, moon: { x: 540, y: 50, r: 34 }, gate: { x: 60 }, woods: 120, bank: null, lanterns: [{ x: 560, y: 225 }] })
		const drawn = Array.from(night, (c, i) => ({ c, x: i % 600, y: Math.floor(i / 600) })).filter((p) => p.c)
		expect(drawn.length).toBeGreaterThan(5000)
		expect(drawn.some((p) => inside(clear, p.x, p.y))).toBe(false)
	})

	it("mirrors the moon in the lake and keeps the water moving", () => {
		const scene = { w: 600, h: 400, horizon: 230, clear: { x: 0, y: 0, w: 0, h: 0 }, moon: { x: 300, y: 60, r: 34 }, gate: null, woods: 0, bank: null, lanterns: [] }
		const mirror = drawMirror(scene, drawNight(scene), { px: new Uint32Array(1), size: 1, x: 0, y: 0, scale: 1 })
		const red = (x: number, row: number) => (mirror[row * 600 + x] >> 16) & 255
		expect(red(300, 92)).toBeGreaterThan(red(100, 92) + 30)
		const [a, b] = [1, 2].map((t) => { const out = new Uint32Array(600 * WATER_ROWS); ripple(scene, mirror, new Uint32Array(600 * 230), t, out); return out })
		expect(a.some((c, i) => c !== b[i])).toBe(true)
	})

	it("hangs moving northern lights in the sky, away from the moon", () => {
		const scene = { w: 800, h: 400, horizon: 230, clear: { x: 288, y: 60, w: 224, h: 50 }, moon: { x: 700, y: 60, r: 34 }, gate: null, woods: 0, bank: null, lanterns: [] }
		const [a, b] = [0, 20].map((t) => { const out = new Uint32Array(800 * 230); aurora(scene, t, out); return out })
		expect(a.filter(Boolean).length).toBeGreaterThan(8000)
		expect(a.some((c, i) => c !== b[i])).toBe(true)
		expect(a.some((c, i) => c && i % 800 > 640)).toBe(false)
	})

	it("grounds the tree: the bank reaches the water and the edge of the page", () => {
		const scene = { w: 800, h: 400, horizon: 230, clear: { x: 0, y: 0, w: 0, h: 0 }, moon: { x: 700, y: 60, r: 34 }, gate: null, woods: 0, bank: { x: 560, w: 172 }, lanterns: [] }
		const night = drawNight(scene), row = (waterline(scene) - 1) * 800
		for (let x = 560; x < 800; x++) expect(night[row + x], `column ${x}`).not.toBe(0)
	})
})
