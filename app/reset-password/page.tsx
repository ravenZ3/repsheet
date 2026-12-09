"use client"

import { Suspense, useState, FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { signIn } from "next-auth/react"
import { Lock, Eye, EyeOff, Loader2, ArrowRight } from "lucide-react"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import AuthFrame from "@/components/AuthFrame"

const MIN = 8

function ResetForm() {
	const router = useRouter()
	const token = useSearchParams().get("token")
	const [password, setPassword] = useState("")
	const [confirm, setConfirm] = useState("")
	const [show, setShow] = useState(false)
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState<string | null>(null)

	if (!token) {
		return (
			<AuthFrame title="Link incomplete" description="Open the link from the email again">
				<p className="text-sm text-muted-foreground [font-family:var(--font-merriweather)]">
					This page needs the full link from your reset email. If it has expired, ask for a new one.
				</p>
				<Button asChild className="w-full">
					<Link href="/forgot-password">Get a new link</Link>
				</Button>
			</AuthFrame>
		)
	}

	const submit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault()
		setError(null)
		if (password.length < MIN) return setError(`Password must be at least ${MIN} characters`)
		if (password !== confirm) return setError("The two passwords don't match")
		setLoading(true)
		try {
			const res = await fetch("/api/auth/reset-password", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ token, password }),
			})
			const body = await res.json().catch(() => null)
			if (!res.ok) throw new Error(body?.error || "Something went wrong. Try again.")
			// Sign straight in with the new password.
			const result = await signIn("credentials", { redirect: false, email: body.email, password })
			if (result?.error) {
				toast.success("Password changed. Log in with your new password.")
				router.replace("/login")
				return
			}
			toast.success("Password changed")
			router.replace("/dashboard")
			router.refresh()
		} catch (err) {
			setError(err instanceof Error ? err.message : "Something went wrong. Try again.")
			setLoading(false)
		}
	}

	const expired = error?.includes("expired")

	return (
		<AuthFrame title="Choose a new password" description={`At least ${MIN} characters`}>
			<form className="space-y-3" onSubmit={submit}>
				<div className="relative flex items-center">
					<Lock className="absolute left-3 w-4 h-4 text-muted-foreground" />
					<Input
						id="password"
						name="password"
						type={show ? "text" : "password"}
						required
						autoFocus
						autoComplete="new-password"
						className="pl-10 pr-10 h-10"
						placeholder="New password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
					/>
					<button
						type="button"
						onClick={() => setShow(!show)}
						className="absolute right-3 text-muted-foreground hover:text-foreground"
						aria-label={show ? "Hide password" : "Show password"}
					>
						{show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
					</button>
				</div>
				<div className="relative flex items-center">
					<Lock className="absolute left-3 w-4 h-4 text-muted-foreground" />
					<Input
						id="confirm"
						name="confirm"
						type={show ? "text" : "password"}
						required
						autoComplete="new-password"
						className="pl-10 h-10"
						placeholder="Type it again"
						value={confirm}
						onChange={(e) => setConfirm(e.target.value)}
					/>
				</div>
				{error && (
					<p role="alert" className="text-sm text-red-400">
						{error}{" "}
						{expired && (
							<Link href="/forgot-password" className="text-foreground underline underline-offset-4">
								Get a new link
							</Link>
						)}
					</p>
				)}
				<Button type="submit" disabled={loading} className="w-full" aria-busy={loading}>
					{loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <>Save and log in <ArrowRight className="w-4 h-4" /></>}
				</Button>
			</form>
		</AuthFrame>
	)
}

export default function ResetPasswordPage() {
	return (
		<Suspense>
			<ResetForm />
		</Suspense>
	)
}
