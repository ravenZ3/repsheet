# Library and Deck: Design

**Date:** 2026-12-24
**Status:** Approved 2026-12-24. Step 1 is built on the `counting-fixes` branch. A first version of the scoring exists but is not merged.

## Why

Repsheet promises that each problem you solve comes back when you are about to forget it. Today that is not true:

- Problems in the pattern catalog share one schedule per pattern, and the same problem keeps standing in for the pattern. With all 632 catalog problems solved, a simulated year of reviews showed 39 different ones.
- Some ratings are dropped: the extension ignores them for catalog problems, and skill focus shows problems again after they were rated.
- Giving every solved problem its own schedule does not work alone. For 1000 solved problems it means about 140 reviews a day in the first month, or a 20 a day limit that is full every day for a year.

So we separate **what you have solved** from **what you are trying to remember**.

## The goal above all others

**Maximize learning** (decided 2026-12-24). Not reviews done, streaks or an empty queue. Learning here means solving a problem again without help, and recognising the same idea in a problem you have never seen. When two options conflict, pick the one that teaches more per hour.

It should show up as a higher contest rating **and** as being ready for interviews. Users do not choose between them. A normal day has:

- one problem missed in a contest, or one new problem just above their level
- a few reviews chosen by FSRS, including the LeetCode patterns interviews ask about

The list of missed contest problems is built on the `missed-problems` branch. The rest is proposed, not yet approved:

1. **No spoilers.** The review card names the pattern and topics before you try. Spotting the pattern is half the skill, so hide them, and your notes, until you rate or ask for a hint.
2. **Rate what happened, not how it felt.** Again: could not solve it. Hard: needed a hint or a long struggle. Good: solved it alone. Easy: saw it at once. Asking for a hint suggests "hard".
3. **Test the idea on something new.** Once a pattern's problems are going well, offer one unsolved problem from it. Remembering old solutions is not the same as learning the pattern.
4. **One line after a miss.** After "again" or "hard", ask "What did you miss?" and show it after the next attempt.

## Goals

- A problem in the deck always comes back on its own schedule.
- Every rating is saved and has an effect, or the user is told why not.
- Someone importing 1000 problems sees a small, sensible first day.
- "Due today" means the same thing on every screen, in the user's own timezone.
- No existing user loses history.

## Not in this design

Email or push reminders, automatic sync, publishing the extension, undo, account deletion, linking or merging accounts, and duplicate problems. They matter, but each is separate work.

## Approaches considered

| Approach | Good | Bad |
|---|---|---|
| A. Every solved problem has a schedule | Simple, keeps the promise | Swamps anyone with a long history |
| B. Keep pattern schedules, rotate the problem shown | Smallest change, small backlog | Tracks a pattern, not the problem you forgot |
| **C. Library and deck (chosen)** | Keeps the promise, daily work stays small | Needs a way to choose the deck, and a data move |

## How it works for the user

**Library:** everything solved. Used for stats, search and patterns. Never due.
**Deck:** the problems being remembered. Each has its own schedule.

### What goes where

| Event | Result |
|---|---|
| Import from LeetCode or Codeforces | Library |
| Accepted from the suggested list | Deck |
| Starred or marked stuck | Deck |
| Unstarred | Stays in the deck |
| Added by hand | Deck, with a ticked "Remember this" box they can untick |
| Rated "again" or "hard" in the extension | Deck |
| Rated "good" in the extension | Deck if it has room (below the deck size), otherwise library |
| Rated "easy" in the extension | Library |
| "Move to library" on a card | Library. History is kept, and it is not suggested again unless later rated "again" or "hard" |

The extension says what happened: "In your deck, back tomorrow" or "Saved to your library", with a button to switch.

### The daily queue

1. Reviews that are due come first, the ones FSRS thinks are closest to forgotten at the top.
2. New deck problems (never rated) fill what is left of the daily limit, up to the "new per day" setting. When reviews fill the limit, no new ones start. This is the automatic pause.
3. Where there is a choice, two problems from the same pattern are not placed next to each other. This only changes the order and never hides a due problem.
4. **Skip today** hides a card until tomorrow and does not change its schedule.
5. Focus on a pattern or topic shows due deck problems from it, using the same rules.

Every review card shows: rate, skip today, move to library, star.

### Signup

1. Connect handles, as today. Everything goes to the library.
2. "Which topics feel shaky?" Tap any, or skip.
3. LeetCode users: "Which of these have you solved?" A checklist from the catalog, grouped by pattern. Ticked ones are added to the library. This gets around LeetCode only giving us the latest 20.
4. "Here is your starter deck": the suggested list with a reason for each. Remove any, then accept.
5. Pick a pace: Light (5 a day, 1 new), Normal (10 a day, 2 new), Heavy (20 a day, 3 new).

Each step can be skipped. Someone who skips everything still gets a suggested deck from the dashboard later.

### How suggestions are chosen

The rules: stars, stuck marks, ratings, failed tries (old ones count for less), closeness to the user's Codeforces rating, catalog membership, notes and age, then balanced across topics. Every pick shows its reason.

Still to add:
- Topics marked shaky get a boost.
- With 40 or fewer solved problems, suggest all of them.
- Never suggest anything the user moved to the library, unless rated "again" or "hard" since.
- Starter deck size is 150 by default.

After the first week the dashboard can suggest at most 5 problems at a time, for example: "Binary search keeps slipping. Add 2 more?" Nothing joins the deck without a tap.

## Rules that fix today's bugs

1. **One schedule per problem.** `/review/mark` and the extension both rate the problem, through one shared function. Patterns are no longer scheduled.
2. **FSRS sets every date.** The library uses flashcard steps: a first "again", "hard" or "good" comes back in 1, 5 or 10 minutes, a later "again" in 5, and the review after such a step does not update how well the problem is known. We drop those steps. Every interval comes from FSRS's own memory estimate and the user's target retention, so first reviews come back after 1, 1, 2 and 6 days at 90%. The start of the user's tomorrow is only a minimum.
3. **Due means due any time today.** A problem is due if its date is before the end of the user's day. The queue, the counts and the check that accepts a rating must share this one rule. If they differ, ratings get dropped again.
4. **The user's own day.** The browser reports its timezone and we save it. Until we have it, use UTC.
5. **Correct count.** `due today = min(all due, max(0, limit - reviewed today))`. The backlog is everything else that is due. The current unit test (30 still due, 5 done, limit 20) rightly expects 15 today but wrongly expects a backlog of 10: it should be 15. Add the missing case: 5 still due after 5 reviews, limit 20, must say 5, not 0.
6. **Honest answers.** Rating a problem that is not due changes nothing and says "Not due until 12 Jan". It never says "reviewed".

## Data changes

All additions, so the current code keeps working next to them.

**Problem**
- `inDeck Boolean @default(false)`. Queries must ask for `inDeck: true` only: existing rows have no value stored, and in MongoDB a filter on `false` would miss them.
- `skippedUntil DateTime?`
- `removedFromDeckAt DateTime?`
- `failedTries Int?`, saved by the Codeforces sync, which reads these today and throws them away. Tries made before the synced window are missed, which is fine for a hint.
- Index on `[userId, inDeck, nextReviewDate]`

**User**
- `timezone String?`, `newPerDay Int @default(2)`, `deckSize Int @default(150)`, `shakyTopics String[] @default([])`, `codeforcesRating Int?`
- `deckReadyAt DateTime?`, set when this user has been moved over

"Never rated" means `reviewCount` is 0. "Started today" means `reviewCount` is 1 and `lastReview` is today, so neither needs a new field.

`PatternProgress` stays in the database, no longer written, until the new system has run for a month.

## Moving existing users

For each existing account:

1. **Deck:** anything starred, stuck, or ever reviewed. **Library:** the rest.
2. **Rebuild lost schedules.** Every rating was saved in `Review`, even when only the pattern moved. Replay the ones newer than the problem's own last review, in order, through the scheduler.
3. Keep the user's daily limit. Set new per day to 2, or 1 if the limit is under 10.
4. Set `deckReadyAt`.

A dry run of steps 1 and 2 on two real accounts, changing nothing:

| | Problems | Deck | Library | Ratings recovered | Due on day one |
|---|---|---|---|---|---|
| Account A | 144 | 64 | 80 | 0 | 57 |
| Account B | 247 | 108 | 139 | 20, on 16 problems | 85 |

85 due looks like a lot, but today's queue already has 95. At the current limit of 7 a day, a simulation with the old short steps cleared it in about 25 days. The screen should show today's 7 first and mention the rest quietly.

**Safety**
- The script only reports by default. Writing needs an explicit flag.
- Before writing, it saves every affected field to a file, and there is a second script that restores from it.
- It can run twice without harm: it skips users with `deckReadyAt` set.
- Run it on the maintainer's account first, check it by hand, then the rest.

## Rollout

Each step is its own pull request and leaves the site working.

1. **Counting fixes:** correct count, timezone, FSRS dates, calendar, and 10 a day for new accounts. Useful even without the deck.
2. **Data and shared rating function:** new fields, the function, the move script. Nothing visible changes.
3. **Switch over:** users with `deckReadyAt` get the new queue, the rest keep the old one. Move one account, then everyone. New signups start on the deck.
4. **Deck controls:** skip today, move to library, deck and library filter on Problems, settings.
5. **Suggestions and signup:** failed tries, scoring, topic question, checklist, starter deck, pace.
6. **Extension messages.** Until this ships, the current extension still works, because the reply keeps its present fields.
7. **Clean up** the old pattern scheduling after a month.

New signups between steps 3 and 5 have no suggestion screen yet, so until step 5 their starter deck is chosen automatically at import.

**Going back:** before step 7, clearing `deckReadyAt` returns a user to the old queue. Ratings made in the meantime stay on each problem and in `Review`, but the pattern schedules will not have moved.

## Tests

- Queue: due order, limit, new per day, automatic pause, skip, library never due.
- Rating: both entry points give the same result, double clicks count once, not-due ratings change nothing.
- Day edges: India, US Pacific, and a daylight saving change.
- Coverage: a simulated year with a 150 problem deck must show all 150. This is the test that would have caught the main bug.
- Move: dry run writes nothing, running twice changes nothing, replay matches a schedule worked out by hand, restore returns the original fields.
- By hand on a phone and a laptop: new signup, import, accept deck, review, skip, reload.

## How we know it worked

- The main number: how often a problem is solved without help when it comes back, and how often an unseen problem from a practised pattern is solved.
- Nobody has a problem in the deck that is overdue only because it was never shown.
- Suggested problems get "again" or "hard" at least as often as "easy". If not, the scoring is picking the wrong ones.
- New users finish at least one review on their second day.

## Known weak spots

- The scoring looked sensible on one real account with plenty of ratings. It has not been tried on a brand-new user, where it depends on the topic question and the checklist.
- 150 problems, 2 new a day and 5 suggestions are starting guesses.
- The simulations used made-up ratings: 10% again, 15% hard, 65% good, 10% easy.

## Decided

1. **Default pace for new users:** Normal, 10 a day with 2 new. 20 is too much for real coding problems. Existing accounts keep their limit.
2. **"Good" in the extension:** joins the deck while there is room.
