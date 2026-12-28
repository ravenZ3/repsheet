import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/authOptions"
import Link from "next/link"
import { Silkscreen } from "next/font/google"
import { List, LogIn, Plus, Repeat } from "lucide-react"
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion"
import { AuthSection } from "@/components/AuthSection"
import SakuraPetals from "@/components/SakuraPetals"
import ExtensionCallout from "@/components/ExtensionCallout"

const pixelFont = Silkscreen({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-pixel" })

const PIXEL_FONT = "[font-family:var(--font-pixel)]"
const HERO_BTN = "pill-btn h-12 px-7 text-[16px]"

export default async function Home() {
	const session = await getServerSession(authOptions)
	const isAuthenticated = !!session?.user

	return (
		<div className={`${pixelFont.variable} relative min-h-screen bg-transparent`}>
			<div className="glass-light absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 pointer-events-none" aria-hidden="true" />
			{/* On phones there's no margin to keep the petals clear of the text, so
			    they're dimmed to a background accent. */}
			<div className="opacity-30 sm:opacity-100">
				<SakuraPetals />
			</div>
			<main className="relative z-10 container mx-auto px-4 pt-16 pb-8">
				{/* The sakura tree is a faint backdrop behind the title and buttons,
				    a little right of center. SakuraPetals drops from the same spot. */}
				<div className="relative">
					<img
						src="/textures/sakura-tree-large.png"
						alt=""
						width={600}
						height={600}
						className="absolute left-[58%] -translate-x-1/2 top-0 z-0 w-72 sm:w-80 md:w-96 h-auto opacity-45 pointer-events-none select-none"
						style={{ imageRendering: "pixelated" }}
						aria-hidden="true"
					/>

					{/* Hero Section */}
					<section className="relative z-10 max-w-4xl mx-auto text-center">
						<h1 className={`text-3xl md:text-4xl text-gray-900 dark:text-gray-100 mb-4 ${PIXEL_FONT}`}>
							Repsheet
						</h1>
						<p className="text-lg md:text-xl text-gray-700 dark:text-gray-300 mb-6 max-w-2xl mx-auto font-medium tracking-tight">
							Spaced repetition for competitive programming
						</p>
					</section>

					{/* FSRS Information Section */}
					<section className="relative z-10 max-w-4xl mx-auto mt-10 mb-10 flex justify-center flex-wrap gap-4">
						{isAuthenticated ? (
							<>
								<Link href="/review" className={HERO_BTN}>
									<Repeat className="w-5 h-5" aria-hidden="true" />
									<span>Start reviewing</span>
								</Link>
								<Link href="/problems" className={HERO_BTN}>
									<List className="w-5 h-5" aria-hidden="true" />
									<span>All problems</span>
								</Link>
								<Link href="/add" className={HERO_BTN}>
									<Plus className="w-5 h-5" aria-hidden="true" />
									<span>Add a problem</span>
								</Link>
							</>
						) : (
							<Link href="/login?callbackUrl=/dashboard" className={HERO_BTN}>
								<LogIn className="w-5 h-5" aria-hidden="true" />
								<span>Get started, it&apos;s free</span>
							</Link>
						)}
					</section>
				</div>

				{/* What it does, in plain words, before any scheduler detail. */}
				<section className="relative z-10 max-w-3xl mx-auto mb-10 px-1">
					<h2 className={`text-2xl text-white mb-5 ${PIXEL_FONT}`}>How it works</h2>
					<ol className="grid gap-4 sm:grid-cols-3">
						{[
							["Solve", "Import your LeetCode and Codeforces history, or add problems as you solve them."],
							["Come back", "Each problem returns right before you would forget it. Harder ones return sooner."],
							["Rate it", "Solve it again and say how it went. That decides when you see it next."],
						].map(([title, body], i) => (
							<li key={title} className="glass-panel p-4">
								<p className={`text-[16px] text-white ${PIXEL_FONT}`}>
									<span className="text-[#e8c88f]">{i + 1}</span> {title}
								</p>
								<p className="mt-1.5 text-[13px] text-gray-400">{body}</p>
							</li>
						))}
					</ol>
					<ExtensionCallout className="glass-panel border border-white/10 bg-transparent mt-5 p-4 [&>p:first-child]:text-[16px] [&>p:first-child]:[font-family:var(--font-pixel)]" />
				</section>

				{/* Scheduler details, collapsed: useful, but not the first thing a visitor needs. */}
				<Accordion
					type="single"
					collapsible
					className="glass-panel relative z-10 max-w-3xl mx-auto px-5 [&_[data-slot=accordion-item]]:border-white/[0.08] [&_svg]:text-[#e8c88f]"
				>
					<AccordionItem value="item-1">
						<AccordionTrigger>how fsrs works</AccordionTrigger>
						<AccordionContent className="flex flex-col gap-4 text-sm text-gray-700 dark:text-gray-300">
							<p>
								fsrs (free spaced repetition scheduler) uses a
								memory model called dsr. it looks at
								difficulty, stability, and recall probability to
								decide when you should review a coding problem.
							</p>

							<p>
								recall probability tracks how likely you are to
								remember something. stability is how long that
								memory lasts. difficulty shows how tough a
								problem is for you. fsrs uses all three to plan
								your reviews.
							</p>

							<p className="bg-gray-100 dark:bg-white/[0.05] rounded-lg p-3">
								by looking at how you&apos;ve done before and
								how long it&apos;s been, fsrs builds a study
								plan that helps you learn faster and remember
								longer.
							</p>
						</AccordionContent>
					</AccordionItem>

					<AccordionItem value="item-2">
						<AccordionTrigger>
							fsrs vs the old sm-2 algorithm
						</AccordionTrigger>
						<AccordionContent className="flex flex-col gap-4 text-sm text-gray-700 dark:text-gray-300">
							<p>
								fsrs is a major upgrade over sm-2, the fixed
								interval algorithm anki relied on for years. it
								adapts based on how you&apos;re doing and when
								you last reviewed, instead of jumping through
								preset intervals.
							</p>

							<p>
								it saves time, adjusts difficulty in real time,
								and targets recall goals like 90%. sm-2&apos;s
								static approach can&apos;t do any of that.
							</p>

							<p className="bg-gray-100 dark:bg-white/[0.05] rounded-lg p-3">
								fsrs is the same algorithm anki itself adopted
								as an option in 2024. repsheet uses it by
								default, so you get it from day one.
							</p>
						</AccordionContent>
					</AccordionItem>

					<AccordionItem value="item-3">
						<AccordionTrigger className="hover:no-underline">
							most helpful resources
						</AccordionTrigger>
						<AccordionContent className="flex flex-col gap-4 text-sm text-gray-700 dark:text-gray-300">
							<p>
								here are some of the most useful sheets and
								lists to prep smartly for interviews or practice
								regularly:
							</p>

							<ul className="flex flex-col gap-2 pl-4 list-disc">
								<li>
									<a
										href="https://neetcode.io/"
										target="_blank"
										rel="noreferrer"
										className="text-blue-600 dark:text-[#8fc3d6] no-underline hover:underline"
									>
										neetcode.io – topic-wise leetcode
										roadmap
									</a>
								</li>
								<li>
									<a
										href="https://takeuforward.org/interviews/strivers-sde-sheet-top-coding-interview-problems/"
										target="_blank"
										rel="noreferrer"
										className="text-blue-600 dark:text-[#8fc3d6] no-underline hover:underline"
									>
										striver&apos;s sde sheet – must-do
										coding problems
									</a>
								</li>
								<li>
									<a
										href="https://leetcode.com/list/xoqag3yj"
										target="_blank"
										rel="noreferrer"
										className="text-blue-600 dark:text-[#8fc3d6] no-underline hover:underline"
									>
										blind 75 – classic interview list
									</a>
								</li>
							</ul>

							<p className="bg-gray-100 dark:bg-white/[0.05] rounded-lg p-3">
								combine these lists with fsrs to stay consistent
								and retain what you solve.
							</p>
						</AccordionContent>
					</AccordionItem>
				</Accordion>

				{/* Authentication Section */}
				<section className="relative z-10 max-w-4xl mx-auto mt-10 text-center">
					<AuthSection
						authenticated={isAuthenticated}
						email={session?.user?.email}
					/>
				</section>
			</main>
		</div>
	)
}
