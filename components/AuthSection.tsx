"use client"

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
					<CardDescription>{email} · start tracking your coding journey now</CardDescription>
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
					<Button onClick={() => signIn("github")} className="flex items-center gap-2">
						<Github className="w-5 h-5" />
						<span className="text-sm font-medium">
							Sign in with GitHub
						</span>
					</Button>
					<Button
						onClick={() => signIn("google")}
						variant="outline"
						className="flex items-center gap-2"
					>
						<Chrome className="w-5 h-5" />
						<span className="text-sm font-medium">
							Sign in with Google
						</span>
					</Button>
				</div>
			</CardContent>
		</Card>
	)
}
