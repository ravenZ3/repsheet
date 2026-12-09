import { describe, expect, it } from "vitest"
import { hashResetToken, newResetToken, normalizeEmail, resetLink } from "./passwordReset"

describe("password reset tokens", () => {
	it("stores a hash, not the token", () => {
		const { token, tokenHash } = newResetToken()
		expect(tokenHash).not.toBe(token)
		expect(tokenHash).toBe(hashResetToken(token))
		expect(tokenHash).toMatch(/^[0-9a-f]{64}$/)
	})

	it("makes a different token every time", () => {
		const tokens = new Set(Array.from({ length: 50 }, () => newResetToken().token))
		expect(tokens.size).toBe(50)
	})

	it("is long enough to be unguessable and safe in a URL", () => {
		const { token } = newResetToken()
		expect(token.length).toBeGreaterThanOrEqual(43)
		expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
	})

	it("builds the link on the given site", () => {
		expect(resetLink("https://repsheet.vercel.app/", "abc")).toBe("https://repsheet.vercel.app/reset-password?token=abc")
	})

	it("compares emails without case or spaces", () => {
		expect(normalizeEmail("  Me@Example.COM ")).toBe("me@example.com")
	})
})
