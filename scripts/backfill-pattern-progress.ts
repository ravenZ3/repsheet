import { PrismaClient } from "@prisma/client"
import { getCatalog } from "../lib/patterns"
import { findPatternsForProblem } from "../lib/patterns/match"

const prisma = new PrismaClient()

async function main() {
  const catalog = getCatalog()
  const users = await prisma.user.findMany({ select: { id: true } })
  console.log(`Backfilling pattern progress for ${users.length} users`)

  let created = 0
  for (const user of users) {
    const problems = await prisma.problem.findMany({
      where: { userId: user.id, isStarred: false },
      select: { link: true, name: true, stability: true, fsrsDifficulty: true, fsrsState: true, lastReview: true, lastRating: true, nextReviewDate: true },
    })

    const byPattern = new Map<string, typeof problems>()
    for (const p of problems) {
      if (!p.lastReview) continue
      for (const patternId of findPatternsForProblem(catalog, p)) {
        const bucket = byPattern.get(patternId) ?? []
        bucket.push(p)
        byPattern.set(patternId, bucket)
      }
    }

    for (const pattern of catalog.patterns) {
      const matches = byPattern.get(pattern.id)
      if (!matches || matches.length === 0) continue
      // Best proxy for "how well does this user know this pattern right now":
      // whichever matched problem they reviewed most recently.
      const best = matches.reduce((a, b) => (b.lastReview! > a.lastReview! ? b : a))

      const result = await prisma.patternProgress.upsert({
        where: { userId_patternId: { userId: user.id, patternId: pattern.id } },
        create: {
          userId: user.id,
          patternId: pattern.id,
          stability: best.stability,
          fsrsDifficulty: best.fsrsDifficulty,
          fsrsState: best.fsrsState,
          lastReview: best.lastReview,
          lastRating: best.lastRating,
          nextReviewDate: best.nextReviewDate,
          reviewCount: 1,
        },
        update: {}, // idempotent re-run: don't clobber a pattern already seeded
      })
      if (result.reviewCount === 1) created++
    }
  }

  console.log(`Seeded/confirmed ${created} PatternProgress rows`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
