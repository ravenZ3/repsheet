import { describe, expect, it } from "vitest"
import { windAt } from "./wind"

describe("wind", () => {
	it("keeps the wind blowing left, with both calm spells and gusts", () => {
		const winds = Array.from({ length: 6000 }, (_, i) => windAt(800, i / 10))
		expect(Math.max(...winds)).toBeLessThan(0.1)
		expect(Math.min(...winds)).toBeGreaterThan(-3)
		expect(winds.some((w) => w > -0.3)).toBe(true)
		expect(winds.some((w) => w < -0.95)).toBe(true)
	})
})
