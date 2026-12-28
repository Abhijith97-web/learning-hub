# Phase 4: Course Explorer

## 0. If you added the Phase 3 sample course
Run `tests/manual/phase3_sample_remove.sql` first, or it will appear in the Explorer and the counts below will be one higher.

## 1. Database (Supabase SQL Editor, "Run without RLS" if asked)
1. Run `supabase/migrations/006_course_search.sql` (adds one search function).
2. Run `supabase/seed/003_starter_courses.sql` (23 starter courses).

Both are safe to run again. No existing table or record is changed.

## 2. Website (GitHub)
Upload, keeping the same folders: `js/app.js`, `js/views/explore.js`, `js/services/catalogue.js`,
`css/components.css`, the two SQL files, `supabase/rollback/006_course_search.down.sql`,
`supabase/seed/003_starter_courses.remove.sql` and this document.
Wait for Pages to publish, then press Ctrl+F5.

## 3. Test
| # | Do | Expect |
|---|----|--------|
| 1 | Open Course Explorer | "Showing 12 of 23 courses" |
| 2 | Press Show more | "Showing 23 of 23 courses" |
| 3 | Search `BACnet` | BACnet courses and courses with BACnet as a topic (3) |
| 4 | Price = Free | Every card says Free |
| 5 | Level = Beginner + Certificate available | Every card is Beginner and shows a certificate |
| 6 | Provider = NPTEL | 6 courses, "Free with conditions" |
| 7 | Search `zzzz` | "No courses match" |
| 8 | Clear filters | 23 again |
| 9 | Open official page | Provider's page opens in a new tab |

## Rollback
Restore the previous `js/app.js` first, then run `supabase/seed/003_starter_courses.remove.sql`
and `supabase/rollback/006_course_search.down.sql`. Removal fails for a course that someone
has already enrolled in (from Phase 5); archive such a course instead.

## Limits of the starter data
- Checked on 2026-12-28 from search results and page readings, not by enrolling.
- Udemy prices are not verified. SWAYAM has no entry of its own; NPTEL courses enrol through SWAYAM.
- Where a source did not state a level or duration, the field is blank, so level filters skip those courses.
- Open each link once yourself and report any that fail.
