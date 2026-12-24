# Phase 1: database setup

## What is in this package
| Path | Purpose |
| --- | --- |
| supabase/migrations/001-005 | Schema, functions, security, storage |
| supabase/rollback/ | One undo script per migration |
| supabase/seed/001 | 10 providers, 6 categories (no courses yet) |
| supabase/seed/002 | Makes your account the first Super Admin |
| tests/rls/isolation_test.sql | 63 access tests, rolled back after running |
| tests/local/ | Runs everything on a local PostgreSQL. Never run on Supabase |

## Steps
1. In Supabase create a **test** project (region Mumbai is closest to Kerala). The free plan allows two: one test, one live.
2. Open **SQL Editor**. Paste and run `001` to `005` from `supabase/migrations`, one at a time, in order.
3. Run `supabase/seed/001_providers_categories.sql`.
4. Run `tests/rls/isolation_test.sql`.
   - Pass: it finishes with no error.
   - Fail: it stops with `FAIL: <test name>`. Send me that message.
5. **Authentication > Users > Add user** (tick auto-confirm) for your own email.
6. Edit the address in `supabase/seed/002_first_super_admin.sql` and run it. It should list your email.
7. When the test project is good, repeat steps 2, 3, 5 and 6 on the live project.

Run the migrations on empty projects. They are not written to run twice.

## Keys
Phase 2 needs only the **Project URL** and the **publishable key**. Never put the secret or service_role key in GitHub or send it to me.

## Backup (before any later migration)
The free plan has no automatic backups. From a PC with PostgreSQL client tools, using the session pooler connection string from **Connect**:

    pg_dump "<connection-string>" --schema=public -Fc -f lh-public.dump
    pg_dump "<connection-string>" --data-only --table=auth.users --table=auth.identities -Fc -f lh-auth.dump

Uploaded files are not inside these dumps. Keep dumps off the public repository. A restore drill is part of Phase 11.

## Rollback
Run files in `supabase/rollback` in reverse order, 005 down to 001.
- 005 and 004 delete no data. After 004 the tables stay locked.
- **002 deletes all platform data.** Export first.
- Storage buckets are kept; remove them in the dashboard if needed.
- Accounts in Authentication are not removed.

## Database functions
| Function | Who | What it does |
| --- | --- | --- |
| grant_role / revoke_role | Super Admin | Changes roles |
| set_user_active | Admin | Deactivates or restores an account |
| admin_stats | Admin | Totals only |
| submit_assessment | Enrolled learner | Grades a quiz on the server |
| current_streak | Signed-in user | Consecutive study days |
| public_profile | Anyone | Name and headline of users with public portfolio items |

Views: `enrolment_study_totals` (hours per course) and `dashboard_summary` (your dashboard figures).

## Tested and not yet tested
- Tested: on PostgreSQL 16 with a stand-in for Supabase's sign-in and storage parts. All 63 tests passed, rollback left no tables, and a reinstall passed again.
- Not yet tested: on a real Supabase project. Step 4 does that.
- Not covered by the SQL test: file size and type limits and file deletion. Those are checked through the app in Phase 9.
