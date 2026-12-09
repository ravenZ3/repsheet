import prisma from "@/lib/prisma"

/**
 * Distinct problems reviewed in [start, end). Counted from Review rows, which
 * both the problem path and the pattern path of /review/mark write; a pattern
 * review never touches Problem.lastReview, so counting that missed most reviews.
 */
export async function countReviewedToday(userId: string, start: Date, end: Date): Promise<number> {
  const rows = await prisma.review.findMany({
    where: { userId, date: { gte: start, lt: end } },
    select: { problemId: true },
    distinct: ["problemId"],
  })
  return rows.length
}
