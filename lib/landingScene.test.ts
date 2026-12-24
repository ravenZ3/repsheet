import { describe, expect, it } from "vitest"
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
})
