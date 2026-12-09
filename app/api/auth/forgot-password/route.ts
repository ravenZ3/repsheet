import { NextResponse, after } from "next/server"
import { z } from "zod"
import prisma from "@/lib/prisma"
import { limit, clientIp } from "@/lib/rateLimit"
import { reportError } from "@/lib/apiError"
import { emailConfigured, sendEmail } from "@/lib/email"
import { RESET_TOKEN_TTL_MS, newResetToken, normalizeEmail, resetLink } from "@/lib/passwordReset"
import { SUPPORT_EMAIL } from "@/lib/links"

const schema = z.object({ email: z.string().trim().email("Enter a valid email address") })

// The same answer whether or not the address has an account, so this form
// cannot be used to find out who has signed up.
const SENT = { success: true, message: "If an account uses that email, a reset link is on its way." }

export async function POST(req: Request) {
	const ip = await limit(`forgot:${clientIp(req.headers)}`, 5, 15 * 60_000)
	if (!ip.ok) {
		return NextResponse.json(
			{ error: "Too many requests. Try again in a few minutes." },
			{ status: 429, headers: { "Retry-After": String(ip.retryAfterSeconds) } }
		)
	}

	if (process.env.NODE_ENV === "production" && !emailConfigured()) {
		return NextResponse.json(
			{ error: `Password reset by email isn't set up yet. Email ${SUPPORT_EMAIL} and we'll help.` },
			{ status: 503 }
		)
	}

	const parsed = schema.safeParse(await req.json().catch(() => null))
	if (!parsed.success) {
		return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
	}
	const email = parsed.data.email

	// A few emails per address per hour at most, without saying so.
	const perEmail = await limit(`forgot-email:${normalizeEmail(email)}`, 3, 60 * 60_000)
	if (!perEmail.ok) return NextResponse.json(SENT)

	// Only a configured site address goes into the link, never the request's
	// Host header, which a caller controls.
	const origin = process.env.NEXTAUTH_URL || new URL(req.url).origin

	// Look up and send after answering, so the response time does not reveal
	// whether the account exists.
	after(async () => {
		try {
			await sendResetEmail(email, origin)
		} catch (error) {
			reportError("auth/forgot-password", error)
		}
	})
	return NextResponse.json(SENT)
}

async function sendResetEmail(email: string, origin: string) {
	// Emails are stored as typed at signup: try that, then lowercase.
	const select = { id: true, email: true, password: true, accounts: { select: { provider: true } } }
	const user =
		(await prisma.user.findUnique({ where: { email }, select })) ??
		(await prisma.user.findUnique({ where: { email: normalizeEmail(email) }, select }))
	if (!user?.email) return

	if (!user.password) {
		// Signed up with GitHub or Google: there is no password to reset.
		const providers = [...new Set(user.accounts.map((a) => (a.provider === "github" ? "GitHub" : a.provider === "google" ? "Google" : a.provider)))]
		const how = providers.length ? providers.join(" or ") : "GitHub or Google"
		await sendEmail({
			to: user.email,
			subject: "Signing in to Repsheet",
			text: `Someone asked to reset the Repsheet password for this email. This account has no password: it signs in with ${how}.\n\nSign in here: ${origin}/login\n\nIf this wasn't you, you can ignore this email.`,
			html: `<p>Someone asked to reset the Repsheet password for this email. This account has no password: it signs in with <b>${how}</b>.</p><p><a href="${origin}/login">Sign in to Repsheet</a></p><p>If this wasn't you, you can ignore this email.</p>`,
		})
		return
	}

	const { token, tokenHash } = newResetToken()
	// Only the newest link works.
	await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } })
	await prisma.passwordResetToken.create({
		data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
	})
	const link = resetLink(origin, token)
	await sendEmail({
		to: user.email,
		subject: "Reset your Repsheet password",
		text: `Someone asked to reset the password for your Repsheet account.\n\nChoose a new password here (the link works once, for 30 minutes):\n${link}\n\nIf this wasn't you, ignore this email. Your password stays the same.`,
		html: `<p>Someone asked to reset the password for your Repsheet account.</p><p><a href="${link}">Choose a new password</a></p><p>The link works once, for 30 minutes. If this wasn't you, ignore this email. Your password stays the same.</p>`,
	})
}
