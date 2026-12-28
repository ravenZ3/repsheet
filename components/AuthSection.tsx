"use client"

import Link from "next/link"
import { signIn, signOut } from "next-auth/react"
import { Github, Chrome } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

const BTN = "h-11 px-6 text-[15px]"

interface AuthSectionProps {
	authenticated: boolean
	email?: string | null
}

export function AuthSection({ authenticated, email }: AuthSectionProps) {
	if (authenticated) {
		return (
			<Card className="glass-panel border-white/10 bg-transparent py-5">
				<CardContent className="flex flex-col items-center gap-2">
					<CardTitle className="text-2xl font-normal [font-family:var(--font-pixel)]">Welcome back</CardTitle>
					<CardDescription>{email ? `${email} · ` : ""}Pick up where you left off</CardDescription>
					<button type="button" onClick={() => signOut()} className={`pill-btn-dim mt-2 ${BTN}`}>Sign out</button>
				</CardContent>
			</Card>
		)
	}

	return (
		<Card className="glass-panel border-white/10 bg-transparent">
			<CardHeader>
				<CardTitle className="text-2xl font-normal [font-family:var(--font-pixel)]">Get Started</CardTitle>
				<CardDescription>Sign in to start tracking your coding journey</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="flex flex-wrap justify-center gap-4">
					<button type="button" onClick={() => signIn("github", { callbackUrl: "/dashboard" })} className={`pill-btn ${BTN}`}>
						<Github className="w-5 h-5" />
						<span>Sign in with GitHub</span>
					</button>
					<button type="button" onClick={() => signIn("google", { callbackUrl: "/dashboard" })} className={`pill-btn-dim ${BTN}`}>
						<Chrome className="w-5 h-5" />
						<span>Sign in with Google</span>
					</button>
				</div>
				<p className="mt-4 text-center text-[13px] text-gray-400">
					or{" "}
					<Link href="/login?callbackUrl=/dashboard" className="text-[#8fc3d6] underline underline-offset-4 hover:text-white">
						use your email
					</Link>
				</p>
			</CardContent>
		</Card>
	)
}
