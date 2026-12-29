# Phase 6: My Learning and your own courses

## 1. Database (do this first)
In Supabase > SQL Editor, run `supabase/migrations/007_personal_courses.sql`
(choose "Run without RLS" if asked). Safe to run again. Existing records are not changed.

## 2. Upload to GitHub (same folders)
`js/app.js`, `js/views/learning.js`, `js/views/course.js`, `js/views/explore.js`,
`js/services/enrolment.js`, `css/components.css`, both new SQL files,
`supabase/seed/003_starter_courses.remove.sql`, this document.
Wait up to 10 minutes, then press Ctrl+F5.

## 3. Test
| # | Do | Expect |
|---|----|--------|
| 1 | Open My Learning | The course you added is listed |
| 2 | Update: status In Progress, progress 40, a target date, a note; Save | Card shows them; start date filled in |
| 3 | Set status Completed, Save | 100% and a completion date |
| 4 | Still Completed, change progress to 90, Save | 90% kept (correction) |
| 5 | Add my own course with any https link | Appears as "Added by you" |
| 6 | Add the same link again | No second card |
| 7 | Search its title in Course Explorer | Not listed (private) |
| 8 | Remove from My Learning | Card goes; Dashboard count drops |

Study hours stay at 0 until Phase 7 adds study sessions.

## Rollback
Restore the Phase 5 `js/app.js`, `js/views/course.js`, `js/views/explore.js`,
`js/services/enrolment.js` and `css/components.css`. Only if you must undo the database, export
`courses`, `enrolments` and `study_logs`, then run `supabase/rollback/007_personal_courses.down.sql`.
It deletes all learner-added courses.
