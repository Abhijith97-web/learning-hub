# Phase 5: Course details and enrolment

No SQL to run. The database already allows one enrolment per user and course.

## Upload to GitHub (same folders)
`js/app.js`, `js/router.js`, `js/views/course.js`, `js/views/explore.js`,
`js/services/enrolment.js`, `css/components.css`, this document.
Wait up to 10 minutes, then press Ctrl+F5.

## Test
| # | Do | Expect |
|---|----|--------|
| 1 | Course Explorer, press View details | Full course page |
| 2 | Press Add to My Learning | "In My Learning (Planned, 0%)" |
| 3 | Reload the page | Still shows In My Learning, no button |
| 4 | Open Dashboard | Enrolled courses up by one |
| 5 | Press Back to Course Explorer | Your filters are still set |

Removing a course from My Learning arrives in Phase 6.

## Rollback
Restore the Phase 4 versions of `js/app.js`, `js/router.js`, `js/views/explore.js` and
`css/components.css` (GitHub: open the file, History). The two new files can stay.
