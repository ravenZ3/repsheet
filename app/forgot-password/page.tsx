"use client"

import { useState, FormEvent } from "react"
import Link from "next/link"
import { Mail, Loader2, ArrowRight } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import AuthFrame from "@/components/AuthFrame"

export default function ForgotPasswordPage() {
	const [email, setEmail] = useState("")
	const [loading, setLoading] = useState(false)
	const [sent, setSent] = useState<string | null>(null)
	const [error, setError] = useState<string | null>(null)

	const submit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault()
		setLoading(true)
		setError(null)
		try {
			const res = await fetch("/api/auth/forgot-password", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email }),
			})
			const body = await res.json().catch(() => null)
			if (!res.ok) throw new Error(body?.error || "Something went wrong. Try again.")
			setSent(email)
		} catch (err) {
			setError(err instanceof Error ? err.message : "Something went wrong. Try again.")
		} finally {
			setLoading(false)
		}
	}

	if (sent) {
		return (
			<AuthFrame title="Check your email" description="The link works once, for 30 minutes">
				<p className="text-sm leading-relaxed text-muted-foreground [font-family:var(--font-merriweather)]">
					If an account uses <span className="text-foreground">{sent}</span>, we&apos;ve sent it a link to choose a new
					password. It can take a minute; check spam too.
				</p>
				<div className="flex items-center justify-between text-sm">
					<button type="button" onClick={() => setSent(null)} className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
						Use a different email
					</button>
					<Link href="/login" className="underline underline-offset-4 hover:text-muted-foreground">
						Back to login
					</Link>
				</div>
			</AuthFrame>
		)
	}

	return (
		<AuthFrame title="Forgot your password?" description="We'll email you a link to choose a new one">
			<form className="space-y-3" onSubmit={submit}>
				<div className="relative flex items-center">
					<Mail className="absolute left-3 w-4 h-4 text-muted-foreground" />
					<Input
						id="email"
						name="email"
						type="email"
						required
						autoFocus
						autoComplete="email"
						className="pl-10 h-10"
						placeholder="Email Address"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
					/>
				</div>
				{error && (
					<p role="alert" className="text-sm text-red-400">
						{error}
					</p>
				)}
				<Button type="submit" disabled={loading} className="w-full" aria-busy={loading}>
					{loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <>Send reset link <ArrowRight className="w-4 h-4" /></>}
				</Button>
			</form>
			<p className="text-center text-sm text-muted-foreground">
				Remembered it?{" "}
				<Link href="/login" className="text-foreground underline underline-offset-4">
					Back to login
				</Link>
			</p>
		</AuthFrame>
	)
}
