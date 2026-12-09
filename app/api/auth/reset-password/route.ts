import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { z } from "zod"
import prisma from "@/lib/prisma"
import { limit, clientIp } from "@/lib/rateLimit"
import { reportError } from "@/lib/apiError"
import { MIN_PASSWORD_LENGTH, hashResetToken } from "@/lib/passwordReset"

const schema = z.object({
	token: z.string().min(20, "This reset link is incomplete. Open it from the email again."),
	password: z
		.string()
		.min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
		.max(200, "Password is too long"),
})

const INVALID = "This reset link has expired or was already used. Ask for a new one."

export async function POST(req: Request) {
	const limited = await limit(`reset:${clientIp(req.headers)}`, 10, 15 * 60_000)
	if (!limited.ok) {
		return NextResponse.json(
			{ error: "Too many attempts. Try again in a few minutes." },
			{ status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } }
		)
	}

	const parsed = schema.safeParse(await req.json().catch(() => null))
	if (!parsed.success) {
		return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
	}
	const { token, password } = parsed.data

	try {
		const record = await prisma.passwordResetToken.findUnique({
			where: { tokenHash: hashResetToken(token) },
			select: { id: true, userId: true, expiresAt: true, user: { select: { email: true } } },
		})
		if (!record || record.expiresAt.getTime() < Date.now()) {
			if (record) await prisma.passwordResetToken.delete({ where: { id: record.id } }).catch(() => {})
			return NextResponse.json({ error: INVALID }, { status: 400 })
		}

		const hashed = await bcrypt.hash(password, 10)
		// Claim the link first: if two requests race, only one deletes the row
		// and only that one changes the password.
		const claimed = await prisma.passwordResetToken.deleteMany({ where: { id: record.id } })
		if (claimed.count === 0) return NextResponse.json({ error: INVALID }, { status: 400 })
		await prisma.user.update({ where: { id: record.userId }, data: { password: hashed } })
		await prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } })

		// The page signs straight in with the new password.
		return NextResponse.json({ success: true, email: record.user.email })
	} catch (error) {
		reportError("auth/reset-password", error)
		return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 })
	}
}
