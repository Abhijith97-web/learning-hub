# Phase 7: Study Planner

No SQL to run.

## Upload to GitHub (same folders)
`js/app.js`, `js/views/planner.js`, `js/views/dashboard.js`, `js/services/planner.js`,
`css/components.css`, this document. Wait up to 10 minutes, then press Ctrl+F5.

## Test
| # | Do | Expect |
|---|----|--------|
| 1 | This week > Set weekly target: 4 | "0 min of 4 h this week" (before any sessions) |
| 2 | Record a session: 1 hour 30 minutes, today | "1 h 30 min of 4 h"; listed in history |
| 3 | Dashboard and My Learning | Both show 1 h 30 min |
| 4 | History > Edit: change to 2 hours | Totals become 2 h |
| 5 | Study plan: add 45 minutes today | Listed under Today |
| 6 | Press Record it, then Save session | Plan item ticked Done |
| 7 | History > Edit > Delete session | Totals reduce |

Study hours come only from recorded sessions. Planned time is not counted, and recording time does
not change a course's status or progress percentage; set those in My Learning.

## Rollback
Restore the Phase 6 versions of `js/app.js`, `js/views/dashboard.js` and `css/components.css`
(GitHub: open the file, History). Recorded sessions stay in the database.
