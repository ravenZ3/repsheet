"use client"

import Link from "next/link"
import { signIn, signOut } from "next-auth/react"
import { Github, Chrome } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

interface AuthSectionProps {
	authenticated: boolean
	email?: string | null
}

export function AuthSection({ authenticated, email }: AuthSectionProps) {
	if (authenticated) {
		return (
			<Card className="py-4">
				<CardContent className="flex flex-col items-center gap-2">
					<CardTitle>Welcome back</CardTitle>
					<CardDescription>{email ? `${email} · ` : ""}Pick up where you left off</CardDescription>
					<Button onClick={() => signOut()} className="mt-1">Sign Out</Button>
				</CardContent>
			</Card>
		)
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>Get Started</CardTitle>
				<CardDescription>Sign in to start tracking your coding journey</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="flex justify-center gap-4">
					<Button onClick={() => signIn("github", { callbackUrl: "/dashboard" })} className="flex items-center gap-2">
						<Github className="w-5 h-5" />
						<span className="text-sm font-medium">
							Sign in with GitHub
						</span>
					</Button>
					<Button
						onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
						variant="outline"
						className="flex items-center gap-2"
					>
						<Chrome className="w-5 h-5" />
						<span className="text-sm font-medium">
							Sign in with Google
						</span>
					</Button>
				</div>
				<p className="mt-4 text-center text-[13px] text-gray-400">
					or{" "}
					<Link href="/login?callbackUrl=/dashboard" className="text-white underline underline-offset-4 hover:text-gray-300">
						use your email
					</Link>
				</p>
			</CardContent>
		</Card>
	)
}
