# User testing log

Findings from walking through Repsheet as a brand-new user. Tested on a local
copy (localhost, throwaway MongoDB, fresh account), so nothing touched
production data.

Severity: **High** breaks a flow or hides important information, **Medium**
confuses or slows users, **Low** is polish.

Status: Open, Fixed (with commit), Won't fix (with reason).

## Session 1 (2026-12-09): landing, sign up, log in, onboarding sync

| # | Area | Severity | Finding | Status |
|---|------|----------|---------|--------|
| 1 | Whole site | High | No `<Toaster />` is mounted anywhere, so every `toast()` call (11 files: login, signup, sync, save, delete...) is invisible. Users never see success or error messages. Never existed in git history. | Fixed (themed Toaster mounted) |
| 2 | Sign up | High | Signup errors show a generic "Signup failed" instead of the server's reason (for example "Password must be at least 8 characters"). Combined with #1, a bad password shows nothing at all. | Fixed |
| 3 | Log in | High | After a successful login the page stays on the login form. The navbar changes but there is no redirect, so it looks like nothing happened. | Fixed (goes to /dashboard or a safe callbackUrl) |
| 4 | Sign up | Medium | After creating an account the form silently flips to the Login tab and asks for the password again. Should log the user straight in. | Fixed (auto login) |
| 5 | Login page (reported by owner) | Medium | The login/sign up card floats up under the navbar instead of sitting below it. | Fixed |
| 6 | Landing page | Medium | No mention of the browser extension and no install links, though it is the main way to capture solves. | Open |
| 7 | Dashboard onboarding | Medium | The "Welcome" card offers handle sync and manual add, but not the extension. | Open |
| 8 | Onboarding sync | Medium | Connect & Sync took about 20 s (settings save 4 s, LeetCode 6 s, Codeforces 12 s) with only a spinner on the button. Needs progress text such as "Importing from Codeforces...". | Open |
| 9 | Landing page | Low | The first thing shown is an FSRS explainer with jargon ("dsr", "stability"). A new visitor needs "what is this and why should I care" first. | Open |
| 10 | Branding | Low | Name is written three ways: "RepSheet" (tab title, onboarding card), "REPSHEET" (logo), "Repsheet" (stores, privacy page). Pick "Repsheet". | Open |
| 12 | Review queue | **Critical** | A new user who imports problems sees "All done for today!" with 0 due. The global queue is built only from existing `PatternProgress` rows (created on first rating) plus starred problems, so nothing imported is ever queued. Test: 3,002 imported, all with a past `nextReviewDate`, queue empty. | Fixed (buildGlobalQueue) |
| 13 | Review queue | **Critical** | Problems that match no catalog pattern and are not starred never enter the global queue. The catalog is LeetCode-only, so every Codeforces problem (2,982 of 3,002 in the test) can never come up for review. `review/mark` does schedule them per problem, but nothing reads that schedule. | Fixed (standalone due problems queued) |
| 14 | Dashboard / Review | Medium | "Due today 0" and "Backlog +0" while 3,002 problems are past their review date. The counters only count pattern rows and starred problems, so they disagree with the data. | Fixed (shared dueCounts) |
| 15 | LeetCode sync | Medium | First sync imports only the latest 20 solves (API limit). For an account with 716 solved, 696 are silently missing: the "missed" warning needs a previous solved count, so it never fires on the first sync. Should say "Imported your 20 most recent; install the extension to capture new solves, or add older ones manually." | Open |
| 16 | Sync result | Medium | After Connect & Sync, nothing says what happened (imported counts, warnings). Partly #1 (toasts), but the onboarding card should show a summary like "Imported 20 from LeetCode, 2,982 from Codeforces". | Open |
| 17 | Bulk import | Low | All imported problems are scheduled for their solve date, so a big import means thousands due at once. The daily limit (20) caps it, but the backlog number will look scary. Consider spreading first reviews out. | Open |
| 18 | Problems page | High | There is no way to rate or review a problem from the Problems page, and no "start reviewing" path for an imported problem. Starring is the only manual way into the queue, and nothing tells the user that. | Open |
| 19 | Codeforces tags | Low | Codeforces' internal `*special` tag is imported as a topic and shown as a chip. Filter tags starting with `*`. | Fixed in auto-fill; sync import still keeps it |
| 20 | Problem detail | Low | Unlabeled green check icon in the header looks like a button but is not one (probably a "saved" indicator). Needs a tooltip or a label. | Open |
| 21 | Review rating | Medium | The rating circles show only 1 to 4. Meaning (Again, Hard, Good, Easy) is not visible, and circle 1 (#262626) is nearly invisible on the dark card. | Open |
| 22 | Review rating | Medium | After rating, the card disappears with no feedback on when it comes back ("Next review in 3 days"). That is the moment that sells spaced repetition. | Open |
| 23 | Review empty state | Low | "You've reviewed 1 problem(s) today": pluralize properly. | Open |
| 24 | Navbar | Low | "Review" is highlighted as the active tab on /add (and the login page). The active state should follow the current route. | Not a bug: Review is styled as a call to action on every page, not an active tab |
| 25 | Add problem | Medium | "Problem ID" is required and LeetCode-only, so a Codeforces or other problem cannot be added without inventing an id. Make it optional and accept Codeforces URLs. | Fixed (no Problem ID field; Codeforces supported) |
| 26 | Add problem | Medium | After Save the user lands on Review, which says "All done for today!" and does not show the problem just added, with no confirmation it saved. Go to the problem (or show it in the queue to rate right away). | Fixed (opens the new problem on Problems) |
| 27 | Add problem (reported by owner) | Medium | The Add Problem page uses plain form styling that does not match the rest of the site (pixel headings, stone-panel buttons, Playfair titles). | Fixed (Repsheet styling, serif labels) |
| 28 | Add problem (requested by owner) | Medium | No tests cover autofill (slug, number and URL lookup). | Fixed (lib/autofill.test.ts, tests/api/autofill-routes.test.ts) |
| 29 | Dashboard, mobile | Medium | On a phone the Upcoming Contests list comes first and pushes Due/Reviewed/Backlog and the charts far down. The review stats should lead on small screens. | Open |
| 30 | Mobile menu | Medium | The floating theme toggle sits on top of the open menu (over "Review"). Also confirms #24: "Review" is highlighted while on the dashboard. | Moot (toggle removed) |
| 11 | Theme | Low | The page switched from light to dark during sign up without the toggle being pressed. Not yet reproduced. | Moot (light theme removed) |
| 31 | Add problem auto-fill | High | Typing a LeetCode number such as 15 was sent to Codeforces (any multi-digit number matched the Codeforces short-code check). | Fixed |
| 32 | Add problem auto-fill | High | LeetCode now returns 403 for /api/problems/all/, so every lookup by number failed with "not found". Switched to the GraphQL problem search with an exact id match. | Fixed |
| 33 | Add problem auto-fill | High | Codeforces now refuses contest.standings with from/count for regular contests, so every Codeforces lookup failed. Regular contests now use the cached problem set list; gyms keep the small standings request. | Fixed |
| 34 | Login page (requested by owner) | Low | The banner gif cropped to the sky; now framed on the figure and sun. | Fixed |
| 35 | Patterns | Low | Patterns was hidden from the navbar for new accounts; the setting now defaults to on. | Fixed |
