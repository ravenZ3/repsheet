import { createHash, randomBytes } from "crypto"

/** How long a reset link works. */
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000

export const MIN_PASSWORD_LENGTH = 8

/** A new random token for the link, and the hash that is stored for it. */
export function newResetToken(): { token: string; tokenHash: string } {
	const token = randomBytes(32).toString("base64url")
	return { token, tokenHash: hashResetToken(token) }
}

export function hashResetToken(token: string): string {
	return createHash("sha256").update(token).digest("hex")
}

/** Emails are stored as typed at signup; compare case-insensitively. */
export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase()
}

export function resetLink(origin: string, token: string): string {
	return `${origin.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`
}
