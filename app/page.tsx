import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/authOptions"
import Link from "next/link"
import { Silkscreen } from "next/font/google"
import { Repeat, Bulletlist, Plus, ArrowRight } from "pixelarticons/react"
import { Button } from "@/components/ui/button"
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion"
import { MotionDiv } from "@/components/MotionWrapper"
import { AuthSection } from "@/components/AuthSection"
import NightScene from "@/components/NightScene"
import SakuraPetals from "@/components/SakuraPetals"
import SakuraTree from "@/components/SakuraTree"
import Butterfly from "@/components/Butterfly"
import SpriteCritter from "@/components/SpriteCritter"
import ExtensionCallout from "@/components/ExtensionCallout"

const pixelFont = Silkscreen({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-pixel" })

// Minecraft GUI button bevel: light inset highlight top/left, dark inset
// shadow bottom/right, flat pixel edges. Pressing swaps the bevel to read
// as "pushed in."
const MC_BTN =
	"rounded-none bg-[#8b8b8b] text-white [text-shadow:1px_1px_0_#3f3f3f] " +
	"shadow-[inset_2px_2px_0_0_#ffffff66,inset_-2px_-2px_0_0_#00000066,2px_2px_0_0_#000] " +
	"hover:bg-[#9d9d9d] hover:text-white " +
	"active:shadow-[inset_-2px_-2px_0_0_#ffffff66,inset_2px_2px_0_0_#00000066,2px_2px_0_0_#000] active:translate-y-[1px]"

export default async function Home() {
	const session = await getServerSession(authOptions)
	const isAuthenticated = !!session?.user

	return (
		<div className="relative min-h-screen bg-transparent">
			<main className="relative z-10">
				<NightScene className="-top-8 z-0 opacity-40 lg:opacity-100" />
				{/* Over the tree but behind the text. On phones there's no margin to keep
				    the petals clear of the text, so they're dimmed to a background accent. */}
				<SakuraPetals className="z-[1] opacity-30 sm:opacity-100" />
				<div className="container mx-auto px-4 pt-16 pb-8">
				{/* Hero + pills wrapper — the sakura tree sits behind this whole
				    block (title, subtitle, and the three buttons). With room to
				    spare it stands to the right of the text; on smaller screens it
				    is a faint background motif. */}
				<div className="relative">
					<SakuraTree className="absolute z-0 -translate-x-1/2 h-auto top-0 left-[58%] w-72 opacity-25 sm:w-80 lg:-top-8 lg:left-[84%] lg:w-[400px] lg:opacity-100 lg:brightness-[0.82] xl:left-[86%]" />
					{/* The bee hovers in the gap under the left side of the crown. */}
					<div className="sakura-bee hidden lg:block lg:left-[calc(84%-5rem)] xl:left-[calc(86%-5rem)]" style={{ top: 245 }} aria-hidden="true">
						<SpriteCritter
							sheet="/textures/critters/sprites/bee-sheet.png"
							frameWidth={200}
							frameHeight={186}
							frames={14}
							displayWidth={26}
							durationMs={750}
						/>
					</div>

					{/* Hero Section */}
					<section className="relative z-10 max-w-4xl mx-auto text-center">
						<div className="absolute -top-6 left-1/2 ml-28 hidden sm:block" aria-hidden="true">
							<Butterfly />
						</div>
						<MotionDiv
							initial={{ opacity: 0, y: -20 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ duration: 0.5 }}
						>
							<h1 className={`${pixelFont.variable} text-3xl md:text-4xl text-gray-900 dark:text-gray-100 mb-4 [font-family:var(--font-pixel)]`}>
								Repsheet
							</h1>
							<p className="text-lg md:text-xl text-gray-700 dark:text-gray-300 mb-6 max-w-2xl mx-auto font-medium tracking-tight">
								Spaced repetition for competitive programming
							</p>
						</MotionDiv>
					</section>

					{/* FSRS Information Section */}
					<section className="relative z-10 max-w-4xl mx-auto mt-10 mb-10 flex justify-center flex-wrap gap-4">
						{isAuthenticated ? (
							<>
								<Link href="/review" passHref>
									<Button className={`mx-2 flex items-center gap-2 text-[13px] font-medium ${MC_BTN}`}>
										<span>Start reviewing</span>
										<Repeat className="w-5 h-5" />
									</Button>
								</Link>
								<Link href="/problems" passHref>
									<Button className={`mx-2 flex items-center gap-2 text-[13px] font-medium ${MC_BTN}`}>
										<span>All problems</span>
										<Bulletlist className="w-5 h-5" />
									</Button>
								</Link>
								<Link href="/add" passHref>
									<Button className={`mx-2 flex items-center gap-2 text-[13px] font-medium ${MC_BTN}`}>
										<span>Add a problem</span>
										<Plus className="w-5 h-5" />
									</Button>
								</Link>
							</>
						) : (
							<Link href="/login?callbackUrl=/dashboard" passHref>
								<Button className={`h-11 px-6 flex items-center gap-2 text-[15px] font-medium ${MC_BTN}`}>
									<span>Get started, it&apos;s free</span>
									<ArrowRight className="w-5 h-5" />
								</Button>
							</Link>
						)}
					</section>
				</div>

				{/* What it does, in plain words, before any scheduler detail. */}
				<section className="relative z-10 max-w-3xl mx-auto mb-10 px-1">
					<h2 className="text-2xl italic font-bold text-white mb-5 [font-family:var(--font-merriweather)]">How it works</h2>
					<ol className="grid gap-4 sm:grid-cols-3">
						{[
							["Solve", "Import your LeetCode and Codeforces history, or add problems as you solve them."],
							["Come back", "Each problem returns right before you would forget it. Harder ones return sooner."],
							["Rate it", "Solve it again and say how it went. That decides when you see it next."],
						].map(([title, body], i) => (
							<li key={title} className="border border-white/[0.08] bg-[#111] p-4">
								<p className="text-[15px] text-white [font-family:var(--font-merriweather)]">
									<span className="text-gray-500">{i + 1}.</span> {title}
								</p>
								<p className="mt-1.5 text-[13px] text-gray-400">{body}</p>
							</li>
						))}
					</ol>
					<ExtensionCallout className="mt-4" />
				</section>

				{/* Scheduler details, collapsed: useful, but not the first thing a visitor needs. */}
				<Accordion
					type="single"
					collapsible
					className="relative z-10 max-w-3xl mx-auto"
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

							<p className="bg-gray-100 dark:bg-gray-800 rounded-md p-3">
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

							<p className="bg-gray-100 dark:bg-gray-800 rounded-md p-3">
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
										className="text-blue-600 dark:text-blue-400 no-underline hover:underline"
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
										className="text-blue-600 dark:text-blue-400 no-underline hover:underline"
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
										className="text-blue-600 dark:text-blue-400 no-underline hover:underline"
									>
										blind 75 – classic interview list
									</a>
								</li>
							</ul>

							<p className="bg-gray-100 dark:bg-gray-800 rounded-md p-3">
								combine these lists with fsrs to stay consistent
								and retain what you solve.
							</p>
						</AccordionContent>
					</AccordionItem>
				</Accordion>

				{/* Authentication Section */}
				<section className="relative z-10 max-w-4xl mx-auto mt-10">
					<MotionDiv
						initial={{ opacity: 0, y: 20 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.5, delay: 0.6 }}
						className={`${pixelFont.variable} text-center [&_[data-slot=card-title]]:[font-family:var(--font-merriweather)] [&_[data-slot=card-title]]:font-bold [&_[data-slot=card-title]]:text-xl [&_[data-slot=card-title]]:mb-1 [&_button]:rounded-none [&_button]:bg-[#8b8b8b] [&_button]:text-white [&_button]:[text-shadow:1px_1px_0_#3f3f3f] [&_button]:shadow-[inset_2px_2px_0_0_#ffffff66,inset_-2px_-2px_0_0_#00000066,2px_2px_0_0_#000] [&_button]:hover:bg-[#9d9d9d] [&_button]:active:translate-y-[1px]`}
					>
						<AuthSection
							authenticated={isAuthenticated}
							email={session?.user?.email}
						/>
					</MotionDiv>
				</section>
				</div>
			</main>
		</div>
	)
}
