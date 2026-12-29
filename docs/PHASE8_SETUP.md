# Phase 8: Learning screen

## 1. Database
In Supabase > SQL Editor run `supabase/seed/004_sample_hosted_course.sql`
("Run without RLS" if asked). It adds one sample course with lessons and a quiz. No tables change.

## 2. Upload to GitHub (same folders)
`index.html`, `js/app.js`, `js/router.js`, `js/views/learn.js`, `js/views/learning.js`,
`js/views/course.js`, `js/services/learn.js`, `js/services/enrolment.js`,
`js/components/bookmark.js`, `js/utils/video.js`, `css/components.css`,
both `004` SQL files, this document. Wait up to 10 minutes, then press Ctrl+F5.

## 3. Test
| # | Do | Expect |
|---|----|--------|
| 1 | Course Explorer > search `foundations` > View details > Add to My Learning | "Open lessons" appears |
| 2 | Mark the first lesson complete | 1 of 6 complete; My Learning shows 17%, In Progress |
| 3 | Bookmark a lesson, save a note, reload | Both remain; bookmark listed in My Learning |
| 4 | Take the quiz with a wrong set, then the right answers | Score shown, attempts count down; passing ticks the lesson |
| 5 | Complete all lessons | 100%, Completed |
| 6 | Open an external course | No "Open lessons"; progress stays manual |

## Limits
- There is no screen for writing lessons yet; that comes with the admin screens (Phase 10).
- Video, PDF and download lessons are supported, but the sample has none.
- Certificates are not issued for hosted courses.

## Rollback
Restore the Phase 7 versions of the changed files. To delete the sample course and all progress on it,
run `supabase/seed/004_sample_hosted_course.remove.sql`.
