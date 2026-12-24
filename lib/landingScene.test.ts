import { describe, expect, it } from "vitest"
import { drawNight, inside } from "./nightScene"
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
		const night = drawNight({ w: 600, h: 310, horizon: 230, clear, moon: { x: 540, y: 50, r: 34 }, gate: { x: 60 }, woods: 120, lanterns: [{ x: 560, y: 225 }] })
		const drawn = Array.from(night, (c, i) => ({ c, x: i % 600, y: Math.floor(i / 600) })).filter((p) => p.c)
		expect(drawn.length).toBeGreaterThan(5000)
		expect(drawn.some((p) => inside(clear, p.x, p.y))).toBe(false)
	})
})
