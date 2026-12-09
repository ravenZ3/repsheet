import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/authOptions"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import ProblemsClient from "./ProblemsClient"
import OnboardingPanel from "@/components/OnboardingPanel"
import { displayNextReview } from "@/lib/reviewQueue"
import { getCatalog } from "@/lib/patterns"

export default async function ProblemsPage({
	searchParams,
}: {
	searchParams: Promise<{ page?: string }>
}) {
	const session = await getServerSession(authOptions)
	if (!session?.user?.id) {
		redirect("/login")
	}

	// 1. Pagination Params
	const resolvedParams = await searchParams
	const page = parseInt(resolvedParams.page || "1", 10)
	const pageSize = 8

	// 2. Fetch Paginated Problems (Phase 1 Default View)
	const [pageProblems, totalProblems, progressRows] = await Promise.all([
		prisma.problem.findMany({
			where: { userId: session.user.id },
			orderBy: { dateSolved: "desc" },
			skip: (page - 1) * pageSize,
			take: pageSize,
		}),
		prisma.problem.count({ where: { userId: session.user.id } }),
		prisma.patternProgress.findMany({
			where: { userId: session.user.id },
			select: { patternId: true, nextReviewDate: true },
		}),
	])
	// Pattern problems are scheduled through their pattern; show that date.
	const paginatedProblems = displayNextReview(getCatalog(), pageProblems, progressRows, new Date())

	if (totalProblems === 0) {
		return <OnboardingPanel />
	}

	return (
		<div className="w-full">
			<ProblemsClient
				initialPaginatedProblems={paginatedProblems}
				totalProblems={totalProblems}
				currentPage={page}
				pageSize={pageSize}
			/>
		</div>
	)
}