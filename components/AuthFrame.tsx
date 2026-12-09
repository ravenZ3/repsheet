import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

/** The login page's frame (sunset banner over a bordered card), for the other account pages. */
export default function AuthFrame({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
	return (
		<div className="flex justify-center px-4 py-4 sm:py-10">
			<div className="w-full max-w-md">
				<div
					className="h-32 w-full border-4 border-b-0 border-black bg-cover"
					style={{ backgroundImage: "url(/textures/sunset-bg.gif)", backgroundPosition: "45% 82%", imageRendering: "pixelated" }}
					aria-hidden="true"
				/>
				<Card className="shadow-lg rounded-none border-4 border-black">
					<CardHeader className="text-center pb-2">
						<CardTitle className="text-2xl">{title}</CardTitle>
						<CardDescription>{description}</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">{children}</CardContent>
				</Card>
			</div>
		</div>
	)
}
