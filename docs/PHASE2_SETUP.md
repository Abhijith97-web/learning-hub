# Phase 2: put sign-in online

## A. Upload to GitHub
1. On github.com (account Abhijith97-web): **+ > New repository**. Name `learning-hub`, **Public**, then **Create**.
2. Click **uploading an existing file**.
3. Extract the zip, open the `learning-hub` folder, select everything **inside** it (Ctrl+A) and drag it onto the page. `index.html` must end up at the top level, not inside a folder.
4. **Commit changes**.
5. **Settings > Pages**: Source **Deploy from a branch**, branch **main**, folder **/ (root)**, **Save**.
6. After a few minutes open https://abhijith97-web.github.io/learning-hub/

Do not upload a copy of `002_first_super_admin.sql` that has your email in it. The one in this zip has a placeholder.

## B. Supabase settings
**Authentication > URL Configuration**
- Site URL: `https://abhijith97-web.github.io/learning-hub/`
- Redirect URLs, add: `https://abhijith97-web.github.io/learning-hub/**`

**Authentication > Sign In / Providers > Email**
- Email provider on, **Confirm email** on
- Minimum password length 8, require letters and digits

## C. Email (needed for anyone outside your Supabase team)
1. In Brevo, verify a sender address, then open **SMTP & API > SMTP** and create an SMTP key.
2. In Supabase **Authentication > Emails > SMTP Settings**, enable custom SMTP:
   host `smtp-relay.brevo.com`, port `587`, username = the SMTP login Brevo shows, password = the SMTP key,
   sender = your verified address.
3. Never put the SMTP key in GitHub.

Menu names can differ slightly as Supabase and Brevo update their screens.

## D. Live tests
| # | Do this | Expected |
| --- | --- | --- |
| 1 | Sign in with your Super Admin account | Welcome page; Profile shows "super admin" |
| 2 | Change name and headline, save, reload | Changes remain |
| 3 | Upload a photo | Photo appears |
| 4 | Sign out, then open the site again | Sign-in page |
| 5 | Register with a second email | Verification mail arrives |
| 6 | Sign in before clicking it | "Verify your email first" |
| 7 | Click the link | Signed in; Profile shows only "learner" |
| 8 | Forgot password, click the link | New-password form; new password works |

Tests 5 to 8 need part C, unless the second email belongs to your Supabase team.
Default email sending is also limited to a few messages an hour.

## If you move to another Supabase project
Change `js/config.js`, and the project address in the `Content-Security-Policy` line of `index.html` and `auth.html`.

## Undo
Phase 2 changes no database objects. To go back, revert the commit on GitHub or switch Pages off.
